-- Atomic conversion and final sender guard for VALMEX Auto Tracker.


REVOKE ALL ON FUNCTION public.valmex_auto_tracker_convert_visitor(text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_auto_tracker_convert_visitor(text,text,text,text) TO service_role;
REVOKE ALL ON FUNCTION public.valmex_auto_tracker_sender_atomic_claim(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_auto_tracker_sender_atomic_claim(uuid) TO service_role;
