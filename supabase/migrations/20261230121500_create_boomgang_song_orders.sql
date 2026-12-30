BEGIN;

CREATE TABLE IF NOT EXISTS public.boomgang_song_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_name text NOT NULL CHECK (char_length(btrim(buyer_name)) BETWEEN 2 AND 120),
  buyer_email text NOT NULL CHECK (char_length(btrim(buyer_email)) BETWEEN 3 AND 254),
  buyer_phone text NOT NULL CHECK (buyer_phone ~ '^\+254[17][0-9]{8}$'),
  song_title text NOT NULL CHECK (char_length(btrim(song_title)) BETWEEN 1 AND 120),
  audio_key text NOT NULL CHECK (audio_key ~ '^boomgang/audio/[0-9a-f-]{36}\.mp3$'),
  amount_ksh integer NOT NULL DEFAULT 150 CHECK (amount_ksh = 150),
  currency text NOT NULL DEFAULT 'KES' CHECK (currency = 'KES'),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'failed')),
  paystack_reference text NOT NULL UNIQUE,
  paid_at timestamptz,
  access_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (payment_status <> 'paid' OR (paid_at IS NOT NULL AND access_expires_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS boomgang_song_orders_created_idx
  ON public.boomgang_song_orders (created_at DESC);

CREATE OR REPLACE FUNCTION public.boomgang_song_confirm_order(
  p_order_id uuid,
  p_reference text,
  p_amount_ksh integer
)
RETURNS public.boomgang_song_orders
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_order public.boomgang_song_orders%ROWTYPE;
BEGIN
  SELECT *
  INTO v_order
  FROM public.boomgang_song_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Song order not found.';
  END IF;

  IF v_order.paystack_reference IS DISTINCT FROM p_reference
     OR v_order.amount_ksh <> p_amount_ksh
     OR p_amount_ksh <> 150 THEN
    RAISE EXCEPTION 'Paystack payment details do not match this song order.';
  END IF;

  IF v_order.payment_status = 'paid' THEN
    RETURN v_order;
  END IF;

  IF v_order.payment_status <> 'pending' THEN
    RAISE EXCEPTION 'This song order is not payable.';
  END IF;

  UPDATE public.boomgang_song_orders
  SET payment_status = 'paid',
      paid_at = clock_timestamp(),
      access_expires_at = clock_timestamp() + interval '24 hours'
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

ALTER TABLE public.boomgang_song_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.boomgang_song_orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.boomgang_song_orders TO service_role;

REVOKE ALL ON FUNCTION public.boomgang_song_confirm_order(uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.boomgang_song_confirm_order(uuid, text, integer)
  TO service_role;

COMMIT;
