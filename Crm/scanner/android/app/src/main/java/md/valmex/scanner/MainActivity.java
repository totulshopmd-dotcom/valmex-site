package md.valmex.scanner;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.hardware.usb.*;
import android.os.Bundle;
import android.view.View;
import android.widget.*;
import java.util.*;

public class MainActivity extends Activity {
    private static final String ACTION_USB_PERMISSION = "md.valmex.scanner.USB_PERMISSION";
    private static final int HP_VENDOR = 0x03f0;
    private UsbManager usb;
    private TextView status, details;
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
        details = new TextView(this);
        details.setTextSize(13);
        details.setTextColor(0xff333333);
        details.setPadding(0,18,0,0);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(details);
        root.addView(title);
        root.addView(status);
        root.addView(refresh);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_USB_PERMISSION);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        registerReceiver(receiver, filter, RECEIVER_NOT_EXPORTED);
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