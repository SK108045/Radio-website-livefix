BEGIN;

CREATE TABLE IF NOT EXISTS public.rieng_contract_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  agreement_version text NOT NULL,
  status text NOT NULL DEFAULT 'issued'
    CHECK (status IN ('issued', 'signed', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  signed_at timestamptz,
  signer_full_name text,
  signer_capacity text,
  signer_entity text NOT NULL DEFAULT 'BoomGang',
  signer_email text,
  signature_strokes jsonb,
  consent_text_version text,
  signing_ip_hash text CHECK (signing_ip_hash IS NULL OR signing_ip_hash ~ '^[0-9a-f]{64}$'),
  signing_user_agent text,
  signed_pdf_path text,
  signed_pdf_sha256 text CHECK (signed_pdf_sha256 IS NULL OR signed_pdf_sha256 ~ '^[0-9a-f]{64}$'),
  CHECK (
    status <> 'signed'
    OR (
      signed_at IS NOT NULL
      AND signer_full_name IS NOT NULL
      AND signer_capacity IS NOT NULL
      AND signer_email IS NOT NULL
      AND signature_strokes IS NOT NULL
      AND signed_pdf_path IS NOT NULL
      AND signed_pdf_sha256 IS NOT NULL
    )
  ),
  CHECK (signature_strokes IS NULL OR jsonb_typeof(signature_strokes) = 'array')
);

CREATE INDEX IF NOT EXISTS rieng_contract_invites_status_expiry_idx
  ON public.rieng_contract_invitations (status, expires_at);

ALTER TABLE public.rieng_contract_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rieng_contract_invitations FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.rieng_contract_invitations TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'rieng-contracts',
  'rieng-contracts',
  false,
  10485760,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

COMMIT;
