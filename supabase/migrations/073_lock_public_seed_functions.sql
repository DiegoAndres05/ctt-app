-- 073_lock_public_seed_functions.sql
-- Las funciones de siembra del catálogo público (027) son SECURITY DEFINER y reciben cualquier
-- organization_id. Por el permiso EXECUTE por defecto de PostgreSQL (PUBLIC), un visitante anónimo
-- o un usuario de otra agencia podía llamarlas por la API y escribir filas (manifiesto de migración,
-- fichas de demostración) en una organización ajena.
--
-- Solo deben ejecutarse desde el disparador de alta de organización (que corre como su dueño) y
-- desde migraciones. Se retira EXECUTE a PUBLIC, anon y authenticated; service_role tampoco lo necesita.

REVOKE EXECUTE ON FUNCTION public.seed_public_cutover_manifest(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.seed_public_catalog_demo_listings(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.seed_public_catalog_on_org_insert() FROM PUBLIC, anon, authenticated, service_role;
