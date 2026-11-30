# VALMEX CRM – restructurare flux Client → Ofertă → Proiect → Reamintire

## Model unificat
- Client: înregistrare principală, reutilizată, fără duplicate.
- Ofertă: calcul LIVE, măsurări, tehnic, tarif, PDF client și referințe de client/proiect.
- Proiect: convertire din ofertă acceptată; păstrează clientul și măsurarea, fără copiere manuală.
- Reamintire: entitate CRM independentă, conectată opțional la client, proiect, ofertă sau formular; poate fi atribuită angajatului.
- Formulare: lead/formular convertibil în client/ofertă; păstrează sursa și detaliile.

## Reamintiri
- Mementourile se creează în fișa Clientului, Oferta, Proiect, Formular sau pentru Angajat.
- Data și ora, responsabilul, mesaj predefinit/editabil, status pending/completed/cancelled.
- Mementourile nu depind de arhiva calculatorului/localStorage.
- Reamintirile viitoare se sincronizează central și se notifică FCM către responsabil; administratorul poate vedea conform drepturilor.

## Calculator LIVE
- Eliminarea arhivei locale și a soneriei/indicatorului de reminder din calculator.
- Păstrarea calculului și PDF-ului client.
- CTA principal: „Adaugă la Oferte”. RPC existent `valmex_live_save_offer` este folosit ca bază pentru salvarea structurată a clientului, proiectului, măsurării și devizului. PDF-ul client se atașează în dosarul clientului.
- După salvare: oferta apare în registrul Oferte, cu legături către client, măsurare, PDF și proiectul asociat.
- Conversia ofertă acceptată → proiect trebuie să actualizeze proiectul existent, nu să creeze duplicat.

## Structură implementată – etapa 1
- Tabel nou `crm_reminders` cu legături polimorfe de context, responsabil, autor, data/ora, mesaj, template și status.
- RLS pentru autor/responsabil/administrator.
- Tabelul vechi `client_reminders` și arhiva LIVE rămân temporar intacte până la migrarea controlată; nu ștergem date istorice.

## Etape următoare
1. UI central de Reamintiri și funcție de creare din Client/Ofertă/Proiect/Formular/Angajat.
2. Modificarea calculatorului LIVE: eliminarea arhivei și soneriei, păstrarea exclusivă a salvării în Oferte.
3. Registrul Oferte: fișă unificată, PDF, client, măsurare, reminder și convertire proiect.
4. Fișele Client și Proiect: acțiuni reamintire contextuală, mesaje predefinite, data și ora.
5. Formulare: convertire lead în client/ofertă și reminder.
6. Angajați: mementouri atribuite și notificări.
7. FCM: notificare la termen, deep links, verificare permisiuni și teste multi-device.
8. Curățare arhive/reminder vechi după verificarea migrației.
