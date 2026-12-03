-- Register the pavaje interest segment for Auto Tracker.
-- It remains tracking-only until a dedicated active message and destination are configured.
UPDATE public.valmex_auto_tracker_settings
SET setting_value=jsonb_set(
  setting_value,
  '{keys}',
  CASE
    WHEN coalesce(setting_value->'keys','[]'::jsonb) @> '["pavaje"]'::jsonb
      THEN coalesce(setting_value->'keys','[]'::jsonb)
    ELSE coalesce(setting_value->'keys','[]'::jsonb) || '["pavaje"]'::jsonb
  END,
  true
)
WHERE setting_key='segments';
