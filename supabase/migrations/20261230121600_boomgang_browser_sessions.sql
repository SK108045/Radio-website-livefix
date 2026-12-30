BEGIN;

ALTER TABLE public.boomgang_song_orders
  ADD COLUMN IF NOT EXISTS browser_session_hash text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'boomgang_song_orders_browser_session_hash_format'
      AND conrelid = 'public.boomgang_song_orders'::regclass
  ) THEN
    ALTER TABLE public.boomgang_song_orders
      ADD CONSTRAINT boomgang_song_orders_browser_session_hash_format
      CHECK (browser_session_hash IS NULL OR browser_session_hash ~ '^[0-9a-f]{64}$');
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS boomgang_song_orders_browser_session_hash_idx
  ON public.boomgang_song_orders (browser_session_hash)
  WHERE browser_session_hash IS NOT NULL;

-- The orders table remains accessible only to the server-side service role.
ALTER TABLE public.boomgang_song_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.boomgang_song_orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.boomgang_song_orders TO service_role;

COMMIT;
