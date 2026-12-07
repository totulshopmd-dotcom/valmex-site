package md.valmex.scanner;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.hardware.usb.*;
import android.os.Bundle;
import android.os.Build;
import android.view.View;
import android.widget.*;
import java.util.*;

public class MainActivity extends Activity {
    private static final String ACTION_USB_PERMISSION = "md.valmex.scanner.USB_PERMISSION";
    private static final int HP_VENDOR = 0x03f0;
    private UsbManager usb;
    private TextView status, details;
    private UsbDevice currentDevice;
    private final ArrayList<byte[]> scannedPages = new ArrayList<>();
    private TextView pageCounter;
    private Button finishPdfButton;
    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (ACTION_USB_PERMISSION.equals(action)) {
                UsbDevice device = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
                if (intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false) && device != null) inspect(device);
                else status.setText("Permisiunea USB nu a fost acordată. Reconectează imprimanta și acceptă solicitarea Android.");
            } else if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action) || UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                refreshDevices();
            }
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        usb = (UsbManager)getSystemService(USB_SERVICE);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(24,28,24,24);
        root.setBackgroundColor(0xfff4f5f7);
        TextView title = new TextView(this);
        title.setText("VALMEX · DIAGNOSTIC USB");
        title.setTextSize(20);
        title.setTextColor(0xff171717);
        title.setTypeface(null,1);
        status = new TextView(this);
        status.setText("Conectează HP Smart Tank 520 prin adaptor USB OTG.");
        status.setTextSize(15);
        status.setTextColor(0xff333333);
        status.setPadding(0,20,0,16);
        Button refresh = new Button(this);
        refresh.setText("Verifică din nou conexiunea");
        refresh.setOnClickListener(v -> refreshDevices());
        Button probe = new Button(this);
        probe.setText("Testează accesul interfețelor HP");
        probe.setOnClickListener(v -> probeInterfaces());
        Button capabilities = new Button(this);
        capabilities.setText("Citește capabilitățile scannerului HP");
        capabilities.setOnClickListener(v -> readCapabilities());
        details = new TextView(this);
        details.setTextSize(13);
        details.setTextColor(0xff333333);
        details.setPadding(0,18,0,0);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(details);
        root.addView(title);
        root.addView(status);
        root.addView(refresh);
        root.addView(probe);
        root.addView(capabilities);
        Button scanTest = new Button(this);
        scanTest.setText("Scanează pagina A4 · 150 DPI");
        scanTest.setOnClickListener(v -> scanPage());
        root.addView(scanTest);
        pageCounter = new TextView(this);
        pageCounter.setText("Pagini scanate: 0");
        pageCounter.setTextSize(14);
        pageCounter.setTextColor(0xff333333);
        pageCounter.setPadding(0,12,0,4);
        root.addView(pageCounter);
        finishPdfButton = new Button(this);
        finishPdfButton.setText("Finalizează PDF și partajează");
        finishPdfButton.setEnabled(false);
        finishPdfButton.setOnClickListener(v -> createPdfAndShare());
        root.addView(finishPdfButton);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_USB_PERMISSION);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(receiver, filter, RECEIVER_NOT_EXPORTED);
        else registerReceiver(receiver, filter);
        refreshDevices();
    }

    private void refreshDevices() {
        HashMap<String,UsbDevice> devices = usb.getDeviceList();
        if (devices.isEmpty()) {
            status.setText("Nu este detectat niciun dispozitiv USB. Verifică adaptorul OTG, alimentarea imprimantei și cablul USB.");
            details.setText("");
            return;
        }
        StringBuilder all = new StringBuilder();
        UsbDevice hp = null;
        for (UsbDevice d : devices.values()) {
            all.append(describe(d)).append("\n\n");
            // Detectăm producătorul HP, fără să presupunem Product ID-ul modelului.
            if (d.getVendorId() == HP_VENDOR && hp == null) hp = d;
        }
        details.setText(all.toString());
        if (hp == null) {
            status.setText("USB detectat, dar nu apare un dispozitiv cu Vendor ID HP (03F0). Verifică lista de mai jos.");
            return;
        }
        currentDevice = hp;
        status.setText("Dispozitiv HP detectat. Se solicită accesul USB pentru citirea interfețelor…");
        if (usb.hasPermission(hp)) inspect(hp);
        else {
            PendingIntent pi = PendingIntent.getBroadcast(this, 0,
                new Intent(ACTION_USB_PERMISSION).setPackage(getPackageName()),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
            usb.requestPermission(hp, pi);
        }
    }

    private void inspect(UsbDevice d) {
        currentDevice = d;
        StringBuilder b = new StringBuilder(describe(d));
        b.append("\nPermisiune USB: ACORDATĂ");
        b.append("\nNumăr configurații: ").append(d.getConfigurationCount());
        b.append("\nInterfețe: ").append(d.getInterfaceCount()).append("\n");
        for (int i=0;i<d.getInterfaceCount();i++) {
            UsbInterface in = d.getInterface(i);
            b.append("\nInterfața ").append(i)
             .append(": class=").append(in.getInterfaceClass())
             .append(", subclass=").append(in.getInterfaceSubclass())
             .append(", protocol=").append(in.getInterfaceProtocol())
             .append(", endpoints=").append(in.getEndpointCount());
            for(int j=0;j<in.getEndpointCount();j++) {
                UsbEndpoint ep=in.getEndpoint(j);
                b.append("\n  Endpoint ").append(j)
                 .append(": ").append(ep.getDirection()==UsbConstants.USB_DIR_IN?"IN":"OUT")
                 .append(", type=").append(ep.getType())
                 .append(", address=0x").append(Integer.toHexString(ep.getAddress()).toUpperCase(Locale.ROOT))
                 .append(", maxPacket=").append(ep.getMaxPacketSize());
            }
            b.append("\n");
        }
        details.setText(b.toString());
        status.setText("Dispozitiv HP identificat și acces USB autorizat. Diagnostic finalizat; protocolul de scanare urmează să fie stabilit pe baza acestor date.");
    }


    // Test nedistructiv: deschide și revendică temporar doar interfețele vendor-specific HP.
    // Nu trimite pachete de scanare și nu atinge interfața standard de imprimare.
    private void probeInterfaces() {
        UsbDevice d = currentDevice;
        if (d == null || !usb.hasPermission(d)) {
            status.setText("Scannerul nu are permisiune USB. Reconectează dispozitivul și acceptă accesul.");
            return;
        }
        UsbDeviceConnection connection = usb.openDevice(d);
        if (connection == null) {
            status.setText("Android nu a putut deschide conexiunea USB.");
            return;
        }
        StringBuilder report = new StringBuilder("TEST ACCES INTERFEȚE USB\n");
        int attempted = 0, claimed = 0;
        try {
            for (int i=0; i<d.getInterfaceCount(); i++) {
                UsbInterface in = d.getInterface(i);
                if (in.getInterfaceClass() != UsbConstants.USB_CLASS_VENDOR_SPEC) continue;
                attempted++;
                boolean ok = connection.claimInterface(in, true);
                report.append("Interfața ").append(i).append(": ")
                      .append(ok ? "ACCES PERMIS" : "ACCES REFUZAT").append("\n");
                if (ok) {
                    claimed++;
                    connection.releaseInterface(in);
                }
            }
        } catch (Exception e) {
            report.append("Eroare USB: ").append(e.getMessage()).append("\n");
        } finally {
            connection.close();
        }
        report.append("\nInterfețe HP testate: ").append(attempted)
              .append("\nInterfețe revendicate cu succes: ").append(claimed)
              .append("\n\nTestul confirmă doar accesul USB; nu efectuează încă scanarea.");
        details.setText(report.toString());
        status.setText(claimed > 0
            ? "Accesul Android la interfețele proprietare HP a fost confirmat."
            : "Android nu a putut revendica interfețele proprietare HP.");
    }


    // Cerere LEDM numai pentru citirea capabilităților; nu pornește motorul scanerului.
    private void readCapabilities() {
        final UsbDevice d = currentDevice;
        if (d == null || !usb.hasPermission(d)) {
            status.setText("Conectează imprimanta HP și acordă permisiunea USB.");
            return;
        }
        status.setText("Se citesc capabilitățile scannerului HP prin USB…");
        new Thread(() -> {
            try {
                String xml = new HpLedmClient(usb, d).readScannerCapabilities();
                final String report = "HP LEDM · SCANNER CAPABILITIES\n\n" +
                    "Model: " + d.getProductName() + "\n" +
                    "Interfață LEDM: FF/CC/00\n\n" +
                    xml.substring(0, Math.min(xml.length(), 12000));
                runOnUiThread(() -> {
                    details.setText(report);
                    status.setText("Scannerul HP a răspuns la cererea LEDM. Capabilitățile au fost citite.");
                });
            } catch (Exception e) {
                final String message = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                runOnUiThread(() -> status.setText("Citirea LEDM nu a reușit: " + message));
            }
        }, "valmex-hp-ledm").start();
    }


    private void scanPage() {
        final UsbDevice d = currentDevice;
        if (d == null || !usb.hasPermission(d)) {
            status.setText("Conectează imprimanta HP și acordă permisiunea USB.");
            return;
        }
        status.setText("Scanare în curs. Așază pagina pe sticla HP…");
        new Thread(() -> {
            try {
                byte[] jpeg = new HpLedmClient(usb, d).scanA4Jpeg(150, false);
                if (jpeg.length < 1000) throw new IllegalStateException("Imaginea primită este prea mică.");
                runOnUiThread(() -> {
                    scannedPages.add(jpeg);
                    pageCounter.setText("Pagini scanate: " + scannedPages.size());
                    finishPdfButton.setEnabled(true);
                    status.setText("Pagina " + scannedPages.size() + " a fost scanată. Așază următoarea pagină sau finalizează PDF-ul.");
                    details.setText("Ultima pagină: JPEG · 150 DPI · " + jpeg.length + " bytes");
                });
            } catch (Exception e) {
                String message = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                runOnUiThread(() -> status.setText("Scanarea nu a reușit: " + message));
            }
        }, "valmex-hp-scan").start();
    }

    private void createPdfAndShare() {
        if (scannedPages.isEmpty()) {
            status.setText("Nu există pagini scanate.");
            return;
        }
        status.setText("Se generează PDF-ul…");
        new Thread(() -> {
            try {
                Intent share = ValmexPdfComposer.createAndShare(this, scannedPages);
                int count = scannedPages.size();
                runOnUiThread(() -> {
                    status.setText("PDF creat: " + count + " pagini.");
                    startActivity(Intent.createChooser(share, "Trimite PDF-ul VALMEX"));
                });
            } catch (Exception e) {
                String message = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                runOnUiThread(() -> status.setText("Generarea PDF a eșuat: " + message));
            }
        }, "valmex-pdf").start();
    }

    private String describe(UsbDevice d) {
        String manufacturer = d.getManufacturerName();
        String product = d.getProductName();
        return "Dispozitiv: " + d.getDeviceName()
            + "\nVendor ID: " + String.format(Locale.ROOT,"%04X",d.getVendorId())
            + " · Product ID: " + String.format(Locale.ROOT,"%04X",d.getProductId())
            + "\nUSB: " + d.getDeviceClass() + "/" + d.getDeviceSubclass() + "/" + d.getDeviceProtocol()
            + "\nManufacturer: " + (manufacturer == null ? "(indisponibil)" : manufacturer)
            + "\nProduct: " + (product == null ? "(indisponibil)" : product);
    }

    @Override protected void onDestroy() {
        try { unregisterReceiver(receiver); } catch(Exception ignored) {}
        super.onDestroy();
    }
}