# VALMEX — Arhitectura notificărilor

Documentația descrie implementarea verificată la 3 decembrie 2026. Website-ul folosește Web Push nativ, iar CRM folosește FCM.

## 1. Notificări pentru vizitatorii website-ului

- Sistem: Web Push nativ, cu VAPID.
- Service Worker: `/native-push/sw.js`, scope `/native-push/`.
- Abonamente: `valmex_native_push_subscriptions`.
- Înregistrare abonament: Edge Function `valmex-native-push-subscribe`.
- După acceptarea consimțământului site-ului, `valmex-notifications.js` creează mai întâi identificatorul Auto Tracker și afișează o singură invitație discretă; permisiunea browserului este cerută numai după apăsarea butonului de activare.
- La refuzul sau retragerea consimțământului, `valmex-notifications.js` dezabonează browserul și apelează `valmex-native-push-unsubscribe`, care marchează abonamentul inactiv în Supabase.
- Pagina veche `/native-push/` redirecționează către site; abonarea nu mai poate ocoli fluxul unificat de consimțământ.
- Expediere generală către toți abonații activi: `valmex-native-push-send`, disponibilă doar administratorilor CRM autentificați.
- Test individual pentru un abonament: `valmex-native-push-test`.
- Administrația de pe pagina CRM indică numărul abonaților activi și cere confirmare explicită înainte de trimiterea către întreaga audiență.

## 2. VALMEX Auto Lead Tracker

Auto Lead Tracker este un flux separat de notificările interne CRM, dar folosește abonamentele Web Push ale website-ului.

- Evenimentele sunt înregistrate prin `valmex-auto-tracker-event` după acceptarea consimțământului de tracking.
- Asocierea abonamentului cu vizitatorul este făcută de `valmex-native-push-subscribe`, numai după acordul Push al browserului.
- Vizitatorii convertiți prin `lead_submit`, cei fără acord, cei fără abonament activ și cei care depășesc limitele sunt excluși.
- Regulile sunt păstrate în `valmex_auto_tracker_settings`: intervale, fus orar, întârziere, cooldown și limită săptămânală.
- Cron-ul `valmex-auto-tracker-reevaluate` rulează la fiecare 15 minute și pregătește candidații. Nu cheamă sender-ul.
- Expedierea automată nu este programată. Sender-ul are verificări suplimentare și un feature flag separat; nu trebuie conectat la Cron fără testarea controlată și aprobarea administratorului.
- La expedierea Auto Tracker, payload-ul conține un ID tehnic de încercare; `valmex-auto-tracker-click` actualizează `clicked_at` în istoricul acelei notificări, fără să expună datele vizitatorului.
- Campaniile din interfață se salvează ca draft. Câmpul de dată nu programează expedierea.

## 3. Notificări interne CRM

- Sistem: Firebase Cloud Messaging (FCM), separat de Web Push-ul public.
- Înregistrarea dispozitivului: `Crm/fcm-register.js`.
- Service Worker dedicat: `/Crm/fcm-sw.js`, scope `/Crm/`.
- Tokenurile sunt în `crm_fcm_devices`, asociate utilizatorului CRM.
- Expeditori: `valmex-chat-api`, `valmex-lead-intake`, `valmex-fcm-events`, `valmex-reminder-push`.
- Se folosesc numai profiluri active și dispozitive FCM active.
- `crm_push_permissions` controlează categoriile permise pentru angajați, inclusiv categoria `phone` pentru apeluri.
- `crm_notification_preferences` controlează separat preferințele fiecărui utilizator: categoria (inclusiv `phone`) și comutatorul general `push_enabled`.
- Pentru formular, preferința este mapată la categoria Lead. Revenirile folosesc categoria `followup`.
- Telefonia folosește categoria `phone`; evenimentul este salvat în feed-ul CRM și trimis prin FCM doar către angajații/adminii selectați de logica apelului, care au dreptul push corespunzător și dispozitive active. Preferința individuală `phone=false` sau `push_enabled=false` oprește push-ul.
- Lipsa unei înregistrări de preferințe păstrează comportamentul implicit activ; o setare explicită dezactivată oprește expedierea pentru utilizatorul respectiv.

## 4. Securitate și reguli

- Cheile VAPID private și cheia contului Firebase rămân numai în secretele Supabase.
- FCM nu folosește tokenurile Web Push ale vizitatorilor; Web Push public nu folosește tokenurile FCM ale angajaților.
- Funcția SQL care revendică reamintirile CRM este rezervată rolului `service_role`.
- RPC-ul de statistici Auto Tracker cere sesiune autentificată de administrator.
- Testarea push trebuie făcută întâi pe un singur dispozitiv. Expedierea generală către abonații website-ului este o acțiune separată și confirmată explicit.

## 5. Verificări rămase

- Confirmarea vizuală pe Android a iconului, imaginii 1200×600 și paginii deschise după apăsarea notificării.
- Confirmarea pe dispozitivele angajaților că FCM ajunge în fundal și deschide destinația corectă.
- Verificarea periodică a abonamentelor expirate și a linkurilor din fiecare mesaj de segment.
