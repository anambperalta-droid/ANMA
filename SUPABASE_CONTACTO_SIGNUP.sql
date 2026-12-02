-- ───────────────────────────────────────────────────────────────────────
-- ANMA — Contacto del signup (teléfono y mail al workspace)
--
-- QUÉ ARREGLA:
--   Las columnas workspaces.contact_phone y workspaces.contact_email existen
--   desde la migración de junio y el panel /admin las lee, pero nada las
--   escribía nunca. Por eso el botón de WhatsApp del panel abría el selector
--   de contactos de WhatsApp Web en vez del chat de la persona: no había
--   número a dónde ir.
--
--   El registro ahora manda contact_phone y contact_email en el user_metadata.
--   Este script extiende el trigger que ya existe para que los copie al
--   workspace, igual que hace con los datos de adquisición.
--
-- USO:
--   1. Supabase Dashboard → SQL Editor
--   2. Pegar todo este archivo y RUN
--   3. Listo. No hace falta deploy: el frontend ya manda los datos.
--
-- SEGURO DE CORRER MÁS DE UNA VEZ: CREATE OR REPLACE + DROP IF EXISTS.
--
-- OJO: los registros anteriores quedan con NULL. No se puede inferir un
-- teléfono retroactivamente. Para esos, el panel muestra el botón "Mail".
-- ───────────────────────────────────────────────────────────────────────

-- Por si alguna de las dos no estuviera (la migración de junio ya las crea).
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT;

-- ───────────────────────────────────────────────────────────────────────
-- Reemplaza la función de SUPABASE_CHANNEL_TRACKING.sql sumando las dos
-- líneas de contacto. Todo lo demás queda igual, incluido el guard de
-- user_meta NULL (el que evitó el bug de junio con owner_id inexistente).
-- ───────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION copy_acquisition_from_user_metadata()
RETURNS TRIGGER AS $$
DECLARE
  user_meta JSONB;
BEGIN
  -- workspaces.id ES el id del usuario: esta tabla no tiene owner_id.
  -- (lo arreglo la migracion 20260627 y este archivo lo respeta)
  SELECT raw_user_meta_data INTO user_meta
  FROM auth.users
  WHERE id = NEW.id
  LIMIT 1;

  IF user_meta IS NULL THEN RETURN NEW; END IF;

  NEW.acquisition_channel := COALESCE(NEW.acquisition_channel, user_meta->>'acquisition_channel');
  NEW.acquisition_source  := COALESCE(NEW.acquisition_source,  user_meta->>'acquisition_source');
  NEW.utm_medium          := COALESCE(NEW.utm_medium,          user_meta->>'utm_medium');
  NEW.utm_campaign        := COALESCE(NEW.utm_campaign,        user_meta->>'utm_campaign');
  NEW.utm_content         := COALESCE(NEW.utm_content,         user_meta->>'utm_content');
  NEW.referrer            := COALESCE(NEW.referrer,            user_meta->>'referrer');
  NEW.landing_page        := COALESCE(NEW.landing_page,        user_meta->>'landing_page');
  NEW.acquired_at         := COALESCE(NEW.acquired_at,         NOW());

  -- NUEVO — contacto para el panel de admin.
  -- NULLIF deja la columna en NULL si el metadata trae string vacío, así el
  -- panel sabe que no hay dato y ofrece el otro canal en vez de un link roto.
  NEW.contact_phone := COALESCE(NEW.contact_phone, NULLIF(user_meta->>'contact_phone', ''));
  NEW.contact_email := COALESCE(
    NEW.contact_email,
    NULLIF(user_meta->>'contact_email', ''),
    (SELECT email FROM auth.users WHERE id = NEW.id LIMIT 1)
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_workspace_acquisition ON workspaces;

CREATE TRIGGER trg_workspace_acquisition
  BEFORE INSERT ON workspaces
  FOR EACH ROW
  EXECUTE FUNCTION copy_acquisition_from_user_metadata();

-- ───────────────────────────────────────────────────────────────────────
-- RELLENO DE LOS QUE YA ESTÁN
--
-- El mail sí se puede recuperar: está en auth.users. El teléfono no existe
-- en ningún lado para los registros viejos, así que esos siguen en NULL.
-- ───────────────────────────────────────────────────────────────────────
UPDATE workspaces w
SET contact_email = u.email
FROM auth.users u
WHERE u.id = w.id
  AND w.contact_email IS NULL
  AND u.email IS NOT NULL;

-- ───────────────────────────────────────────────────────────────────────
-- EL WHATSAPP QUE SE CARGA EN EL ONBOARDING
--
-- El registro por mail pide el WhatsApp, pero quien entra con Google no pasa
-- por ese formulario. El onboarding sí lo pide, y por ahí pasan todos.
--
-- El onboarding guarda el número en cfg.wa (localStorage) y sync.js lo empuja
-- a business_profiles.whatsapp, que es una tabla que el cliente ya puede
-- actualizar. Este trigger lo espeja a workspaces.contact_phone, que es la
-- columna que lee el panel de /admin.
-- ───────────────────────────────────────────────────────────────────────

ALTER TABLE business_profiles
  ADD COLUMN IF NOT EXISTS whatsapp TEXT;

CREATE OR REPLACE FUNCTION mirror_whatsapp_to_workspace()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.whatsapp IS NULL OR NEW.whatsapp = '' THEN
    RETURN NEW;
  END IF;

  -- Solo completa lo que está vacío: si el número vino del registro, ese manda.
  UPDATE workspaces
  SET contact_phone = NEW.whatsapp
  WHERE id = NEW.workspace_id
    AND (contact_phone IS NULL OR contact_phone = '');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_mirror_whatsapp ON business_profiles;

CREATE TRIGGER trg_mirror_whatsapp
  AFTER INSERT OR UPDATE OF whatsapp ON business_profiles
  FOR EACH ROW
  EXECUTE FUNCTION mirror_whatsapp_to_workspace();

-- Espeja los que ya tuvieran número cargado antes de crear el trigger.
UPDATE workspaces w
SET contact_phone = bp.whatsapp
FROM business_profiles bp
WHERE bp.workspace_id = w.id
  AND bp.whatsapp IS NOT NULL
  AND bp.whatsapp <> ''
  AND (w.contact_phone IS NULL OR w.contact_phone = '');

-- ───────────────────────────────────────────────────────────────────────
-- MAIL DE BIENVENIDA DIFERIDO
--
-- El mail al usuario sale una hora después del registro, desde el servidor
-- (api/cron-welcome.js, con api/cron-daily.js como red). Esta columna es la
-- que evita que salga dos veces.
--
-- Se marca también cuando no hay a dónde mandarlo, para no reintentar en
-- cada corrida: ese caso queda para contactar a mano desde el panel.
-- ───────────────────────────────────────────────────────────────────────

ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS welcome_sent_at TIMESTAMPTZ;

-- A los que ya están registrados NO se les manda la bienvenida ahora: se
-- marcan como ya enviada para que el cron no les escriba de golpe algo que
-- corresponde al día que se dieron de alta.
UPDATE workspaces
SET welcome_sent_at = NOW()
WHERE welcome_sent_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_ws_welcome_pendiente
  ON workspaces (created_at)
  WHERE welcome_sent_at IS NULL;

-- ───────────────────────────────────────────────────────────────────────
-- VERIFICACIÓN — correr después de un registro de prueba con WhatsApp cargado
--
-- SELECT name, contact_email, contact_phone, acquisition_channel
-- FROM workspaces ORDER BY created_at DESC LIMIT 5;
--
-- contact_phone tiene que verse como 5491123456789, sin signos ni espacios:
-- es el formato que necesita wa.me para abrir el chat directo.
--
-- Y para el camino del onboarding:
--
-- SELECT bp.workspace_id, bp.whatsapp, w.contact_phone
-- FROM business_profiles bp JOIN workspaces w ON w.id = bp.workspace_id
-- WHERE bp.whatsapp IS NOT NULL ORDER BY w.created_at DESC LIMIT 5;
--
-- Y las bienvenidas que estan por salir:
--
-- SELECT name, created_at, welcome_sent_at FROM workspaces
-- ORDER BY created_at DESC LIMIT 5;
-- ───────────────────────────────────────────────────────────────────────

-- ═══════════════════════════════════════════════════════════════════════
-- OPCIONAL — QUE LA BIENVENIDA SALGA A LA HORA, NO A LA MAÑANA SIGUIENTE
--
-- Todo lo de arriba ya deja el circuito andando: el cron diario de Vercel
-- manda las bienvenidas pendientes cada mañana. Esto solo mejora el timing.
--
-- Hace falta porque el plan Hobby de Vercel admite una sola corrida de cron
-- por día. pg_cron dispara el mismo endpoint cada hora, desde Supabase.
--
-- ANTES: Database → Extensions → activar pg_cron y pg_net.
-- Y reemplazar TU_CRON_SECRET por el valor que está en Vercel →
-- Settings → Environment Variables → CRON_SECRET.
-- Si esa variable no existe en Vercel, dejá el header igual: no molesta.
-- ═══════════════════════════════════════════════════════════════════════

-- select cron.unschedule('anma-bienvenidas');   -- por si ya existía
--
-- select cron.schedule(
--   'anma-bienvenidas',
--   '0 * * * *',
--   $$
--   select net.http_get(
--     url     := 'https://anmahub.com/api/cron-welcome',
--     headers := '{"Authorization": "Bearer TU_CRON_SECRET"}'::jsonb
--   );
--   $$
-- );

-- Para ver si corre:
-- select jobname, status, start_time, return_message
-- from cron.job_run_details order by start_time desc limit 10;
