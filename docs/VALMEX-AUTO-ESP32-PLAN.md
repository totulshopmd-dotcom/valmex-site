# VALMEX AUTO — plan hardware ESP32, OBD-II, GPS și 4G

Status: specificație preliminară pentru prototip. Nu există încă hardware instalat și nu se colectează date reale din automobile.

## 1. Obiectivul prototipului

Un dispozitiv instalat la portul OBD-II citește pasiv parametrii pe care automobilul îi expune, obține poziția din GPS și transmite datele prin 4G către backend-ul VALMEX. Datele sunt păstrate local dacă rețeaua lipsește și sunt retransmise ulterior.

Prima versiune este destinată autoturismelor și dubelor de 12 V. Pentru camioane de 24 V/J1939 se face o variantă/test separat.

## 2. Arhitectura propusă

- MCU: ESP32 (placă de dezvoltare pentru prototip; ulterior PCB dedicat).
- OBD-II: interfață auto protejată pentru citire CAN/ISO-TP; suportul K-Line se verifică separat pentru vehicule mai vechi.
- GNSS: receptor multi-constelație cu antenă amplasată astfel încât să aibă vizibilitate bună către cer.
- Cellular: modem LTE 4G Cat-1 cu SIM și antenă LTE; nu se proiectează sistemul în jurul 2G.
- Stocare: microSD sau flash cu coadă persistentă, identificator de pachet și număr secvențial.
- Alimentare: intrare din OBD, convertor automotive și protecție la polaritate inversă, supratensiuni/tranzienți și descărcarea bateriei.
- Carcasă: fixare fermă, cablu prelungitor OBD dacă poziția mufei afectează recepția GNSS sau accesul șoferului.

### Platformă pentru primul test

Freematics ONE+ Model B este o platformă ESP32 cu OBD-II, GNSS, LTE, senzor de mișcare și microSD într-un singur dispozitiv. Este potrivită pentru validarea rapidă a fluxului OBD/GPS înainte de a proiecta propria placă. Înainte de comandă trebuie confirmate varianta LTE exactă, benzile radio și compatibilitatea operatorului/SIM folosit în Moldova.

### Variantă de dezvoltare proprie

- ESP32-S3.
- Modem LTE SIM7600E-H sau un modem Cat-1 echivalent, ales după confirmarea benzilor și a operatorului.
- Interfață CAN automotive (transceiver CAN adecvat și protecție ESD); logica CAN se conectează la controllerul TWAI doar după verificarea pinout-ului și a nivelurilor.
- Receptor/antenă GNSS; poate fi integrat în modem dacă varianta exactă suportă GNSS, dar antena GNSS rămâne obligatorie.
- microSD opțională pentru log local.
- Convertor DC/DC automotive dimensionat pentru vârfurile de curent ale modemului LTE.

SIM7600E-H listează LTE-FDD B1/B3/B5/B7/B8/B20 și LTE-TDD B38/B40/B41. Acoperirea în rețea și benzile efectiv folosite depind de operator și zonă; verificarea cu SIM-ul real este obligatorie. Nu se comandă componente în cantitate până la testul de rețea.

## 3. Parametri OBD-II de încercat

Se verifică fiecare PID/parametru pe fiecare automobil; disponibilitatea nu este garantată de simpla existență a portului OBD.

| Parametru | Sursă/identificator uzual | Observații |
|---|---|---|
| Viteză vehicul | Mode 01 PID 0D | km/h; se compară și cu GPS |
| Turații motor | Mode 01 PID 0C | RPM; util pentru detectarea motorului pornit |
| Temperatură lichid răcire | Mode 01 PID 05 | dacă este expusă |
| Nivel rezervor | Mode 01 PID 2F | procent; opțional și uneori absent/filtrat de ECU |
| VIN | Mode 09 PID 02 | depinde de ECU |
| DTC | Mode 03 | citire de erori; fără ștergere |
| Kilometraj | OEM PID/serviciu suportat de model | nu se presupune că odometrul este disponibil universal prin OBD-II standard |
| Tensiune modul | Mode 01 PID 42 | dacă este suportat |

Regulă: citire pasivă. Firmware-ul nu transmite comenzi de actuator, nu șterge erori, nu codifică module și nu schimbă parametri ai automobilului.

## 4. Logica de alimentare și controlul combustibilului

Angajatul autentificat în CRM înregistrează alimentarea:
- automobilul selectat din lista autorizată;
- litri declarați;
- sumă și monedă;
- benzinărie/locație (GPS ca verificare);
- fotografia bonului fiscal;
- data și ora, completate automat și păstrate în jurnal.

Dispozitivul colectează nivelul rezervorului înainte și după eveniment. Pentru rezervorul configurat cu capacitatea nominală C:

litri estimați = (procent după - procent înainte) × C / 100

Exemplu pur ilustrativ pentru C = 60 L: de la 20% la 70% rezultă 30 L estimați.

### Cerințe pentru o citire validă

1. Se colectează mai multe mostre înainte de alimentare, cu automobilul staționat.
2. Se detectează creșterea nivelului și se salvează timestamp-ul/GPS.
3. Se așteaptă stabilizarea nivelului după alimentare; nu se folosește o singură citire imediată.
4. Se calculează diferența procentuală și litrii estimați.
5. Se compară cu litrii introduși de angajat și cu bonul atașat.
6. Se marchează: „Concordant”, „Necesită verificare” sau „Date insuficiente”.

Nu se tratează o discrepanță ca dovadă automată de fraudă. Nivelul OBD poate fi filtrat, rotunjit, neliniar sau întârziat. Capacitatea nominală nu înlocuiește calibrarea rezervorului. Pragul de toleranță se stabilește numai după teste repetate pe automobilul respectiv.

## 5. Pachetul de telemetrie

Câmpuri minime recomandate:
- device_id, vehicle_id, boot_id, sequence;
- captured_at_utc;
- gps_lat, gps_lon, gps_speed_kmh, gps_accuracy_m, gps_fix;
- obd_speed_kmh, engine_rpm, coolant_temp_c;
- fuel_level_pct, fuel_level_source, fuel_level_valid;
- odometer_km numai când sursa și unitatea sunt cunoscute;
- vehicle_voltage_v, dtc_count;
- signal_quality, firmware_version.

Pachetele au identificator secvențial pentru detectarea duplicatelor. Timpul se păstrează UTC și se afișează local în CRM.

## 6. Frecvența transmisiilor

Valori inițiale de test, configurabile:
- în deplasare: poziție/telemetrie la 5–10 secunde;
- staționat: heartbeat la 60 secunde;
- evenimente: pornire/oprire, alimentare detectată, pierdere alimentare sau conexiune;
- fără rețea: buffer local și retransmitere după reconectare.

Consumul de date și bateria auto se măsoară în test; intervalele finale nu se fixează înainte de măsurători.

## 7. Securitate și backend

- Fiecare dispozitiv primește un identificator și credential propriu, revocabil.
- Nu se introduce cheia Supabase service-role sau cheia administrativă în firmware.
- Dispozitivul trimite doar HTTPS/TLS către un endpoint dedicat.
- Endpoint-ul validează dispozitivul, schema, timestamp-ul și numărul secvențial.
- Accesul utilizatorilor la curse, alimentări și fotografii se aplică prin autentificarea CRM și RLS.
- Jurnalul de alimentări și modificările administrative păstrează autorul și timestamp-ul.
- Datele GPS ale șoferilor se accesează doar de rolurile autorizate și conform politicii interne de informare.

## 8. Plan de testare pe primul automobil

1. Identificare marcă, model, an, motorizare și capacitate rezervor.
2. Citire VIN și protocol OBD, fără modificarea ECU.
3. Inventariere PIDs disponibile și stabilitatea valorilor.
4. Comparație viteză OBD cu GPS.
5. Verificare nivel combustibil la staționare, după pornire și în deplasare.
6. Test de alimentare cu nivel anterior și ulterior stabilizat; comparație cu cantitatea măsurată la pompă/bon.
7. Repetarea testului la mai multe niveluri ale rezervorului pentru a observa neliniaritatea.
8. Test GPS urban/rural și în parcări.
9. Test de pierdere 4G, buffer și retransmitere.
10. Test de consum electric peste noapte și protecția bateriei.

Rezultatul pentru fiecare mașină: fișă de compatibilitate cu PIDs disponibile, acuratețea estimării combustibilului, decalajul senzorului, comportamentul GPS și consumul dispozitivului.

## 9. Etape de implementare

- P0 — confirmarea vehiculului pilot și a operatorului SIM.
- P1 — test hardware pe banc și citire OBD pasivă.
- P2 — instalare de probă și calibrare combustibil/GPS.
- P3 — firmware stabil cu buffer, TLS și telemetrie.
- P4 — endpoint backend, tabele și autentificare dispozitiv.
- P5 — conectarea paginii Auto la date reale, fluxul de bonuri și alertele administratorului.
- P6 — extindere la restul parcului auto, după validarea fiecărui tip de automobil.

## 10. Referințe tehnice

- Freematics ONE+ Model B: https://freematics.com/pages/products/freematics-one-plus-model-b/
- Freematics ONE+ Traccar Edition: https://freematics.com/store/index.php?product_id=98&route=product%2Fproduct
- SIMCom SIM7600 series: https://www.simcom.com/product/SIM7600.html
- SIM7600 series hardware specifications (PDF): https://www.tme.eu/Document/39e1a5e72c91d3eba4c879db845565b1/SIM7600-H%20Series_SPEC_202111.pdf
- Espressif ESP-IDF TWAI driver: https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/twai.html

Documentul este un plan de proiectare și testare, nu o declarație că parametrii sunt disponibili pe toate vehiculele.


## 11. Automobil pilot identificat — Renault Kangoo Maxi

Date furnizate din anunțul fotografiat de utilizator:
- Marcă/model: Renault Kangoo Maxi.
- An: 2019.
- Motor: diesel 1.5 L, 110 CP (aprox. 81 kW).
- Cutie: automată.
- Tracțiune: față.
- Caroserie: camionetă, 2 locuri, 5 uși.
- Kilometraj afișat în anunț: 185.000 km.
- Culoare: alb.

### Capacitatea rezervorului

Documentația tehnică Renault Kangoo Maxi pentru configurațiile dCi 110 / dCi 110 Auto EDC indică rezervor de 60 L. Fișa tehnică pentru Kangoo Express Maxi 1.5 dCi 110 EDC confirmă, de asemenea, 60 L. Se folosește provizoriu C = 60 L în calculele demonstrative, dar capacitatea și configurația exactă trebuie confirmate după VIN înainte de calibrare.

Exemplu: o creștere stabilizată de la 25% la 75% ar corespunde estimativ la 30 L (50% × 60 L). Aceasta este o estimare din indicatorul de nivel, nu măsurare directă a volumului.

### Ce trebuie confirmat înainte de configurarea firmware-ului

- VIN-ul și codul exact al motorului/ECU.
- Varianta exactă a transmisiei automate (broșura indică EDC pentru dCi 110 Auto).
- Protocolul OBD și PIDs efectiv disponibile pe vehicul.
- Dacă nivelul combustibilului este expus prin OBD și cât de des se actualizează.
- Dacă ECU oferă kilometraj real printr-un PID/serviciu OEM accesibil; nu presupunem disponibilitatea.
- Comportamentul nivelului de motorină după alimentare, la pornire și în mers.

### Procedura primului test

1. Conectare OBD în mod exclusiv de citire.
2. Citire VIN, identificare ECU și inventariere PIDs.
3. Comparare viteză OBD cu GPS și verificare RPM.
4. Înregistrare nivel combustibil pe loc, cu motorul oprit/pornit și după stabilizare.
5. Efectuarea mai multor alimentări documentate și compararea nivelului înainte/după cu litrii de pe bon.
6. Calibrarea toleranței specifice automobilului înainte de emiterea alertelor administrative.

Sursa tehnică pentru rezervor și configurație:
- Broșură Renault Kangoo 2019: https://autocatalogarchive.com/wp-content/uploads/2019/04/Renault-Kangoo-2019-UK.pdf
- Fișă tehnică Kangoo Express Maxi 1.5 dCi 110 EDC: https://www.largus.fr/fiche-technique/Renault/Kangoo%2BExpress/II%2BF61/2019/Fourgonnette%2B3%2BPortes/Maxi%2B15%2BdCi%2B110ch%2BGrand%2BVolume%2BExtra%2BR-Link%2BEDC%2BEuro6-1698105.html

Identificarea din anunț nu înlocuiește confirmarea VIN și diagnoza automobilului real.
