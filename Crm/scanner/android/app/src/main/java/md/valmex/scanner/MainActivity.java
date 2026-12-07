package md.valmex.scanner;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.hardware.usb.*;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import java.util.*;

public class MainActivity extends Activity {
    private static final String ACTION_USB_PERMISSION = "md.valmex.scanner.USB_PERMISSION";
    private static final int HP_VENDOR = 0x03f0;
    private static final int HP_PRODUCT = 0x4554; // Smart Tank 520/525 family ID reported by scanner database
    private UsbManager usb;
    private TextView status, details;
    private Button refresh;
    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (ACTION_USB_PERMISSION.equals(action)) {
                synchronized (this) {
                    UsbDevice device = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
                    if (intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false) && device != null) inspect(device, true);
                    else status.setText("Permisiunea USB nu a fost acordată. Reconectează dispozitivul și acceptă solicitarea Android.");
                }
            } else if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action) || UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                refreshDevices();
            }
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        usb = (UsbManager)getSystemService(USB_SERVICE);
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setPadding(24,28,24,24);
        root.setBackgroundColor(0xfff4f5f7);
        TextView title = new TextView(this); title.setText("VALMEX · DIAGNOSTIC USB"); title.setTextSize(20); title.setTextColor(0xff171717); title.setTypeface(null,1);
        status = new TextView(this); status.setText("Conectează HP Smart Tank 520 prin adaptor USB OTG."); status.setTextSize(15); status.setTextColor(0xff333333); status.setPadding(0,20,0,16);
        refresh = new Button(this); refresh.setText("Verifică din nou conexiunea"); refresh.setOnClickListener(v -> refreshDevices());
        details = new TextView(this); details.setTextSize(13); details.setTextColor(0xff333333); details.setPadding(0,18,0,0);
        ScrollView scroll = new ScrollView(this); scroll.addView(details);
        root.addView(title); root.addView(status); root.addView(refresh); root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);
        IntentFilter filter = new IntentFilter(); filter.addAction(ACTION_USB_PERMISSION); filter.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED); filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        registerReceiver(receiver, filter, RECEIVER_NOT_EXPORTED);
        refreshDevices();
    }

    private void refreshDevices() {
        HashMap<String,UsbDevice> devices = usb.getDeviceList();
        if (devices.isEmpty()) { status.setText("Nu este detectat niciun dispozitiv USB. Verifică adaptorul OTG și cablul imprimantei."); details.setText(""); return; }
        StringBuilder all = new StringBuilder();
        UsbDevice hp = null;
        for (UsbDevice d : devices.values()) {
            all.append(describe(d)).append("\n\n");
            if (d.getVendorId() == HP_VENDOR && d.getProductId() == HP_PRODUCT) hp = d;
        }
        details.setText(all.toString());
        if (hp != null) {
            status.setText("HP Smart Tank 520 identificată. Se verifică permisiunea USB…");
            if (usb.hasPermission(hp)) inspect(hp, true);
            else {
                PendingIntent pi = PendingIntent.getBroadcast(this, 0, new Intent(ACTION_USB_PERMISSION).setPackage(getPackageName()), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
                usb.requestPermission(hp, pi);
            }
        } else status.setText("Dispozitiv USB detectat, dar ID-ul HP Smart Tank 520 așteptat (03F0:4554) nu a fost găsit. Detaliile sunt afișate mai jos.");
    }

    private void inspect(UsbDevice d, boolean permitted) {
        String text = describe(d);
        int interfaces = d.getInterfaceCount();
        StringBuilder b = new StringBuilder(text).append("\nPermisiune USB: ").append(permitted ? "ACORDATĂ" : "NU").append("\nInterfețe: ").append(interfaces).append("\n");
        for (int i=0;i<interfaces;i++) {
            UsbInterface in = d.getInterface(i);
            b.append("\nInterfața ").append(i).append(": class=").append(in.getInterfaceClass()).append(", subclass=").append(in.getInterfaceSubclass()).append(", protocol=").append(in.getInterfaceProtocol()).append(", endpoints=").append(in.getEndpointCount());
            for(int j=0;j<in.getEndpointCount();j++) {
                UsbEndpoint ep=in.getEndpoint(j);
                b.append("\n  Endpoint ").append(j).append(": ").append(ep.getDirection()==UsbConstants.USB_DIR_IN?"IN":"OUT").append(", type=").append(ep.getType()).append(", maxPacket=").append(ep.getMaxPacketSize());
            }
        }
        details.setText(b.toString());
        status.setText("Dispozitiv HP identificat și acces USB autorizat. Acesta este testul de detectare; protocolul de scanare urmează să fie validat.");
    }

    private String describe(UsbDevice d) {
        return "Dispozitiv: " + d.getDeviceName() + "\nVendor ID: " + String.format("%04X",d.getVendorId()) + " · Product ID: " + String.format("%04X",d.getProductId()) + "\nUSB: " + d.getDeviceClass() + "/" + d.getDeviceSubclass() + "/" + d.getDeviceProtocol() + "\nManufacturer: " + d.getManufacturerName() + "\nProduct: " + d.getProductName();
    }

    @Override protected void onDestroy() { try { unregisterReceiver(receiver); } catch(Exception ignored) {} super.onDestroy(); }
}
