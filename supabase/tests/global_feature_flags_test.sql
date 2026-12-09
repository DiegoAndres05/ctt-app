\set ON_ERROR_STOP on
BEGIN;

SET LOCAL ROLE anon;
SELECT tests.assert_true($q$SELECT public.feature_enabled('agency_registration')$q$, 'initial public state is enabled');
SELECT tests.assert_true($q$SELECT NOT public.feature_enabled('missing')$q$, 'unknown keys fail closed');
SELECT tests.assert_raises('TABLE public.feature_flags', 'permission denied', 'anonymous reads cannot expose actor IDs');
RESET ROLE;

INSERT INTO auth.users (id, email) VALUES ('aaaaaaaa-0000-4000-a000-000000000001','flags@example.test');
SELECT set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"00000000-0000-4000-b000-000000000001","app_role":"admin","organization_id":"00000000-0000-4000-a000-000000000001"}', true);
SET LOCAL ROLE authenticated;
SELECT tests.assert_raises('TABLE public.feature_flags', 'permission denied', 'CMS administrators cannot list flags');
SELECT tests.assert_raises($q$UPDATE public.feature_flags SET enabled = false$q$, 'permission denied', 'direct flag writes denied');
SELECT tests.assert_raises('TRUNCATE public.feature_flags', 'permission denied', 'no truncate privilege');
SELECT tests.assert_raises($q$SELECT public.register_agency('Flags','aaaaaaaa-0000-4000-a000-000000000001','Founder','flags@example.test')$q$, 'permission denied', 'enabled flag cannot grant registration RPC access');
RESET ROLE;

UPDATE public.feature_flags SET enabled = false WHERE key = 'agency_registration';
SELECT tests.assert_true($q$SELECT NOT enabled AND updated_at > created_at FROM public.feature_flags WHERE key = 'agency_registration'$q$, 'operator edit updates timestamp and state');
SET LOCAL ROLE authenticated;
SELECT tests.assert_raises($q$SELECT public.register_agency('Flags','aaaaaaaa-0000-4000-a000-000000000001','Founder','flags@example.test')$q$, 'permission denied', 'disabled flag also denies the unauthorized RPC caller');
UPDATE public.organizations SET name = 'Existing agency' WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT tests.assert_true($q$SELECT name = 'Existing agency' FROM public.organizations WHERE id = '00000000-0000-4000-a000-000000000001'$q$, 'existing agency remains readable and editable under its normal RLS');
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT tests.assert_raises($q$SELECT public.register_agency('Flags','aaaaaaaa-0000-4000-a000-000000000001','Founder','flags@example.test')$q$, 'AGENCY_REGISTRATION_UNAVAILABLE', 'authorized registration RPC denied after disable');
SELECT tests.assert_raises($q$INSERT INTO public.organizations(name,slug) VALUES ('Flags','flags')$q$, 'AGENCY_REGISTRATION_UNAVAILABLE', 'direct privileged insert also checks the switch');
RESET ROLE;
SELECT tests.assert_true($q$SELECT NOT EXISTS (SELECT FROM public.organizations WHERE slug = 'flags')
  AND NOT EXISTS (SELECT FROM public.user_profiles WHERE email = 'flags@example.test')$q$, 'disabled registration leaves no partial agency or profile');

UPDATE public.feature_flags SET enabled = true WHERE key = 'agency_registration';
SET LOCAL ROLE service_role;
SELECT public.register_agency('Flags','aaaaaaaa-0000-4000-a000-000000000001','Founder','flags@example.test');
SELECT tests.assert_true($q$SELECT count(*) = 1 FROM public.organizations WHERE slug = 'flags'$q$, 'reactivation permits normal registration');
RESET ROLE;

DELETE FROM public.feature_flags WHERE key = 'agency_registration';
SELECT tests.assert_raises($q$INSERT INTO public.organizations(name,slug) VALUES ('Missing','missing')$q$, 'AGENCY_REGISTRATION_UNAVAILABLE', 'missing configuration denies insertion');
ROLLBACK;
