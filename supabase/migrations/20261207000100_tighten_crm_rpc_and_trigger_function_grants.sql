-- Tighten callable CRM RPCs and make trigger-only functions non-callable through PostgREST.
revoke all on function public.valmex_convert_quotation_to_project(uuid) from public, anon;
grant execute on function public.valmex_convert_quotation_to_project(uuid) to authenticated, service_role;

revoke all on function public.valmex_link_measurement_to_project(uuid, uuid) from public, anon;
grant execute on function public.valmex_link_measurement_to_project(uuid, uuid) to authenticated, service_role;

revoke all on function public.capture_crm_audit_with_actor_fallback() from public, anon, authenticated;
revoke all on function public.crm_notify_new_quotation() from public, anon, authenticated;
revoke all on function public.valmex_block_issued_warranty_mutation() from public, anon, authenticated;
revoke all on function public.valmex_mark_calculator_project() from public, anon, authenticated;
