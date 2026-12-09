CREATE TABLE public.feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE CHECK (key ~ '^[a-z][a-z0-9_]*$'),
  name text NOT NULL,
  description text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feature_flags FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO public.feature_flags (key, name, description, enabled) VALUES (
  'agency_registration', 'Registrar agencia',
  'Controla la disponibilidad global del registro de nuevas agencias en el CMS.', true
);

-- The public projection exposes only a boolean for the requested key.
CREATE FUNCTION public.feature_enabled(p_key text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.feature_flags WHERE key = p_key AND enabled);
$$;

-- Dashboard edits use the project operator's database privileges.
CREATE FUNCTION public.stamp_feature_flag() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;
CREATE TRIGGER stamp_feature_flag BEFORE UPDATE ON public.feature_flags
FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION public.stamp_feature_flag();

-- Lock the switch through commit. A concurrent disable either precedes the insert
-- or waits for an already-admitted registration to finish.
CREATE FUNCTION public.check_agency_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.feature_flags WHERE key = 'agency_registration' AND enabled FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'AGENCY_REGISTRATION_UNAVAILABLE'; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_agency_registration BEFORE INSERT ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.check_agency_registration();

REVOKE ALL ON FUNCTION public.feature_enabled(text), public.stamp_feature_flag(), public.check_agency_registration()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.feature_enabled(text) TO anon, authenticated, service_role;
