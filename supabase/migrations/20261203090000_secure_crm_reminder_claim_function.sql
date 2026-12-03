-- Restrict the SECURITY DEFINER reminder-claim RPC to the internal scheduler only.
REVOKE ALL ON FUNCTION public.valmex_claim_due_reminders(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_claim_due_reminders(integer) TO service_role;

-- The admin stats RPC already verifies the active administrator in its body.
REVOKE EXECUTE ON FUNCTION public.valmex_auto_tracker_admin_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.valmex_auto_tracker_admin_stats() TO authenticated, service_role;
