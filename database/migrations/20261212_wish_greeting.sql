-- 2026-12-12 — Lien de vœux : message de fête du propriétaire (et sa photo), lu par ses proches.
-- DDL : à exécuter en tant que postgres (propriétaire des tables), AVANT de déployer l'API.
-- Rejouable sans risque. Demande 20261211_wish_links_festive.sql.
ALTER TABLE public.wish_pages
    ADD COLUMN IF NOT EXISTS greeting           VARCHAR(400),
    ADD COLUMN IF NOT EXISTS greeting_photo_url TEXT;
