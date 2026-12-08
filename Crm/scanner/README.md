# VALMEX Scanner Bridge — Windows 10/11

Aplicație locală pentru scanarea prin USB cu Windows Image Acquisition (WIA). CRM-ul nu accesează direct USB-ul: browserul comunică numai cu serviciul local de pe 127.0.0.1:17832.

## Cerințe
- Windows 10 sau 11
- Driverul HP Smart Tank 520 instalat și imprimanta conectată prin USB
- .NET Framework 4.8 Developer Pack / Visual Studio Build Tools pentru compilare

## Compilare
Deschide `VALMEX.ScannerBridge.csproj` în Visual Studio și construiește configurația Release (Any CPU). Executabilul rezultat este `bin/Release/VALMEX.ScannerBridge.exe`.

## Prima pornire
1. Rulează `Install-URLACL.bat` cu Run as administrator (o singură dată).
2. Pornește `VALMEX.ScannerBridge.exe`.
3. Lasă fereastra deschisă în timp ce folosești CRM-ul.
4. În CRM → Documente → Scanează document, verifică mesajul de conexiune al scannerului.

## Flux
Scanare → previzualizare pagini → previzualizare PDF → salvare în proiectul selectat.
Pentru documente cu mai multe pagini, apasă din nou „Scanează cu HP Smart Tank 520” pentru fiecare pagină.

## API local
- GET http://127.0.0.1:17832/health
- POST http://127.0.0.1:17832/scan cu JSON `{"dpi":300}`

Serviciul ascultă exclusiv pe loopback și permite cereri numai din origin-urile VALMEX configurate în Program.cs.

## Verificare conexiune
În browserul de pe același calculator, deschide `http://127.0.0.1:17832/health`. Răspunsul trebuie să conțină `ok: true`. Apoi revino în CRM și apasă „Scanează cu HP Smart Tank 520”.
