# Audit de securitate — Telefonie VALMEX CRM

Data verificării: 06.12.2026  
Mediu: proiectul Supabase VALMEX conectat; verificări SQL exclusiv SELECT și Advisors.  
Status: analiză și documentație pe branch; nicio migrare aplicată.

## 1. Starea bazei de date

La verificare nu există încă tabelele:
- `phone_calls`
- `phone_recordings`
- `phone_provider_events`
- `phone_provider_users`

Prin urmare, politicile RLS ale telefoniei nu pot fi testate pe date reale până la instalarea schemei aprobate.

## 2. Modelul de acces revizuit

- Administratorul activ (`administrator`) vede toate apelurile.
- Angajatul vede apelurile unde `employee_id = auth.uid()` sau `assigned_to = auth.uid()`.
- Accesul la metadatele înregistrărilor cere `phone.access` și `phone.recordings`, plus dreptul de vizualizare asupra apelului asociat.
- `phone_provider_events` rămâne backend-only; payload-urile PBX nu sunt expuse utilizatorilor CRM.
- `phone_provider_users` poate fi administrată doar de administrator.
- Nicio permisiune nu se acordă automat.

Funcția live `has_crm_permission(text)` este SECURITY DEFINER, are `search_path` gol și acordă implicit acces administratorului activ; angajații sunt verificați prin `employee_permissions`.

## 3. Corecție aplicată în SQL-ul draft

Constrângerea reală `profiles_role_check` permite rolurile:
`administrator`, `vanzari`, `masuratori`, `montaj`, `responsabil_santier`, `employee`.

SQL-ul draft a fost corectat astfel încât RPC-ul de administrare a permisiunilor să accepte aceste roluri de angajați, nu doar valoarea `employee`. Lista de permisiuni include `phone.access` și `phone.recordings`.

Funcția existentă `admin_replace_employee_permissions(uuid,text[],uuid)` este executabilă numai de `service_role` și `postgres` în proiectul live. Draft-ul păstrează acest model: revocă accesul `PUBLIC`, `anon`, `authenticated` și acordă EXECUTE doar `service_role`. Nu se expune RPC-ul direct browserului.

## 4. Verificări necesare după migrare

Nu pot fi declarate trecute înainte ca tabelele să existe. După aprobarea și aplicarea separată a migrației trebuie testate:

1. Administrator: vede toate apelurile și mapările PBX.
2. Angajat A: vede apelurile sale și cele alocate lui, nu apelurile angajatului B.
3. Angajat fără `phone.access`: nu vede registrul.
4. Angajat cu `phone.access`, fără `phone.recordings`: vede apelurile, dar nu metadatele/fișierele înregistrărilor.
5. Angajat cu ambele permisiuni: poate accesa doar înregistrările apelurilor pe care le poate vedea.
6. Angajat: nu poate crea, modifica sau șterge mapări PBX.
7. `anon` și utilizatorii autentificați nu pot citi evenimentele PBX.
8. Evenimente duplicate: webhook-ul nu dublează apelurile și notificările.
9. Apeluri cu numere necunoscute sau duplicate: nu se asociază automat la un client ambiguu.

## 5. Rezultatul Advisors — proiectul existent

Advisors a semnalat și constatări generale, preexistente fundației telefoniei:
- tabele cu RLS activ, dar fără politici;
- funcții cu `search_path` modificabil;
- funcții SECURITY DEFINER executabile de `anon` sau `authenticated`;
- politici RLS permisive multiple pe unele tabele.

Aceste constatări nu au fost introduse de modificările telefoniei. Nu au fost modificate funcții sau politici existente, deoarece ar putea afecta alte module CRM. Ele necesită audit separat, individual, înainte de remediere.

## 6. Limite și activări excluse

- Nicio modificare SQL nu a fost executată.
- Webhook-ul Moldcell nu este deployat.
- Niciun secret sau token nu a fost creat/modificat.
- Bucket-ul privat pentru înregistrări nu a fost creat.
- Nu s-a activat audio, click-to-call sau WebRTC.
- Nu s-a făcut deploy și nu s-a modificat branch-ul principal.

