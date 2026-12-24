-- ===========================================================================
-- ANMA Hub — Programa "Los primeros"
-- Tabla de inscripciones de /primeros
--
-- Correr una vez en Supabase → SQL Editor → Run.
-- Es idempotente: se puede correr de nuevo sin romper nada.
--
-- Hasta que esto se corra, /primeros SIGUE FUNCIONANDO: el endpoint
-- api/testing-signup manda el mail igual y responde ok. Lo único que falta
-- mientras tanto es la lista guardada.
-- ===========================================================================

CREATE TABLE IF NOT EXISTS programa_primeros (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  nombre      TEXT NOT NULL,
  negocio     TEXT,
  email       TEXT NOT NULL,
  whatsapp    TEXT NOT NULL,          -- ya normalizado a E.164 (549…)
  rubro       TEXT,                   -- indumentaria | tecnologia | decoracion | almacen | servicios | otro
  intereses   TEXT[],                 -- qué quiere organizar
  miniapps    TEXT[],                 -- con cuáles arrancaría: stock | compras | entregas
  desafio     TEXT,                   -- lo que más le cuesta hoy, en sus palabras
  referrer    TEXT,

  -- Hash de la IP, no la IP. Solo sirve para contar cuantas inscripciones
  -- vinieron de la misma punta en 24h y frenar a quien quiera quemar la
  -- cuota de mails. No identifica a nadie ni se puede volver atras.
  ip_hash     TEXT,

  -- Seguimiento a mano desde el SQL editor o desde el panel.
  estado      TEXT NOT NULL DEFAULT 'nuevo',   -- nuevo | contactado | adentro | descartado
  notas       TEXT
);

-- Una inscripción por mail: si vuelve a mandar el formulario, el endpoint lo
-- toma como que ya está en la lista en vez de duplicarla.
CREATE UNIQUE INDEX IF NOT EXISTS idx_primeros_email
  ON programa_primeros (lower(email));

CREATE INDEX IF NOT EXISTS idx_primeros_created
  ON programa_primeros (created_at DESC);

-- Si la tabla ya existia de una corrida anterior, le agrega la columna.
-- Va antes del indice de abajo, que la necesita.
ALTER TABLE programa_primeros ADD COLUMN IF NOT EXISTS ip_hash TEXT;

-- Para el tope por IP: se consulta por hash y ventana de 24h.
CREATE INDEX IF NOT EXISTS idx_primeros_ip
  ON programa_primeros (ip_hash, created_at DESC);

-- ── Seguridad ──────────────────────────────────────────────────────────────
-- RLS prendida y SIN políticas: nadie llega a esta tabla con la anon key.
-- El único que escribe es api/testing-signup, que usa service role y por lo
-- tanto saltea RLS. Leerla es tarea del SQL editor o del panel de Supabase.
ALTER TABLE programa_primeros ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON programa_primeros FROM anon, authenticated;

-- ===========================================================================
-- Para mirar la lista:
--
--   SELECT created_at::date AS dia, nombre, negocio, rubro, whatsapp, estado
--     FROM programa_primeros
--    ORDER BY created_at DESC;
--
-- Para marcar a alguien después de escribirle:
--
--   UPDATE programa_primeros SET estado = 'contactado' WHERE email = '...';
--
-- Los 30 días NO salen de esta tabla: salen de `trial_days: 30` en el
-- user_metadata, que se pone solo cuando la persona crea la cuenta entrando
-- por https://anmahub.com/app/registro?p=primeros — ese link ES la invitación.
-- ===========================================================================
