-- 2026-12-11 — Liens de vœux : adresse /v/{pseudo}, thème, lecture et remerciement, blocage,
-- signalement, alerte e-mail, demandes d'impression.
-- DDL : à exécuter en tant que postgres (propriétaire des tables), AVANT de déployer l'API.
-- Rejouable sans risque. Demande 20261210_wish_links.sql.
BEGIN;

ALTER TABLE public.wish_pages
    ADD COLUMN IF NOT EXISTS theme         VARCHAR(12) NOT NULL DEFAULT 'noel',
    ADD COLUMN IF NOT EXISTS email_alerts  BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS last_alert_at TIMESTAMPTZ,
    -- Lien retiré après plusieurs signalements ; remettre à NULL pour le rouvrir.
    ADD COLUMN IF NOT EXISTS suspended_at  TIMESTAMPTZ,
    -- Lien d'entreprise : vouvoiement, logo et couleur de la marque.
    ADD COLUMN IF NOT EXISTS is_business   BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS logo_url      TEXT,
    ADD COLUMN IF NOT EXISTS color         VARCHAR(7);

ALTER TABLE public.wish_pages DROP CONSTRAINT IF EXISTS ck_wish_pages_theme;
ALTER TABLE public.wish_pages ADD CONSTRAINT ck_wish_pages_theme CHECK (theme IN ('noel', 'nouvel_an'));
ALTER TABLE public.wish_pages DROP CONSTRAINT IF EXISTS ck_wish_pages_color;
ALTER TABLE public.wish_pages ADD CONSTRAINT ck_wish_pages_color CHECK (color ~ '^#[0-9A-Fa-f]{6}$');

-- Pas d'alerte pour les vœux reçus avant cette mise à jour.
UPDATE public.wish_pages SET last_alert_at = now() WHERE last_alert_at IS NULL;

ALTER TABLE public.wishes
    ADD COLUMN IF NOT EXISTS is_read     BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS thanked_at  TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reported_at TIMESTAMPTZ,
    -- Empreintes (jamais l'appareil ni l'IP en clair), effacées après 90 jours.
    ADD COLUMN IF NOT EXISTS device_hash VARCHAR(64),
    ADD COLUMN IF NOT EXISTS ip_hash     VARCHAR(64),
    -- Empreinte du jeton gardé par l'expéditeur pour suivre son vœu.
    ADD COLUMN IF NOT EXISTS track_hash  VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS ux_wishes_track_hash ON public.wishes (track_hash);
CREATE INDEX IF NOT EXISTS ix_wishes_device_hash ON public.wishes (device_hash, created_at) WHERE device_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_wishes_ip_hash ON public.wishes (ip_hash, created_at) WHERE ip_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.wish_blocks (
    organizer_id UUID NOT NULL REFERENCES public.wish_pages(organizer_id) ON DELETE CASCADE,
    device_hash  VARCHAR(64) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (organizer_id, device_hash)
);

-- Une ligne par visiteur ayant signalé la page.
CREATE TABLE IF NOT EXISTS public.wish_page_reports (
    organizer_id  UUID NOT NULL REFERENCES public.wish_pages(organizer_id) ON DELETE CASCADE,
    reporter_hash VARCHAR(64) NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (organizer_id, reporter_hash)
);

CREATE TABLE IF NOT EXISTS public.wish_print_orders (
    id           UUID PRIMARY KEY,
    organizer_id UUID NOT NULL REFERENCES public.organizers(id) ON DELETE CASCADE,
    number       VARCHAR(12) NOT NULL UNIQUE,
    product      VARCHAR(20) NOT NULL,
    wishes_text  TEXT NOT NULL,
    phone        VARCHAR(24) NOT NULL,
    city         VARCHAR(60) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_wish_print_orders_organizer_id ON public.wish_print_orders (organizer_id, created_at);

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['wish_blocks', 'wish_page_reports', 'wish_print_orders'] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
        EXECUTE format('DROP POLICY IF EXISTS tbf_bypass ON public.%I', t);
        EXECUTE format('DROP POLICY IF EXISTS tbf_tenant ON public.%I', t);
        EXECUTE format('CREATE POLICY tbf_bypass ON public.%I FOR ALL TO app_admin USING (public.app_rls_bypass()) WITH CHECK (public.app_rls_bypass())', t);
        -- Signalements : invisibles pour le propriétaire du lien.
        IF t <> 'wish_page_reports' THEN
            EXECUTE format('CREATE POLICY tbf_tenant ON public.%I FOR ALL TO app_admin USING (organizer_id = public.app_current_organizer()) WITH CHECK (organizer_id = public.app_current_organizer())', t);
        END IF;
    END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wish_blocks, public.wish_page_reports, public.wish_print_orders TO app_admin;

COMMIT;
