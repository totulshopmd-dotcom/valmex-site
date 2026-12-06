# Notă de integrare — permisiuni telefonice în admin-manage-employees

Verificare read-only a funcției Supabase active `admin-manage-employees` (versiunea 24), 06.12.2026.

## Starea confirmată

- Acțiunea `set_permissions` validează formatul cheilor și apelează RPC-ul `admin_replace_employee_permissions`.
- SQL-ul draft al telefoniei extinde allowlist-ul RPC cu `phone.access` și `phone.recordings`; migrarea nu este aplicată.
- Acțiunea `create` are un allowlist separat, în codul Edge Function, care nu include încă `phone.access` și `phone.recordings`.
- Funcția Edge activă nu este păstrată în repository la calea `supabase/functions/admin-manage-employees/index.ts`; nu am modificat versiunea live.

## Modificarea necesară înainte de activare

În codul sursă al funcției, în ramura `action === "create"`, adăugați în `allowedPermissionKeys`:
- `phone.access`
- `phone.recordings`

Aceasta permite acordarea permisiunilor chiar la crearea contului. Pentru angajații existenți, după aplicarea controlată a migrației RPC, acțiunea `set_permissions` va putea salva noile chei.

## Verificări obligatorii

1. Cont nou creat cu `phone.access` și `phone.recordings`.
2. Angajat existent căruia i se acordă și apoi i se retrage fiecare drept.
3. Încercare de setare a unei chei nepermise — trebuie respinsă.
4. Administratorul nu poate modifica propriul cont prin această funcție.
5. Confirmarea faptului că numai administratorul activ poate apela operațiunile de administrare.

Nicio modificare sau redeploy nu a fost făcută funcției Edge active.
