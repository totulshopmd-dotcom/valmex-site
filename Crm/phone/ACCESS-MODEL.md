# VALMEX Telefonie — model de acces și migrare DB

Data: 06.12.2026
Status: model confirmat; SQL pregătit pentru revizuire, neaplicat în Supabase.

## Regula aprobată
- Administrator: vede toate apelurile și înregistrările audio.
- Angajat: vede numai apelurile unde este operatorul (employee_id) sau responsabilul atribuit (assigned_to).
- Înregistrările audio cer suplimentar permisiunea phone.recordings.
- Nu se acordă automat phone.access sau phone.recordings angajaților.

## Verificări ale schemei existente
SELECT read-only în proiectul Supabase qejnbbzhpvfjeqzwotwt:
- profiles: id, full_name, role, active, created_at, avatar_path.
- clients: id UUID și assigned_to UUID, plus nume, telefon și datele clientului.
- employee_permissions: employee_id, permission_key, granted, updated_by, updated_at.
- current_user_role() returnează rolul profilului activ.
- has_crm_permission(text) acordă permisiunile administratorului și verifică employee_permissions pentru angajați.

## Fișierul SQL propus
ACCESS-MODEL-DRAFT.sql definește phone_calls, phone_recordings, phone_provider_events și phone_provider_users. RLS este activ pe toate. Clienții autentificați au doar SELECT pentru apeluri și înregistrări; evenimentele PBX sunt backend-only. Tabelul de mapare PBX este administrat doar de administrator. Numele angajaților se citesc din profiles.full_name, nu se dublează în tabela de mapare.

## Data API
Din 30 octombrie 2026, tabelele noi din schema publică nu sunt expuse automat prin Data API. Migrarea acordă explicit SELECT către authenticated numai pentru tabelele citite din CRM. RLS limitează rândurile vizibile.

## Înainte de aplicare
1. Revizuim SQL-ul și maparea statusurilor PBX.
2. Confirmăm că interfața citește doar prin sesiunea Supabase autentificată.
3. Implementăm webhook-ul în backend cu service_role numai pe server.
4. Configurăm separat bucket privat și politicile Storage după confirmarea accesului Moldcell la audio.
5. Testăm două conturi angajat și un administrator: izolare între angajați, acces complet administrator, audio blocat fără phone.recordings.
6. Aplicăm migrarea în proiectul activ numai după aprobarea explicită.

Important: niciun DDL nu a fost executat în baza de date. Aceste fișiere sunt doar propuneri salvate în branch-ul de lucru.

## Maparea utilizatorilor PBX
- Administratorul asociază profilul CRM cu extensia sau identificatorul de utilizator Moldcell.
- Interfața preia automat numele și rolul din profiles; administratorul nu introduce manual numele.
- Asocierea se păstrează în phone_provider_users, cu unicitate per furnizor/profil și per extensie.
- Webhook-ul caută identificatorul/extensia evenimentului și completează phone_calls.employee_id numai dacă identificarea este unică.
- Dacă extensia și utilizatorul indică profiluri diferite, apelul rămâne fără operator asociat până la clarificare.
