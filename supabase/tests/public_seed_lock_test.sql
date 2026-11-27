-- public_seed_lock_test.sql
-- 073: las funciones de siembra del catálogo público no se pueden llamar por la API, y el alta de
-- una organización las sigue ejecutando (disparador).
--
-- Run with: ./supabase/tests/run-sql-tests.sh supabase/tests/public_seed_lock_test.sql

\set ON_ERROR_STOP on

BEGIN;

SELECT tests.assert_true(
  $$ SELECT NOT has_function_privilege('anon', 'public.seed_public_cutover_manifest(uuid)', 'EXECUTE') $$,
  'anon cannot seed another agency cutover manifest'
);
SELECT tests.assert_true(
  $$ SELECT NOT has_function_privilege('authenticated', 'public.seed_public_cutover_manifest(uuid)', 'EXECUTE') $$,
  'authenticated cannot seed another agency cutover manifest'
);
SELECT tests.assert_true(
  $$ SELECT NOT has_function_privilege('anon', 'public.seed_public_catalog_demo_listings(uuid)', 'EXECUTE') $$,
  'anon cannot seed demo listings'
);
SELECT tests.assert_true(
  $$ SELECT NOT has_function_privilege('authenticated', 'public.seed_public_catalog_demo_listings(uuid)', 'EXECUTE') $$,
  'authenticated cannot seed demo listings'
);
SELECT tests.assert_true(
  $$ SELECT NOT has_function_privilege('authenticated', 'public.seed_public_catalog_on_org_insert()', 'EXECUTE') $$,
  'authenticated cannot call the seed trigger function'
);

-- Ninguna función SECURITY DEFINER expuesta a anon/authenticated recibe un organization_id sin
-- validar al llamante (las de lectura pública pasan por blog_resolve_reader_org /
-- require_organization_identifier_access).
SELECT tests.assert_true(
  $$
    SELECT NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.prorettype <> 'trigger'::regtype
      AND pg_get_function_identity_arguments(p.oid) LIKE '%p_organization_id uuid%'
      AND (has_function_privilege('anon', p.oid, 'EXECUTE')
           OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))
      AND pg_get_functiondef(p.oid) !~ '(require_[a-z_]+|blog_resolve_reader_org|submit_public_request_for_org)'
    )
  $$,
  'every exposed function taking an organization id checks the caller'
);

-- El disparador de alta (SECURITY DEFINER, dueño de las funciones) las sigue pudiendo ejecutar.
SELECT tests.assert_true(
  $$ SELECT has_function_privilege(p.proowner::regrole::text, p.oid, 'EXECUTE')
     FROM pg_proc p WHERE p.oid = 'public.seed_public_cutover_manifest(uuid)'::regprocedure $$,
  'the owner used by the organization insert trigger keeps EXECUTE on the cutover seed'
);
SELECT tests.assert_true(
  $$ SELECT has_function_privilege(p.proowner::regrole::text, p.oid, 'EXECUTE')
     FROM pg_proc p WHERE p.oid = 'public.seed_public_catalog_demo_listings(uuid)'::regprocedure $$,
  'the owner used by the organization insert trigger keeps EXECUTE on the demo seed'
);

ROLLBACK;
