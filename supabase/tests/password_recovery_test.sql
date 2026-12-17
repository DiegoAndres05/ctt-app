-- password_recovery_test.sql
-- Verifies `complete_password_recovery` (migration 075):
--   1. only a recent session opened from the recovery email may use it;
--   2. it applies the password rules, clears must_change_password, revokes other sessions and
--      audits password_reset;
--   3. a live lock survives the recovery, an expired one is cleared;
--   4. a deactivated account cannot recover.
--
-- Run with: supabase/tests/run-sql-tests.sh supabase/tests/password_recovery_test.sql
-- The suite rolls back, so it leaves the database exactly as it found it.

\set ON_ERROR_STOP on

BEGIN;

-- Seed fixtures (supabase/seed.sql). The agent still holds a temporary password.
\set admin_id 00000000-0000-4000-b000-000000000001
\set agent_id 00000000-0000-4000-b000-000000000003
\set own_session_id 00000000-0000-4000-c000-000000000011
\set other_session_id 00000000-0000-4000-c000-000000000012

-- Claims as Supabase Auth issues them; `p_amr_method` and `p_amr_age` shape the `amr` entry
-- that tells a recovery session from a password session.
CREATE OR REPLACE FUNCTION pg_temp.act_as(
  p_user_id uuid,
  p_amr_method text,
  p_amr_age interval DEFAULT interval '1 minute',
  p_session_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object(
      'sub', p_user_id::text,
      'role', 'authenticated',
      'organization_id',
        (SELECT organization_id::text FROM public.user_profiles WHERE id = p_user_id),
      'session_id', coalesce(p_session_id::text, gen_random_uuid()::text),
      'amr', jsonb_build_array(jsonb_build_object(
        'method', p_amr_method,
        'timestamp', extract(epoch FROM now() - p_amr_age)::bigint
      ))
    )::text,
    true
  );
END;
$$;

-- ===========================================================================
-- 1. Which sessions may recover
-- ===========================================================================

\echo '--- recovery session required ---'

SET LOCAL ROLE anon;
SELECT tests.assert_raises(
  'SELECT public.complete_password_recovery(''BrandNewPass1!'')',
  'permission denied',
  'anon cannot call complete_password_recovery'
);
RESET ROLE;

SELECT pg_temp.act_as(:'agent_id'::uuid, 'password');
SET LOCAL ROLE authenticated;
SELECT tests.assert_raises(
  'SELECT public.complete_password_recovery(''BrandNewPass1!'')',
  'RECOVERY_LINK_INVALID',
  'a password session must use change_password instead'
);
RESET ROLE;

SELECT pg_temp.act_as(:'agent_id'::uuid, 'otp', interval '2 hours');
SET LOCAL ROLE authenticated;
SELECT tests.assert_raises(
  'SELECT public.complete_password_recovery(''BrandNewPass1!'')',
  'RECOVERY_LINK_INVALID',
  'a recovery session older than one hour is refused'
);
RESET ROLE;

SELECT tests.assert_true(
  format(
    'SELECT encrypted_password = extensions.crypt(''DemoPass123!'', encrypted_password)
       FROM auth.users WHERE id = %L',
    :'agent_id'
  ),
  'no refused call changed the password'
);

-- ===========================================================================
-- 2. A successful recovery
-- ===========================================================================

\echo '--- complete_password_recovery ---'

INSERT INTO auth.sessions (id, user_id, created_at, updated_at)
VALUES
  (:'own_session_id'::uuid, :'agent_id'::uuid, now(), now()),
  (:'other_session_id'::uuid, :'agent_id'::uuid, now(), now());

-- An expired lock with leftover failed attempts: the recovery may clear both.
UPDATE public.user_profiles
SET failed_login_attempts = 3, locked_until = now() - interval '1 minute'
WHERE id = :'agent_id';

SELECT pg_temp.act_as(:'agent_id'::uuid, 'otp', interval '1 minute', :'own_session_id'::uuid);
SET LOCAL ROLE authenticated;

SELECT tests.assert_raises(
  'SELECT public.complete_password_recovery(''short1!'')',
  'WEAK_PASSWORD',
  'complete_password_recovery rejects a password under 8 characters'
);

SELECT tests.assert_raises(
  format('SELECT public.complete_password_recovery(%L)', repeat('a', 73)),
  'WEAK_PASSWORD',
  'complete_password_recovery rejects a password longer than bcrypt can hash'
);

SELECT tests.assert_true(
  'SELECT public.complete_password_recovery(''BrandNewPass1!'') = jsonb_build_object(''locked'', false)',
  'complete_password_recovery succeeds from a recent recovery session'
);

RESET ROLE;

SELECT tests.assert_true(
  format(
    'SELECT encrypted_password = extensions.crypt(''BrandNewPass1!'', encrypted_password)
       FROM auth.users WHERE id = %L',
    :'agent_id'
  ),
  'auth.users now stores a bcrypt hash of the new password'
);

SELECT tests.assert_true(
  format(
    'SELECT NOT must_change_password AND failed_login_attempts = 0 AND locked_until IS NULL
       FROM public.user_profiles WHERE id = %L',
    :'agent_id'
  ),
  'the recovery cleared must_change_password and the expired lock'
);

SELECT tests.assert_true(
  format(
    'SELECT array_agg(id) = ARRAY[%L::uuid] FROM auth.sessions WHERE user_id = %L',
    :'own_session_id', :'agent_id'
  ),
  'the recovery kept the calling session and dropped the other one'
);

SELECT tests.assert_true(
  format(
    'SELECT count(*) = 1 FROM audit.audit_events
       WHERE actor_id = %L AND event_type = ''password_reset'' AND result = ''success''
         AND metadata ->> ''lock_kept'' = ''false''',
    :'agent_id'
  ),
  'exactly one password_reset event was recorded'
);

-- The `recovery` method (PKCE link) is accepted as well as `otp` (token_hash link).
SELECT pg_temp.act_as(:'agent_id'::uuid, 'recovery');
SET LOCAL ROLE authenticated;
SELECT tests.assert_true(
  'SELECT public.complete_password_recovery(''AnotherPass2!'') ? ''locked''',
  'a session with amr method recovery may also recover'
);
RESET ROLE;

-- ===========================================================================
-- 3. A live lock survives the recovery
-- ===========================================================================

\echo '--- live lock kept ---'

UPDATE public.user_profiles
SET failed_login_attempts = 5, locked_until = now() + interval '10 minutes'
WHERE id = :'agent_id';

SELECT pg_temp.act_as(:'agent_id'::uuid, 'otp');
SET LOCAL ROLE authenticated;
SELECT tests.assert_true(
  'SELECT public.complete_password_recovery(''LockedPass3!'') = jsonb_build_object(''locked'', true)',
  'the recovery reports that the account is still locked'
);
RESET ROLE;

SELECT tests.assert_true(
  format(
    'SELECT failed_login_attempts = 5 AND locked_until > now()
       FROM public.user_profiles WHERE id = %L',
    :'agent_id'
  ),
  'a live lock and its counter are left in place'
);

SELECT tests.assert_true(
  format(
    'SELECT encrypted_password = extensions.crypt(''LockedPass3!'', encrypted_password)
       FROM auth.users WHERE id = %L',
    :'agent_id'
  ),
  'the password still changed while the lock runs its course'
);

-- ===========================================================================
-- 4. A deactivated account cannot recover
-- ===========================================================================

\echo '--- inactive account ---'

UPDATE public.user_profiles SET status = 'inactive' WHERE id = :'agent_id';

SELECT pg_temp.act_as(:'agent_id'::uuid, 'otp');
SET LOCAL ROLE authenticated;
SELECT tests.assert_raises(
  'SELECT public.complete_password_recovery(''InactivePass4!'')',
  'ACCOUNT_INACTIVE',
  'a deactivated collaborator cannot set a password through recovery'
);
RESET ROLE;

\echo '--- password_recovery_test: all assertions passed ---'

ROLLBACK;
