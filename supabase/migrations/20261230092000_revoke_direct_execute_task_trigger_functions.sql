
revoke all on function public.guard_task_archival() from public, anon, authenticated;
revoke all on function public.guard_task_participants() from public, anon, authenticated;
revoke all on function public.guard_task_recurrence_metadata() from public, anon, authenticated;
revoke all on function public.crm_notify_task_collaborators() from public, anon, authenticated;
revoke all on function public.crm_queue_task_collaborator_fcm() from public, anon, authenticated;
