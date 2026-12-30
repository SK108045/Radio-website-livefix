BEGIN;

ALTER TABLE public.boomgang_song_orders
  ADD COLUMN IF NOT EXISTS checkout_session_hash text,
  ADD COLUMN IF NOT EXISTS access_session_hash text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'boomgang_song_orders_checkout_session_hash_format'
      AND conrelid = 'public.boomgang_song_orders'::regclass
  ) THEN
    ALTER TABLE public.boomgang_song_orders
      ADD CONSTRAINT boomgang_song_orders_checkout_session_hash_format
      CHECK (checkout_session_hash IS NULL OR checkout_session_hash ~ '^[0-9a-f]{64}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'boomgang_song_orders_access_session_hash_format'
      AND conrelid = 'public.boomgang_song_orders'::regclass
  ) THEN
    ALTER TABLE public.boomgang_song_orders
      ADD CONSTRAINT boomgang_song_orders_access_session_hash_format
      CHECK (access_session_hash IS NULL OR access_session_hash ~ '^[0-9a-f]{64}$');
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS boomgang_song_orders_checkout_session_hash_uidx
  ON public.boomgang_song_orders (checkout_session_hash)
  WHERE checkout_session_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS boomgang_song_orders_access_session_hash_uidx
  ON public.boomgang_song_orders (access_session_hash)
  WHERE access_session_hash IS NOT NULL;

-- The orders table remains accessible only to the server-side service role.
ALTER TABLE public.boomgang_song_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.boomgang_song_orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.boomgang_song_orders TO service_role;

COMMIT;
