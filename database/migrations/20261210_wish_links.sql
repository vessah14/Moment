-- 2026-12-10 — Lien de vœux (/voeux/{slug}) : un lien par compte, vœux signés ou anonymes.
-- DDL : à exécuter en tant que postgres (propriétaire des tables), AVANT de déployer l'API.
-- Rejouable sans risque.
BEGIN;

CREATE TABLE IF NOT EXISTS public.wish_pages (
    organizer_id UUID PRIMARY KEY REFERENCES public.organizers(id) ON DELETE CASCADE,
    slug         VARCHAR(80) NOT NULL UNIQUE,
    display_name VARCHAR(40) NOT NULL,
    is_open      BOOLEAN NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wishes (
    id           UUID PRIMARY KEY,
    organizer_id UUID NOT NULL REFERENCES public.wish_pages(organizer_id) ON DELETE CASCADE,
    author_name  VARCHAR(60),
    message      VARCHAR(1000) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_wishes_organizer_id_created_at
    ON public.wishes (organizer_id, created_at DESC);

ALTER TABLE public.wish_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wish_pages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tbf_bypass ON public.wish_pages;
DROP POLICY IF EXISTS tbf_tenant ON public.wish_pages;
CREATE POLICY tbf_bypass ON public.wish_pages FOR ALL TO app_admin
    USING (public.app_rls_bypass()) WITH CHECK (public.app_rls_bypass());
CREATE POLICY tbf_tenant ON public.wish_pages FOR ALL TO app_admin
    USING (organizer_id = public.app_current_organizer())
    WITH CHECK (organizer_id = public.app_current_organizer());

ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tbf_bypass ON public.wishes;
DROP POLICY IF EXISTS tbf_tenant ON public.wishes;
CREATE POLICY tbf_bypass ON public.wishes FOR ALL TO app_admin
    USING (public.app_rls_bypass()) WITH CHECK (public.app_rls_bypass());
CREATE POLICY tbf_tenant ON public.wishes FOR ALL TO app_admin
    USING (organizer_id = public.app_current_organizer())
    WITH CHECK (organizer_id = public.app_current_organizer());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wish_pages, public.wishes TO app_admin;

COMMIT;
