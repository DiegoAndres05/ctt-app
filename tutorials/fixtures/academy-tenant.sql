-- =====================================================================================
-- Tenant de demostración para la Academia de video tutoriales (SOLO entorno local).
--
-- Crea una agencia ficticia aislada por RLS ("Agencia Demo Academia") con su propio
-- equipo, catálogo y solicitudes para que las grabaciones no muestren datos de QA ni
-- datos de otras agencias. Es aditivo e idempotente: no modifica ni borra filas de
-- otros tenants, no altera migraciones, políticas ni lógica de negocio.
--
-- Todas las personas, correos (.test) y teléfonos (+57 300 555 01xx) son ficticios.
-- Cuentas (contraseña de prueba local: AcademiaDemo2026!):
--   admin@academia-demo.test     -> admin     (Andrea Morales)
--   operador@academia-demo.test  -> operator  (Carlos Méndez)
--   agente@academia-demo.test    -> agent     (Lucía Herrera)
--
-- Aplicar:  npm run tutorials:fixtures   (desde tutorials/)
-- =====================================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
DECLARE
  v_org_id uuid := '00000000-0000-4000-a000-0000000000a1';
  v_hash text := extensions.crypt('AcademiaDemo2026!', extensions.gen_salt('bf'));
  v_user record;
BEGIN
  IF EXISTS (SELECT 1 FROM public.organizations WHERE id = v_org_id) THEN
    RAISE NOTICE 'Academy tenant already exists; users skipped.';
    RETURN;
  END IF;

  INSERT INTO public.organizations (id, name, slug, status, settings)
  VALUES (
    v_org_id, 'Agencia Demo Academia', 'agencia-demo-academia', 'active',
    '{"default_currency":"COP","default_phone_country_code":"57"}'::jsonb
  );

  FOR v_user IN
    SELECT * FROM (VALUES
      ('00000000-0000-4000-b000-0000000000a1'::uuid, 'admin@academia-demo.test',    'Andrea Morales', 'admin'::public.app_role),
      ('00000000-0000-4000-b000-0000000000a2'::uuid, 'operador@academia-demo.test', 'Carlos Méndez',  'operator'::public.app_role),
      ('00000000-0000-4000-b000-0000000000a3'::uuid, 'agente@academia-demo.test',   'Lucía Herrera',  'agent'::public.app_role)
    ) AS t(id, email, full_name, role)
  LOOP
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_user.id, 'authenticated', 'authenticated',
      v_user.email, v_hash, now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', v_user.full_name), now(), now(), '', '', '', ''
    );
    INSERT INTO auth.identities (
      id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(), v_user.id::text, v_user.id,
      jsonb_build_object('sub', v_user.id::text, 'email', v_user.email, 'email_verified', true),
      'email', now(), now(), now()
    );
    INSERT INTO public.user_profiles (
      id, organization_id, full_name, email, role, status, must_change_password
    ) VALUES (
      v_user.id, v_org_id, v_user.full_name, v_user.email, v_user.role, 'active', false
    );
  END LOOP;
END;
$$;

-- Catálogo ficticio (experiencias y alojamientos con tarifa vigente → estado activo).
DO $$
DECLARE
  v_org_id uuid := '00000000-0000-4000-a000-0000000000a1';
  v_p record;
BEGIN
  INSERT INTO public.categories (id, organization_id, name, slug) VALUES
    ('00000000-0000-4000-d000-0000000000a1', v_org_id, 'Aventura', 'aventura'),
    ('00000000-0000-4000-d000-0000000000a2', v_org_id, 'Cultural', 'cultural'),
    ('00000000-0000-4000-d000-0000000000a3', v_org_id, 'Naturaleza', 'naturaleza'),
    ('00000000-0000-4000-d000-0000000000a4', v_org_id, 'Gastronomía', 'gastronomia')
  ON CONFLICT (id) DO NOTHING;

  FOR v_p IN
    SELECT * FROM (VALUES
      ('00000000-0000-4000-e000-0000000000a1'::uuid, 'Tour por el Centro Histórico', 'Recorrido guiado a pie por plazas, murallas y balcones coloniales.', 180, 'easy', 'Torre del Reloj', 85000),
      ('00000000-0000-4000-e000-0000000000a2'::uuid, 'Día de playa en Islas del Rosario', 'Traslado en lancha, almuerzo típico y tiempo libre en playa.', 480, 'easy', 'Muelle de la Bodeguita', 320000),
      ('00000000-0000-4000-e000-0000000000a3'::uuid, 'Avistamiento de aves al amanecer', 'Caminata suave con guía naturalista y binoculares incluidos.', 240, 'moderate', 'Reserva El Ciénago', 140000),
      ('00000000-0000-4000-e000-0000000000a4'::uuid, 'Clase de cocina caribeña', 'Taller práctico de cocina local con degustación.', 150, 'easy', 'Casa Sabores', 190000),
      ('00000000-0000-4000-e000-0000000000a5'::uuid, 'Kayak en manglares', 'Paseo en kayak por canales de manglar con guía.', 120, 'moderate', 'Embarcadero La Boquilla', 110000),
      ('00000000-0000-4000-e000-0000000000a6'::uuid, 'Atardecer en velero', 'Navegación de dos horas con bebida de bienvenida.', 120, 'easy', 'Marina Santa Cruz', 260000)
    ) AS t(id, name, description, minutes, difficulty, meeting_point, amount)
  LOOP
    INSERT INTO public.products (id, organization_id, type, name, description, status)
    VALUES (v_p.id, v_org_id, 'experience', v_p.name, v_p.description, 'draft')
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.experiences (id, organization_id, duration_minutes, difficulty, meeting_point, min_capacity, max_capacity)
    VALUES (v_p.id, v_org_id, v_p.minutes, v_p.difficulty::public.experience_difficulty, v_p.meeting_point, 1, 12)
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.pricing_schemes (organization_id, product_id, currency, base_amount, charge_type, valid_from, valid_to)
    SELECT v_org_id, v_p.id, 'COP', v_p.amount, 'per_person', now(), NULL
    WHERE NOT EXISTS (SELECT 1 FROM public.pricing_schemes WHERE product_id = v_p.id AND valid_to IS NULL);
    UPDATE public.products SET status = 'active' WHERE id = v_p.id AND status = 'draft';
  END LOOP;

  FOR v_p IN
    SELECT * FROM (VALUES
      ('00000000-0000-4000-e000-0000000000b1'::uuid, 'Hotel Boutique Las Bóvedas', 'Habitaciones dobles en casa colonial restaurada.', 'hotel', 'Cartagena', 2, 420000),
      ('00000000-0000-4000-e000-0000000000b2'::uuid, 'Cabañas Bahía Serena', 'Cabañas frente al mar para familias.', 'cabin', 'Barú', 5, 610000)
    ) AS t(id, name, description, ptype, location, occupancy, amount)
  LOOP
    INSERT INTO public.products (id, organization_id, type, name, description, status)
    VALUES (v_p.id, v_org_id, 'accommodation', v_p.name, v_p.description, 'draft')
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.accommodations (id, organization_id, property_type, location, max_occupancy)
    VALUES (v_p.id, v_org_id, v_p.ptype, v_p.location, v_p.occupancy)
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.pricing_schemes (organization_id, product_id, currency, base_amount, charge_type, valid_from, valid_to)
    SELECT v_org_id, v_p.id, 'COP', v_p.amount, 'per_night', now(), NULL
    WHERE NOT EXISTS (SELECT 1 FROM public.pricing_schemes WHERE product_id = v_p.id AND valid_to IS NULL);
    UPDATE public.products SET status = 'active' WHERE id = v_p.id AND status = 'draft';
  END LOOP;
END;
$$;

-- Solicitudes de ejemplo para que la bandeja no esté vacía. Se omite si el tenant ya
-- tiene clientes (evita referencias SOL- duplicadas en cada aplicación).
DO $$
DECLARE
  v_org_id uuid := '00000000-0000-4000-a000-0000000000a1';
  v_agent_id uuid := '00000000-0000-4000-b000-0000000000a3';
  v_operator_id uuid := '00000000-0000-4000-b000-0000000000a2';
  v_today date := (now() AT TIME ZONE 'America/Bogota')::date;
  v_result jsonb;
BEGIN
  IF EXISTS (SELECT 1 FROM public.customers WHERE organization_id = v_org_id) THEN
    RAISE NOTICE 'Academy requests already seeded; nothing to do.';
    RETURN;
  END IF;

  PERFORM public.capture_request_core(
    v_org_id, 'web', NULL,
    jsonb_build_object('first_name', 'Mariana', 'last_name', 'Ortiz', 'email', 'mariana.ortiz@correo-demo.test'),
    jsonb_build_object('privacy_consent_at', now(), 'adults', 2,
      'travel_start_date', v_today + 40, 'travel_end_date', v_today + 44),
    jsonb_build_array(jsonb_build_object('product_id', '00000000-0000-4000-e000-0000000000a2', 'quantity', 2)),
    NULL);

  PERFORM public.capture_request_core(
    v_org_id, 'whatsapp', NULL,
    jsonb_build_object('first_name', 'Andrés', 'last_name', 'Castaño', 'phone', '+573005550101'),
    jsonb_build_object('privacy_consent_at', now(), 'adults', 4, 'children', 2,
      'travel_start_date', v_today + 25, 'travel_end_date', v_today + 30, 'assign_to', v_agent_id),
    jsonb_build_array(
      jsonb_build_object('product_id', '00000000-0000-4000-e000-0000000000b2', 'quantity', 1),
      jsonb_build_object('free_text', 'Traslado desde el aeropuerto', 'quantity', 1)),
    v_agent_id);

  v_result := public.capture_request_core(
    v_org_id, 'phone', NULL,
    jsonb_build_object('first_name', 'Isabel', 'last_name', 'Quintero', 'phone', '+573005550102'),
    jsonb_build_object('privacy_consent_at', now(), 'adults', 2,
      'travel_start_date', v_today + 60, 'assign_to', v_operator_id,
      'special_requirements', 'Celebran su aniversario de bodas'),
    jsonb_build_array(jsonb_build_object('product_id', '00000000-0000-4000-e000-0000000000a6', 'quantity', 2)),
    v_operator_id);
  UPDATE public.customer_requests SET status = 'in_review', first_handled_at = now()
  WHERE id = (v_result ->> 'request_id')::uuid;

  PERFORM public.capture_request_core(
    v_org_id, 'web', NULL,
    jsonb_build_object('first_name', 'Tomás', 'last_name', 'Herrera Vélez', 'email', 'tomas.herrera@correo-demo.test'),
    jsonb_build_object('privacy_consent_at', now(), 'adults', 1,
      'travel_start_date', v_today + 15),
    jsonb_build_array(jsonb_build_object('free_text', 'Tour gastronómico por la ciudad', 'quantity', 1)),
    NULL);
END;
$$;
