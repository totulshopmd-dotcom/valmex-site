-- Keep each Calculator LIVE save request idempotent for the lifetime of its client request token.
-- A fresh intentional offer receives a new client_request_id; retries reuse the same token.
CREATE OR REPLACE FUNCTION public.valmex_live_save_offer(
  p_client jsonb,
  p_project jsonb,
  p_measurement jsonb,
  p_quotation jsonb,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid;
  v_fingerprint text;
  v_result jsonb;
  v_items jsonb;
  v_request_id text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Utilizator neautentificat.';
  END IF;

  v_items := coalesce(p_items, '[]'::jsonb);
  IF jsonb_typeof(v_items) <> 'array' THEN
    RAISE EXCEPTION 'Pozițiile ofertei trebuie să fie o listă.';
  END IF;
  IF jsonb_array_length(v_items) > 100 THEN
    RAISE EXCEPTION 'Oferta nu poate conține mai mult de 100 poziții.';
  END IF;
  IF pg_catalog.octet_length(coalesce(p_client, '{}'::jsonb)::text)
     + pg_catalog.octet_length(coalesce(p_project, '{}'::jsonb)::text)
     + pg_catalog.octet_length(coalesce(p_measurement, '{}'::jsonb)::text)
     + pg_catalog.octet_length(coalesce(p_quotation, '{}'::jsonb)::text)
     + pg_catalog.octet_length(v_items::text) > 1048576 THEN
    RAISE EXCEPTION 'Datele ofertei depășesc limita permisă.';
  END IF;

  -- The payload includes client_request_id, which is stable for retries and
  -- regenerated for a deliberately new offer, even when every field is identical.
  v_request_id := nullif(pg_catalog.btrim(p_quotation->>'client_request_id'), '');
  IF v_request_id IS NOT NULL THEN
    IF v_request_id !~ '^[A-Za-z0-9-]{16,100}

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_uid::text || v_fingerprint, 0)
  );

  -- Do not expire this result after five minutes. A lost response, refresh, or
  -- delayed retry must return the original client/project/quotation identifiers.
  SELECT result
    INTO v_result
    FROM public.offer_save_idempotency
   WHERE actor_id = v_uid
     AND fingerprint = v_fingerprint;

  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;

  PERFORM pg_catalog.set_config('valmex.origin_calculator_live', 'true', true);

  v_result := public.valmex_live_save_offer_legacy(
    p_client, p_project, p_measurement, p_quotation, v_items
  );

  INSERT INTO public.offer_save_idempotency(actor_id, fingerprint, result, created_at)
  VALUES (v_uid, v_fingerprint, v_result, now())
  ON CONFLICT (actor_id, fingerprint)
  DO UPDATE SET result = EXCLUDED.result;

  RETURN v_result;
END
$function$;
 THEN
      RAISE EXCEPTION 'Cheia de idempotency a ofertei nu este validă.';
    END IF;
    -- The client token is the identity of one intentional offer attempt.
    -- A retry must replay the original result even if connection timing changes.
    v_fingerprint := pg_catalog.md5(v_uid::text || ':' || v_request_id);
  ELSE
    -- Backward compatibility for older calculator clients that do not send a token.
    v_fingerprint := pg_catalog.md5(
      pg_catalog.jsonb_build_array(p_client, p_project, p_measurement, p_quotation, v_items)::text
    );
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_uid::text || v_fingerprint, 0)
  );

  -- Do not expire this result after five minutes. A lost response, refresh, or
  -- delayed retry must return the original client/project/quotation identifiers.
  SELECT result
    INTO v_result
    FROM public.offer_save_idempotency
   WHERE actor_id = v_uid
     AND fingerprint = v_fingerprint;

  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;

  PERFORM pg_catalog.set_config('valmex.origin_calculator_live', 'true', true);

  v_result := public.valmex_live_save_offer_legacy(
    p_client, p_project, p_measurement, p_quotation, v_items
  );

  INSERT INTO public.offer_save_idempotency(actor_id, fingerprint, result, created_at)
  VALUES (v_uid, v_fingerprint, v_result, now())
  ON CONFLICT (actor_id, fingerprint)
  DO UPDATE SET result = EXCLUDED.result;

  RETURN v_result;
END
$function$;
