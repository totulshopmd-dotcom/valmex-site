# VALMEX CRM — Mesaje multicanal

## Scop
Pagina `Crm/messages.html` este interfața centrală pentru conversațiile WhatsApp Business, Facebook Messenger și Viber. Modulul este separat de `Crm/chat.html`, care gestionează în continuare conversațiile widgetului de chat de pe website.

## Starea implementării
- Interfața Mesaje și navigarea CRM: pregătite.
- Legarea la conversațiile externe: neimplementată.
- Webhook-urile Meta și Viber: nu sunt publicate.
- Trimiterea mesajelor prin API: neimplementată.
- Persistența conversațiilor externe și atribuirea operatorilor: necesită migrare Supabase și Edge Functions.
- Pagina nu afișează date de test prezentate drept conversații reale.

## Securitatea secretelor
Tokenurile și secretele NU se introduc în HTML/JavaScript, nu se salvează în `localStorage` / `sessionStorage` și nu se comit în GitHub. Se păstrează exclusiv ca Supabase Edge Function Secrets. Frontend-ul va apela doar funcții backend autentificate și nu va primi niciodată valorile secrete.

## Variabile pentru integrare

### Meta — comune pentru Messenger și WhatsApp, dacă se folosește aceeași aplicație
- `META_APP_ID` — identificatorul aplicației Meta.
- `META_APP_SECRET` — secretul aplicației; utilizat și pentru verificarea semnăturii webhook.
- `META_WEBHOOK_VERIFY_TOKEN` — șir ales de administrator pentru verificarea inițială a webhook-ului.

### Facebook Messenger
- `META_PAGE_ID` — identificatorul paginii Facebook.
- `META_PAGE_ACCESS_TOKEN` — tokenul paginii cu permisiunile necesare pentru mesagerie.

### WhatsApp Cloud API
- `WHATSAPP_BUSINESS_ACCOUNT_ID` — ID-ul contului WhatsApp Business (WABA).
- `WHATSAPP_PHONE_NUMBER_ID` — ID-ul numărului înregistrat în Cloud API.
- `WHATSAPP_ACCESS_TOKEN` — token server-side al utilizatorului de sistem, cu permisiunile `whatsapp_business_messaging` și `whatsapp_business_management`.

### Viber
- `VIBER_AUTH_TOKEN` — tokenul de autentificare al botului Viber.
- Webhook-ul Viber necesită adresă publică HTTPS cu certificat valid.

## Arhitectura backend planificată
1. Migrare Supabase pentru canale, contacte externe, conversații, mesaje, atașamente, atribuiri și starea de citire.
2. Constrângere de idempotency pentru ID-urile externe ale mesajelor; webhook-urile pot fi retrimise de furnizori.
3. Edge Function `valmex-messages-webhook` pentru recepționarea evenimentelor Meta și Viber, verificarea semnăturilor/tokenurilor și normalizarea mesajelor.
4. Edge Function `valmex-messages-api` pentru inbox, istoricul conversației, trimitere, atribuire, status, notițe interne și confirmarea citirii.
5. RLS și verificări de rol pentru accesul angajaților. Tokenurile sunt citite doar din Edge Function Secrets.
6. Testare separată pentru mesaje text, media, livrare, citire, duplicate, expirarea tokenurilor și erorile furnizorilor.

## Cerințe specifice furnizorilor
- Messenger: Page Access Token, permisiunile Meta de mesagerie și abonarea paginii la webhook-urile relevante.
- WhatsApp: cont WhatsApp Business, număr înregistrat, WABA ID, Phone Number ID, token valid și abonarea aplicației la evenimentele WABA.
- Viber: bot activ, autentificare prin `X-Viber-Auth-Token` și webhook HTTPS; utilizatorul trebuie să fie abonat la bot.

## Resurse oficiale
- Meta Messenger: https://developers.facebook.com/docs/messenger-platform/
- WhatsApp Cloud API: https://developers.facebook.com/docs/whatsapp/cloud-api/
- Viber Bot API: https://developers.viber.com/docs/


## Implementare efectuată — 30.12.2026
- Webhook-ul `valmex-meta-webhook` este activ, versiunea 7. Verificarea GET a callback-ului Meta a fost confirmată anterior cu HTTP 200.
- Webhook-ul verifică semnătura `X-Hub-Signature-256` cu `META_APP_SECRET`; respinge POST-urile fără semnătură validă.
- Pentru evenimente `whatsapp_business_account`, procesează câmpul `messages`, salvează conversațiile și mesajele WhatsApp text/media în tabelele `social_conversations` și `social_messages`, și actualizează stările mesajelor cunoscute.
- Pentru evenimente Meta cu obiectul `page`, procesează mesajele Messenger din `entry[].messaging[]`, inclusiv text, atașamente, ecouri de mesaje trimise și confirmări de livrare/citire. Identificatorii PSID sunt păstrați ca ID-uri externe ale contactelor.
- Tabelul brut `meta_webhook_events` păstrează evenimentul original cu deduplicare SHA-256; evenimentele procesate sunt marcate cu `processed_at`.
- Triggerul bazei de date actualizează ultima activitate, previzualizarea și numărul necitit. EXECUTE pentru trigger a fost revocat de la `public`, `anon` și `authenticated`.
- RLS: vizualizarea inbox-ului este permisă doar utilizatorilor autentificați cu `chat.access`; actualizarea conversației este limitată de aceeași permisiune. Scrierea mesajelor externe se face server-side.
- `Crm/messages.html` citește conversațiile și mesajele din Supabase, oferă filtre, afișează istoricul conversației și ascultă schimbările Realtime.
- Migrațiile create: `create_meta_webhook_event_inbox`, `create_valmex_social_inbox_tables`, `social_inbox_message_activity_trigger`, `lock_social_message_trigger_function`.

## Ce nu este încă confirmat / implementat
- Nu există încă evenimente POST Meta în loguri și tabelele sunt goale (0 evenimente, 0 conversații, 0 mesaje la verificarea din 30.12.2026).
- `META_APP_SECRET` trebuie să fie prezent în Supabase Secrets pentru validarea POST; webhook-ul returnează 503 dacă lipsește.
- Trebuie confirmată abonarea aplicației/numărului WhatsApp la evenimentul `messages`.
- Trimiterea mesajelor din CRM nu este implementată încă. Necesită `WHATSAPP_ACCESS_TOKEN` și `WHATSAPP_PHONE_NUMBER_ID`.
- Messenger: parserul și salvarea mesajelor sunt implementate în webhook. Nu este încă confirmată abonarea paginii VALMEX la evenimentul `messages`, iar `META_PAGE_ACCESS_TOKEN` și `META_PAGE_ID` trebuie configurate înainte de testul real. Instagram nu este încă procesat.
- Testarea WhatsApp se face după setarea `META_APP_SECRET` și abonarea WABA la `messages`. Testarea Messenger se face după abonarea paginii VALMEX la `messages`, cu un mesaj real trimis către pagina Facebook.
