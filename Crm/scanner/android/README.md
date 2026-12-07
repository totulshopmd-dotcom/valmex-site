# VALMEX Android USB diagnostic

Aplicația este un instrument de diagnostic pentru conectarea directă a imprimantei/scannerului HP Smart Tank 520 la un telefon Android prin USB OTG.

## Test pe Samsung S24 FE

1. Descarcă APK-ul din artefactul **VALMEX-Scanner-Android-Diagnostic** al ultimei rulări reușite din GitHub Actions.
2. Instalează APK-ul pe telefon. Dacă Android solicită permisiunea pentru instalarea aplicațiilor din surse externe, aprob-o pentru aplicația folosită la descărcare.
3. Pornește imprimanta HP Smart Tank 520.
4. Conectează cablul USB al imprimantei la Samsung S24 FE prin adaptorul USB OTG.
5. Dacă Android cere permisiune USB, apasă **Permite**.
6. În aplicație apasă **Verifică din nou conexiunea** dacă dispozitivul nu apare imediat.
7. Apasă **Testează accesul interfețelor HP**.
8. Trimite o captură de ecran cu rezultatul testului și cu Vendor ID/Product ID.

## Ce verifică această versiune

- detectarea dispozitivelor USB conectate;
- identificarea producătorului HP prin Vendor ID 03F0, fără presupunerea unui Product ID;
- solicitarea permisiunii USB Android;
- citirea claselor interfețelor și a endpoint-urilor disponibile;
- testarea nedistructivă a deschiderii și revendicării temporare a interfețelor proprietare HP, fără trimiterea comenzilor de scanare.

## Limitare importantă

Aceasta este versiunea de diagnostic, nu driverul de scanare. Nu trimite încă comenzi către scanner și nu generează PDF. După ce primim descriptorii reali ai modelului conectat, stabilim protocolul compatibil și apoi legătura dintre aplicația Android și fluxul CRM **Scanare → Previzualizare → Salvare**. Tipărirea prin OTG nu confirmă automat că protocolul de scanare este accesibil.

## Android HP USB transport layer

The Android project now includes `HpUsbTransport.java`, a low-level bulk-transfer
transport built on the USB permission already granted by Android. It can open a
selected interface, claim it, and exchange bulk IN/OUT data with bounded
transfer sizes and timeouts.

The transport intentionally does **not** select an HP interface or send
LEDM/HPLIP commands by itself. The USB diagnostic showed three vendor-specific
interfaces, but interface ownership alone does not identify which one carries
the scanner protocol. The protocol profile must select the correct interface
and command framing before scan commands are enabled.

This is driver infrastructure only; it does not yet produce a scanned image or
PDF. The next implementation stage is the HP LEDM-over-USB protocol/session
layer, followed by image retrieval and PDF generation.

## HP LEDM capability discovery (read-only)

The diagnostic app now includes a **Citește capabilitățile scannerului HP** action.
It selects the HPLIP LEDM scan channel by interface tuple **FF/CC/00**. On the
captured Smart Tank 520 USB descriptors, this tuple corresponds to interface 0
(the bulk OUT/IN pair at endpoints 0x01 and 0x82).

The first request mirrors HPLIP's read-only capability request:
`GET /Scan/ScanCaps HTTP/1.1`. It does not create a scan job, move the scan
head, or request image data. The app displays the HTTP/XML capability response
for inspection. The actual scan job is a later stage and is intentionally not
enabled until this response is confirmed.

After the APK build succeeds, connect the printer and tap **Citește
capabilitățile scannerului HP**. Send the resulting screen if the app returns
XML or an error message.
