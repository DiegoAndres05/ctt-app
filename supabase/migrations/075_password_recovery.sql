-- 075_password_recovery.sql
-- «¿Olvidaste tu contraseña?»: sets a new password from a recovery session.
--
-- The recovery email itself is Supabase Auth's (`resetPasswordForEmail`); following its link
-- gives the browser a session whose access token carries `amr = [{method: 'otp' | 'recovery'}]`.
-- That session proves possession of the mailbox and nothing else, so it may set a new password
-- without the current one, but only through this function, which applies the same rules
-- `change_password` does (migration 008, ADR-0003):
--   * the account must be active;
--   * the password length and bcrypt limits are checked here, not trusted to the browser;
--   * `must_change_password` is cleared: the collaborator now holds a password only they know;
--   * every other session of the user is revoked;
--   * the change is audited as `password_reset`.
-- Deliberately different from `change_password`: a live lock (`locked_until` in the future)
-- is NOT lifted. Recovering the mailbox is not proof that the failed attempts were the owner's,
-- so the 15-minute lock still runs its course. An expired lock and its counter are cleared.
--
-- `supabase.auth.updateUser({ password })` would also change the password, but straight in
-- GoTrue, where none of the rules above apply; the panel never calls it.

ALTER TYPE audit.audit_event_type ADD VALUE IF NOT EXISTS 'password_reset';

CREATE OR REPLACE FUNCTION public.complete_password_recovery(p_new_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_max_password_bytes constant integer := 72;
  c_min_password_length constant integer := 8;
  -- How long after following the email link the new password may still be set.
  c_recovery_window constant interval := interval '1 hour';

  v_user_id uuid := auth.uid();
  v_session_id uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  v_recovered_at timestamptz;
  v_organization_id uuid;
  v_locked boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- Only a session opened from the recovery email qualifies; a password session must go
  -- through change_password and prove the current password.
  SELECT max(to_timestamp((entry ->> 'timestamp')::double precision))
  INTO v_recovered_at
  FROM jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) AS entry
  WHERE entry ->> 'method' IN ('otp', 'recovery');

  IF v_recovered_at IS NULL OR v_recovered_at < now() - c_recovery_window THEN
    RAISE EXCEPTION 'RECOVERY_LINK_INVALID' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT organization_id, (locked_until IS NOT NULL AND locked_until > now())
  INTO v_organization_id, v_locked
  FROM public.user_profiles
  WHERE id = v_user_id
    AND status = 'active';

  IF v_organization_id IS NULL THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_new_password IS NULL
     OR char_length(p_new_password) < c_min_password_length
     OR octet_length(p_new_password) > c_max_password_bytes
  THEN
    RAISE EXCEPTION 'WEAK_PASSWORD' USING ERRCODE = 'raise_exception';
  END IF;

  UPDATE auth.users
  SET encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
      updated_at = now()
  WHERE id = v_user_id;

  UPDATE public.user_profiles
  SET must_change_password = false,
      failed_login_attempts = CASE WHEN v_locked THEN failed_login_attempts ELSE 0 END,
      locked_until = CASE WHEN v_locked THEN locked_until ELSE NULL END
  WHERE id = v_user_id;

  -- Whoever else was signed in did so with the password being replaced.
  DELETE FROM auth.sessions
  WHERE user_id = v_user_id
    AND (v_session_id IS NULL OR id <> v_session_id);

  PERFORM audit.log_event(
    p_organization_id => v_organization_id,
    p_event_type      => 'password_reset',
    p_result          => 'success',
    p_actor_id        => v_user_id,
    p_resource_type   => 'user_profile',
    p_resource_id     => v_user_id,
    p_metadata        => jsonb_build_object('lock_kept', v_locked)
  );

  RETURN jsonb_build_object('locked', v_locked);
END;
$$;

COMMENT ON FUNCTION public.complete_password_recovery(text) IS
  'Sets a new password from a recovery-email session (amr otp/recovery, < 1 h). Clears must_change_password, keeps a live lock, revokes other sessions, audits password_reset.';

REVOKE EXECUTE ON FUNCTION public.complete_password_recovery(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_password_recovery(text) TO authenticated;
