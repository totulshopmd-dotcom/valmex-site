package md.valmex.scanner;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.hardware.usb.*;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import java.util.HashMap;

public class CrmWebViewActivity extends Activity {
    private static final String ACTION_USB_PERMISSION = "md.valmex.scanner.CRM_USB_PERMISSION";
    private static final String CRM_URL = "https://valmex.md/Crm/documente.html";
    private UsbManager usb;
    private UsbDevice printer;
    private WebView web;
    private int pendingDpi = 300;
    private boolean waitingForPermission = false;

    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (ACTION_USB_PERMISSION.equals(action)) {
                UsbDevice device = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
                boolean granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false);
                if (granted && device != null) {
                    printer = device;
                    runScan(pendingDpi);
                } else {
                    notifyStatus("Accesul USB la imprimanta HP nu a fost acordat.");
                }
            } else if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action)) {
                findPrinter();
                notifyStatus(printer == null ? "Imprimanta HP nu a fost identificată." : "HP Smart Tank 520 conectată prin USB.");
            } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                printer = null;
                notifyStatus("Imprimanta USB a fost deconectată.");
            }
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        usb = (UsbManager) getSystemService(USB_SERVICE);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setDatabaseEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String host = request.getUrl().getHost();
                if ("valmex.md".equalsIgnoreCase(host) || "www.valmex.md".equalsIgnoreCase(host)) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
                return true;
            }
        });
        web.addJavascriptInterface(new ScannerBridge(), "VALMEXScanner");
        setContentView(web);

        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_USB_PERMISSION);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(receiver, filter, RECEIVER_NOT_EXPORTED);
        else registerReceiver(receiver, filter);

        findPrinter();
        if (state == null) web.loadUrl(CRM_URL);
        else web.restoreState(state);
    }

    private void findPrinter() {
        printer = null;
        HashMap<String, UsbDevice> devices = usb.getDeviceList();
        for (UsbDevice device : devices.values()) {
            if (device.getVendorId() == 0x03F0) {
                printer = device;
                break;
            }
        }
    }

    private final class ScannerBridge {
        @JavascriptInterface public boolean isAvailable() {
            findPrinter();
            return printer != null;
        }

        @JavascriptInterface public void scanPage(int dpi) {
            runOnUiThread(() -> beginScan(dpi));
        }
    }

    private void beginScan(int dpi) {
        if (dpi != 150 && dpi != 300 && dpi != 600 && dpi != 1200) dpi = 300;
        pendingDpi = dpi;
        findPrinter();
        if (printer == null) {
            notifyStatus("HP Smart Tank 520 nu este conectată. Verifică USB OTG și cablul.");
            return;
        }
        if (usb.hasPermission(printer)) {
            runScan(pendingDpi);
            return;
        }
        if (waitingForPermission) return;
        waitingForPermission = true;
        PendingIntent permissionIntent = PendingIntent.getBroadcast(
                this, 1, new Intent(ACTION_USB_PERMISSION).setPackage(getPackageName()),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
        usb.requestPermission(printer, permissionIntent);
    }

    private void runScan(final int dpi) {
        waitingForPermission = false;
        final UsbDevice device = printer;
        if (device == null || !usb.hasPermission(device)) {
            notifyStatus("Permisiunea USB pentru imprimanta HP lipsește.");
            return;
        }
        notifyStatus("Scanare în curs. Așază pagina pe sticla imprimantei…");
        new Thread(() -> {
            try {
                byte[] jpeg = new HpLedmClient(usb, device).scanA4Jpeg(dpi, false);
                String encoded = Base64.encodeToString(jpeg, Base64.NO_WRAP);
                String js = "window.VALMEXScannerPageCallback&&window.VALMEXScannerPageCallback('" + encoded + "'," + dpi + ")";
                runOnUiThread(() -> web.evaluateJavascript(js, null));
            } catch (Exception e) {
                String message = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                notifyStatus("Scanarea nu a reușit: " + message);
            }
        }, "valmex-crm-usb-scan").start();
    }

    private void notifyStatus(String message) {
        runOnUiThread(() -> {
            String safe = message.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ");
            web.evaluateJavascript("window.VALMEXScannerStatusCallback&&window.VALMEXScannerStatusCallback('" + safe + "')", null);
        });
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle outState) {
        if (web != null) web.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override protected void onDestroy() {
        try { unregisterReceiver(receiver); } catch (Exception ignored) {}
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
