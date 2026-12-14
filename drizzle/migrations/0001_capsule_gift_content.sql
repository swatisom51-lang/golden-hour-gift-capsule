ALTER TABLE public.capsules ADD COLUMN edit_key text;
ALTER TABLE public.capsules ADD COLUMN gift jsonb;

CREATE FUNCTION public.create_capsule_with_key(
  p_recipient text,
  p_sender text,
  p_message text,
  p_unlock_at timestamptz
) RETURNS TABLE (capsule_slug text, capsule_key text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slug text;
  v_key text := replace(gen_random_uuid()::text, '-', '');
BEGIN
  v_slug := public.create_capsule(p_recipient, p_sender, p_message, p_unlock_at);
  UPDATE public.capsules c SET edit_key = v_key WHERE c.slug = v_slug;
  RETURN QUERY SELECT v_slug, v_key;
END;
$$;

CREATE FUNCTION public.get_capsule_gift(p_slug text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN now() >= c.unlock_at THEN c.gift ELSE NULL END
  FROM public.capsules c
  WHERE c.slug = p_slug;
$$;

CREATE FUNCTION public.get_capsule_for_edit(p_slug text, p_key text)
RETURNS TABLE (
  recipient_name text,
  sender_name text,
  unlock_at timestamptz,
  message text,
  gift jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.recipient_name, c.sender_name, c.unlock_at, c.message, c.gift
  FROM public.capsules c
  WHERE c.slug = p_slug AND c.edit_key IS NOT NULL AND c.edit_key = p_key;
$$;

CREATE FUNCTION public.save_capsule_content(p_slug text, p_key text, p_message text, p_gift jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_message text := btrim(coalesce(p_message, ''));
BEGIN
  IF char_length(v_message) < 1 OR char_length(v_message) > 5000 THEN
    RAISE EXCEPTION 'invalid message';
  END IF;
  IF p_gift IS NOT NULL AND (jsonb_typeof(p_gift) <> 'object' OR octet_length(p_gift::text) > 40000) THEN
    RAISE EXCEPTION 'invalid gift';
  END IF;
  UPDATE public.capsules c
  SET message = v_message, gift = p_gift
  WHERE c.slug = p_slug AND c.edit_key IS NOT NULL AND c.edit_key = p_key;
  RETURN FOUND;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_capsule_with_key(text, text, text, timestamptz) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_capsule_gift(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_capsule_for_edit(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.save_capsule_content(text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_capsule_with_key(text, text, text, timestamptz) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_capsule_gift(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_capsule_for_edit(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_capsule_content(text, text, text, jsonb) TO anon, authenticated, service_role;