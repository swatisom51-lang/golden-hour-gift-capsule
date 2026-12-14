CREATE TABLE public.capsules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  recipient_name text NOT NULL,
  sender_name text NOT NULL DEFAULT '',
  message text NOT NULL,
  unlock_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.capsules TO service_role;
ALTER TABLE public.capsules ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.create_capsule(
  p_recipient text,
  p_sender text,
  p_message text,
  p_unlock_at timestamptz
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slug text;
  v_recipient text := btrim(coalesce(p_recipient, ''));
  v_sender text := btrim(coalesce(p_sender, ''));
  v_message text := btrim(coalesce(p_message, ''));
BEGIN
  IF char_length(v_recipient) < 1 OR char_length(v_recipient) > 60 THEN
    RAISE EXCEPTION 'invalid recipient name';
  END IF;
  IF char_length(v_sender) > 60 THEN
    RAISE EXCEPTION 'invalid sender name';
  END IF;
  IF char_length(v_message) < 1 OR char_length(v_message) > 5000 THEN
    RAISE EXCEPTION 'invalid message';
  END IF;
  IF p_unlock_at IS NULL OR p_unlock_at <= now() OR p_unlock_at > now() + interval '10 years' THEN
    RAISE EXCEPTION 'invalid unlock time';
  END IF;

  v_slug := substr(replace(gen_random_uuid()::text, '-', ''), 1, 20);
  INSERT INTO public.capsules (slug, recipient_name, sender_name, message, unlock_at)
  VALUES (v_slug, v_recipient, v_sender, v_message, p_unlock_at);
  RETURN v_slug;
END;
$$;

CREATE FUNCTION public.get_capsule(p_slug text)
RETURNS TABLE (
  recipient_name text,
  sender_name text,
  unlock_at timestamptz,
  server_now timestamptz,
  unlocked boolean,
  message text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.recipient_name,
         c.sender_name,
         c.unlock_at,
         now(),
         now() >= c.unlock_at,
         CASE WHEN now() >= c.unlock_at THEN c.message ELSE NULL END
  FROM public.capsules c
  WHERE c.slug = p_slug;
$$;

REVOKE EXECUTE ON FUNCTION public.create_capsule(text, text, text, timestamptz) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_capsule(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_capsule(text, text, text, timestamptz) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_capsule(text) TO anon, authenticated, service_role;