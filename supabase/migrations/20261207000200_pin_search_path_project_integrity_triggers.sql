-- Pin the execution search_path for project-integrity trigger functions.
alter function public.valmex_guard_project_client_change() set search_path = public;
alter function public.valmex_validate_intervention_warranty_project() set search_path = public;
alter function public.valmex_validate_payment_contract_project() set search_path = public;
alter function public.valmex_validate_project_client_link() set search_path = public;
alter function public.valmex_validate_project_client_required() set search_path = public;
alter function public.valmex_validate_task_project_client() set search_path = public;
alter function public.valmex_validate_warranty_contract_project() set search_path = public;
