-- Sync the live Auto Tracker scheduling functions to source control.
-- Uses the configured time zone, delay values, and sending windows consistently.
CREATE OR REPLACE FUNCTION public.valmex_auto_tracker_delivery_guard(p_limit integer DEFAULT 20)
 RETURNS TABLE(queue_id uuid, visitor_id uuid, segment_key text, planned_at timestamp with time zone, message_title text, guard_status text, blockers text[])
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
DECLARE
  lim integer := greatest(1,least(coalesce(p_limit,20),50));
  r record;
  b text[];
  v_status text;
  cfg jsonb;
  tz text;
  local_now timestamp;
  primary_start time;
  primary_end time;
  secondary_start time;
  secondary_end time;
BEGIN
  IF coalesce(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required';
  END IF;

  SELECT coalesce((SELECT setting_value FROM public.valmex_auto_tracker_settings WHERE setting_key='rules'), '{}'::jsonb) INTO cfg;
  tz := CASE
    WHEN EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = nullif(cfg->>'timezone',''))
      THEN cfg->>'timezone'
    ELSE 'Europe/Chisinau'
  END;
  primary_start := CASE
    WHEN coalesce(cfg->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'primary_window','-',1)::time < split_part(cfg->>'primary_window','-',2)::time
      THEN split_part(cfg->>'primary_window','-',1)::time ELSE time '17:30' END;
  primary_end := CASE
    WHEN coalesce(cfg->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'primary_window','-',1)::time < split_part(cfg->>'primary_window','-',2)::time
      THEN split_part(cfg->>'primary_window','-',2)::time ELSE time '20:30' END;
  secondary_start := CASE
    WHEN coalesce(cfg->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'secondary_window','-',1)::time < split_part(cfg->>'secondary_window','-',2)::time
      THEN split_part(cfg->>'secondary_window','-',1)::time ELSE time '10:00' END;
  secondary_end := CASE
    WHEN coalesce(cfg->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'secondary_window','-',1)::time < split_part(cfg->>'secondary_window','-',2)::time
      THEN split_part(cfg->>'secondary_window','-',2)::time ELSE time '12:00' END;

  local_now := now() AT TIME ZONE tz;
  PERFORM public.valmex_auto_tracker_revalidate_queue();

  FOR r IN
    SELECT p.queue_id,p.visitor_id,p.segment_key,p.segment_score,p.message_title,p.blockers,q.planned_at AS qplanned
    FROM public.valmex_auto_tracker_test_preview(lim) p
    JOIN public.valmex_auto_tracker_preparation_queue q ON q.id=p.queue_id
    ORDER BY q.planned_at NULLS LAST,p.segment_score DESC
  LOOP
    b := coalesce(r.blockers,ARRAY[]::text[]) || array_remove(ARRAY[
      CASE WHEN r.qplanned IS NULL THEN 'planned_time_missing' END,
      CASE WHEN r.qplanned>now() THEN 'not_due' END,
      CASE WHEN r.qplanned<=now() AND NOT (
        local_now::time BETWEEN primary_start AND primary_end
        OR local_now::time BETWEEN secondary_start AND secondary_end
      ) THEN 'current_sending_window_closed' END,
      CASE WHEN r.qplanned IS NOT NULL AND (r.qplanned AT TIME ZONE tz)::date < local_now::date THEN 'plan_expired' END
    ],NULL);
    SELECT coalesce(array_agg(DISTINCT x),'{}'::text[]) INTO b FROM unnest(b) x;
    v_status := CASE WHEN cardinality(b)=0 THEN 'ready_no_send' ELSE 'blocked_or_waiting' END;

    INSERT INTO public.valmex_auto_tracker_guard_audit(queue_id,visitor_id,segment_key,planned_at,guard_status,blockers)
    VALUES(r.queue_id,r.visitor_id,r.segment_key,r.qplanned,v_status,b);

    queue_id:=r.queue_id;
    visitor_id:=r.visitor_id;
    segment_key:=r.segment_key;
    planned_at:=r.qplanned;
    message_title:=r.message_title;
    guard_status:=v_status;
    blockers:=b;
    RETURN NEXT;
  END LOOP;
END;
$function$


CREATE OR REPLACE FUNCTION public.valmex_auto_tracker_eligibility_candidates()
 RETURNS TABLE(visitor_id uuid, visitor_key text, segment_key text, segment_score integer, last_activity_at timestamp with time zone, subscription_id uuid, eligibility_reason text, eligible_now boolean)
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
WITH settings AS (
  SELECT
    coalesce((SELECT setting_value FROM public.valmex_auto_tracker_settings WHERE setting_key='rules'), '{}'::jsonb) AS setting_value,
    CASE
      WHEN EXISTS (
        SELECT 1 FROM pg_catalog.pg_timezone_names
        WHERE name = nullif((SELECT setting_value->>'timezone' FROM public.valmex_auto_tracker_settings WHERE setting_key='rules'),'')
      ) THEN (SELECT setting_value->>'timezone' FROM public.valmex_auto_tracker_settings WHERE setting_key='rules')
      ELSE 'Europe/Chisinau'
    END AS timezone_name
),
ranked_segments AS (
  SELECT s.visitor_id,s.segment_key,s.score,s.last_signal_at,
         row_number() OVER (PARTITION BY s.visitor_id ORDER BY s.score DESC,s.last_signal_at DESC) rn
  FROM public.valmex_auto_tracker_segments s
  WHERE s.active=true
),
candidates AS (
  SELECT
    v.id AS visitor_id,
    v.visitor_key,
    rs.segment_key,
    rs.score AS segment_score,
    v.last_activity_at,
    v.subscription_id,
    CASE
      WHEN v.push_consent IS DISTINCT FROM true THEN 'no_push_consent'
      WHEN v.consent_at IS NULL THEN 'push_consent_timestamp_missing'
      WHEN v.status IS DISTINCT FROM 'active' THEN 'visitor_not_active'
      WHEN sub.id IS NULL OR sub.active IS DISTINCT FROM true THEN 'subscription_inactive'
      WHEN EXISTS (SELECT 1 FROM public.valmex_auto_tracker_events e WHERE e.visitor_id=v.id AND e.event_key='lead_submit') THEN 'lead_submitted'
      WHEN EXISTS (
        SELECT 1 FROM public.valmex_auto_tracker_send_history h
        WHERE h.visitor_id=v.id AND h.send_status IN ('sent','success')
          AND h.sent_at > now() - make_interval(hours => greatest(0,coalesce((settings.setting_value->>'cooldown_hours')::int,48)))
      ) THEN 'cooldown'
      WHEN (
        SELECT count(*) FROM public.valmex_auto_tracker_send_history h
        WHERE h.visitor_id=v.id AND h.send_status IN ('sent','success')
          AND h.sent_at >= date_trunc('week', now() AT TIME ZONE settings.timezone_name) AT TIME ZONE settings.timezone_name
      ) >= greatest(0,coalesce((settings.setting_value->>'max_push_week')::int,2)) THEN 'weekly_limit'
      WHEN v.last_activity_at > now() - make_interval(hours => greatest(0,coalesce((settings.setting_value->>'delay_hours_min')::int,2))) THEN 'delay_not_reached'
      WHEN v.last_activity_at < now() - make_interval(hours => greatest(0,coalesce((settings.setting_value->>'delay_hours_max')::int,6))) THEN 'delay_expired'
      WHEN NOT (
        (now() AT TIME ZONE settings.timezone_name)::time BETWEEN
          CASE
            WHEN coalesce(settings.setting_value->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
             AND split_part(settings.setting_value->>'primary_window','-',1)::time < split_part(settings.setting_value->>'primary_window','-',2)::time
              THEN split_part(settings.setting_value->>'primary_window','-',1)::time ELSE time '17:30' END
          AND
          CASE
            WHEN coalesce(settings.setting_value->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
             AND split_part(settings.setting_value->>'primary_window','-',1)::time < split_part(settings.setting_value->>'primary_window','-',2)::time
              THEN split_part(settings.setting_value->>'primary_window','-',2)::time ELSE time '20:30' END
        OR
        (now() AT TIME ZONE settings.timezone_name)::time BETWEEN
          CASE
            WHEN coalesce(settings.setting_value->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
             AND split_part(settings.setting_value->>'secondary_window','-',1)::time < split_part(settings.setting_value->>'secondary_window','-',2)::time
              THEN split_part(settings.setting_value->>'secondary_window','-',1)::time ELSE time '10:00' END
          AND
          CASE
            WHEN coalesce(settings.setting_value->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
             AND split_part(settings.setting_value->>'secondary_window','-',1)::time < split_part(settings.setting_value->>'secondary_window','-',2)::time
              THEN split_part(settings.setting_value->>'secondary_window','-',2)::time ELSE time '12:00' END
      ) THEN 'outside_sending_window'
      WHEN coalesce((settings.setting_value->>'enabled')::boolean,false) IS DISTINCT FROM true THEN 'automation_disabled'
      ELSE 'eligible_preparation_only'
    END AS eligibility_reason
  FROM public.valmex_auto_tracker_visitors v
  JOIN ranked_segments rs ON rs.visitor_id=v.id AND rs.rn=1
  LEFT JOIN public.valmex_native_push_subscriptions sub ON sub.id=v.subscription_id
  CROSS JOIN settings
)
SELECT c.visitor_id,c.visitor_key,c.segment_key,c.segment_score,c.last_activity_at,
       c.subscription_id,c.eligibility_reason,
       (c.eligibility_reason='eligible_preparation_only') AS eligible_now
FROM candidates c;
$function$


CREATE OR REPLACE FUNCTION public.valmex_auto_tracker_plan_time(p_now timestamp with time zone DEFAULT now())
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  cfg jsonb;
  tz text;
  local_now timestamp;
  primary_start time;
  primary_end time;
  secondary_start time;
  secondary_end time;
  next_start time;
  candidate timestamp;
BEGIN
  SELECT coalesce((SELECT setting_value FROM public.valmex_auto_tracker_settings WHERE setting_key='rules'), '{}'::jsonb) INTO cfg;
  tz := CASE
    WHEN EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = nullif(cfg->>'timezone',''))
      THEN cfg->>'timezone'
    ELSE 'Europe/Chisinau'
  END;

  primary_start := CASE
    WHEN coalesce(cfg->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'primary_window','-',1)::time < split_part(cfg->>'primary_window','-',2)::time
      THEN split_part(cfg->>'primary_window','-',1)::time ELSE time '17:30' END;
  primary_end := CASE
    WHEN coalesce(cfg->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'primary_window','-',1)::time < split_part(cfg->>'primary_window','-',2)::time
      THEN split_part(cfg->>'primary_window','-',2)::time ELSE time '20:30' END;
  secondary_start := CASE
    WHEN coalesce(cfg->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'secondary_window','-',1)::time < split_part(cfg->>'secondary_window','-',2)::time
      THEN split_part(cfg->>'secondary_window','-',1)::time ELSE time '10:00' END;
  secondary_end := CASE
    WHEN coalesce(cfg->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
     AND split_part(cfg->>'secondary_window','-',1)::time < split_part(cfg->>'secondary_window','-',2)::time
      THEN split_part(cfg->>'secondary_window','-',2)::time ELSE time '12:00' END;

  local_now := coalesce(p_now, now()) AT TIME ZONE tz;
  IF local_now::time BETWEEN primary_start AND primary_end
     OR local_now::time BETWEEN secondary_start AND secondary_end THEN
    candidate := local_now;
  ELSE
    SELECT min(t.start_time) INTO next_start
    FROM (VALUES (primary_start),(secondary_start)) AS t(start_time)
    WHERE t.start_time > local_now::time;

    IF next_start IS NULL THEN
      candidate := (local_now::date + 1) + least(primary_start, secondary_start);
    ELSE
      candidate := local_now::date + next_start;
    END IF;
  END IF;

  RETURN candidate AT TIME ZONE tz;
END;
$function$


CREATE OR REPLACE FUNCTION public.valmex_auto_tracker_plan_time(p_visitor uuid, p_activity timestamp with time zone, p_now timestamp with time zone DEFAULT now())
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  cfg jsonb;
  delay_min integer;
  delay_max integer;
  delay_h integer;
  tz text;
  target_local timestamp;
  seed_value bigint;
BEGIN
  SELECT coalesce((SELECT setting_value FROM public.valmex_auto_tracker_settings WHERE setting_key='rules'), '{}'::jsonb) INTO cfg;
  tz := CASE
    WHEN EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = nullif(cfg->>'timezone',''))
      THEN cfg->>'timezone'
    ELSE 'Europe/Chisinau'
  END;
  delay_min := CASE WHEN coalesce(cfg->>'delay_hours_min','') ~ '^[0-9]+$'
    THEN greatest(0, least(168, (cfg->>'delay_hours_min')::integer)) ELSE 2 END;
  delay_max := CASE WHEN coalesce(cfg->>'delay_hours_max','') ~ '^[0-9]+$'
    THEN greatest(delay_min, least(168, (cfg->>'delay_hours_max')::integer)) ELSE greatest(delay_min,6) END;

  seed_value := hashtextextended(coalesce(p_visitor::text,'') || coalesce(p_activity::text,''), 0);
  delay_h := delay_min + mod(abs(seed_value), (delay_max - delay_min + 1)::bigint)::integer;
  target_local := greatest(coalesce(p_now,now()), coalesce(p_activity,coalesce(p_now,now())) + make_interval(hours => delay_h)) AT TIME ZONE tz;

  RETURN public.valmex_auto_tracker_plan_time(target_local AT TIME ZONE tz);
END;
$function$


CREATE OR REPLACE FUNCTION public.valmex_auto_tracker_test_preview(p_limit integer DEFAULT 20)
 RETURNS TABLE(queue_id uuid, visitor_id uuid, segment_key text, segment_score integer, visitor_status text, push_consent boolean, subscription_active boolean, message_id uuid, message_title text, blockers text[])
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
BEGIN
  IF coalesce(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required';
  END IF;

  RETURN QUERY
  WITH rules AS (
    SELECT
      coalesce((SELECT setting_value FROM public.valmex_auto_tracker_settings WHERE setting_key='rules'), '{}'::jsonb) AS setting_value,
      CASE
        WHEN EXISTS (
          SELECT 1 FROM pg_catalog.pg_timezone_names
          WHERE name = nullif((SELECT setting_value->>'timezone' FROM public.valmex_auto_tracker_settings WHERE setting_key='rules'),'')
        ) THEN (SELECT setting_value->>'timezone' FROM public.valmex_auto_tracker_settings WHERE setting_key='rules')
        ELSE 'Europe/Chisinau'
      END AS timezone_name
  ),
  candidates AS (
    SELECT q.id AS qid,q.visitor_id,q.segment_key,q.segment_score,q.planned_at,q.prepared_at,
           v.status AS vstatus,v.push_consent,v.consent_at,v.subscription_id,v.last_activity_at,
           sub.active AS subactive
    FROM public.valmex_auto_tracker_preparation_queue q
    JOIN public.valmex_auto_tracker_visitors v ON v.id=q.visitor_id
    LEFT JOIN public.valmex_native_push_subscriptions sub ON sub.id=v.subscription_id
    WHERE q.queue_status='prepared'
    ORDER BY q.segment_score DESC,q.prepared_at ASC
    LIMIT greatest(1,least(coalesce(p_limit,20),50))
  ),
  chosen AS (
    SELECT c.*,m.id AS mid,m.title AS mtitle,r.setting_value,r.timezone_name
    FROM candidates c
    CROSS JOIN rules r
    LEFT JOIN LATERAL (
      SELECT mm.id,mm.title
      FROM public.valmex_auto_tracker_messages mm
      WHERE mm.active=true AND mm.segment_key=c.segment_key
      ORDER BY mm.last_used_at NULLS FIRST,mm.created_at ASC
      LIMIT 1
    ) m ON true
  )
  SELECT x.qid,x.visitor_id,x.segment_key,x.segment_score,x.vstatus,x.push_consent,
         coalesce(x.subactive,false),x.mid,x.mtitle,
         array_remove(ARRAY[
           CASE WHEN x.push_consent IS DISTINCT FROM true OR x.consent_at IS NULL THEN 'consent_invalid' END,
           CASE WHEN x.vstatus IS DISTINCT FROM 'active' THEN 'visitor_not_active' END,
           CASE WHEN x.subactive IS DISTINCT FROM true THEN 'subscription_inactive' END,
           CASE WHEN x.last_activity_at>x.prepared_at THEN 'visitor_activity_changed' END,
           CASE WHEN EXISTS (SELECT 1 FROM public.valmex_auto_tracker_events e WHERE e.visitor_id=x.visitor_id AND e.event_key='lead_submit') THEN 'converted_lead' END,
           CASE WHEN x.mid IS NULL THEN 'no_active_segment_message' END,
           CASE WHEN coalesce((x.setting_value->>'enabled')::boolean,false) IS DISTINCT FROM true THEN 'automation_disabled' END,
           CASE WHEN EXISTS (
             SELECT 1 FROM public.valmex_auto_tracker_send_history h
             WHERE h.visitor_id=x.visitor_id
               AND h.send_status IN ('sent','success','test_reserved','reserved')
               AND h.created_at > now()-make_interval(hours=>greatest(0,coalesce((x.setting_value->>'cooldown_hours')::int,48)))
           ) THEN 'cooldown' END,
           CASE WHEN (
             SELECT count(*) FROM public.valmex_auto_tracker_send_history h
             WHERE h.visitor_id=x.visitor_id
               AND h.send_status IN ('sent','success','test_reserved','reserved')
               AND h.created_at >= date_trunc('week',now() AT TIME ZONE x.timezone_name) AT TIME ZONE x.timezone_name
           ) >= greatest(0,coalesce((x.setting_value->>'max_push_week')::int,2)) THEN 'weekly_limit' END,
           CASE WHEN x.planned_at IS NULL THEN 'planned_time_missing' END,
           CASE WHEN x.planned_at>now() THEN 'not_due' END,
           CASE WHEN x.planned_at IS NOT NULL AND NOT (
             (x.planned_at AT TIME ZONE x.timezone_name)::time BETWEEN
               CASE
                 WHEN coalesce(x.setting_value->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
                  AND split_part(x.setting_value->>'primary_window','-',1)::time < split_part(x.setting_value->>'primary_window','-',2)::time
                   THEN split_part(x.setting_value->>'primary_window','-',1)::time ELSE time '17:30' END
               AND
               CASE
                 WHEN coalesce(x.setting_value->>'primary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
                  AND split_part(x.setting_value->>'primary_window','-',1)::time < split_part(x.setting_value->>'primary_window','-',2)::time
                   THEN split_part(x.setting_value->>'primary_window','-',2)::time ELSE time '20:30' END
             OR
             (x.planned_at AT TIME ZONE x.timezone_name)::time BETWEEN
               CASE
                 WHEN coalesce(x.setting_value->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-9][0-9]$'
                  AND split_part(x.setting_value->>'secondary_window','-',1)::time < split_part(x.setting_value->>'secondary_window','-',2)::time
                   THEN split_part(x.setting_value->>'secondary_window','-',1)::time ELSE time '10:00' END
               AND
               CASE
                 WHEN coalesce(x.setting_value->>'secondary_window','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$'
                  AND split_part(x.setting_value->>'secondary_window','-',1)::time < split_part(x.setting_value->>'secondary_window','-',2)::time
                   THEN split_part(x.setting_value->>'secondary_window','-',2)::time ELSE time '12:00' END
           ) THEN 'outside_sending_window' END
         ],NULL)
  FROM chosen x;
END;
$function$


REVOKE ALL ON FUNCTION public.valmex_auto_tracker_eligibility_candidates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_auto_tracker_eligibility_candidates() TO service_role;
REVOKE ALL ON FUNCTION public.valmex_auto_tracker_test_preview(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_auto_tracker_test_preview(integer) TO service_role;
REVOKE ALL ON FUNCTION public.valmex_auto_tracker_delivery_guard(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_auto_tracker_delivery_guard(integer) TO service_role;
