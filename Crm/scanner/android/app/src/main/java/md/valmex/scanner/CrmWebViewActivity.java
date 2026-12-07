package md.valmex.scanner;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.hardware.usb.*;
import android.os.Build;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.print.PageRange;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import java.util.HashMap;
import java.io.FileOutputStream;
import java.io.IOException;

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

            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (isCrmUrl(url)) {
                    view.evaluateJavascript("(function(){if(window.__VALMEX_NATIVE_PRINT)return;window.__VALMEX_NATIVE_PRINT=true;window.print=function(){if(window.VALMEXScanner&&typeof window.VALMEXScanner.printCurrentPage==='function')window.VALMEXScanner.printCurrentPage(document.title||'Document VALMEX');};})();", null);
                }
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

        @JavascriptInterface public void printCurrentPage(String title) {
            runOnUiThread(() -> startWebPrint(title));
        }

        @JavascriptInterface public void printPdf(String base64, String filename) {
            if (base64 == null || base64.length() > 28 * 1024 * 1024) {
                notifyStatus("PDF-ul depășește limita de imprimare.");
                return;
            }
            final byte[] pdf;
            try {
                pdf = Base64.decode(base64, Base64.DEFAULT);
                if (pdf.length < 8 || pdf[0] != '%' || pdf[1] != 'P' || pdf[2] != 'D' || pdf[3] != 'F')
                    throw new IllegalArgumentException("Fișier PDF invalid.");
            } catch (Exception e) {
                notifyStatus("PDF-ul nu poate fi pregătit pentru imprimare: " + e.getMessage());
                return;
            }
            final String safeName = safePrintName(filename);
            runOnUiThread(() -> startPdfPrint(safeName, pdf));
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


    private static String safePrintName(String value) {
        if (value == null || value.trim().isEmpty()) return "Document VALMEX";
        return value.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
    }

    private PrintAttributes defaultPrintAttributes() {
        return new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setResolution(new PrintAttributes.Resolution("valmex300", "VALMEX 300 DPI", 300, 300))
                .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                .setMinMargins(new PrintAttributes.Margins(250, 250, 250, 250))
                .build();
    }

    private void startWebPrint(String title) {
        try {
            if (web == null || web.getUrl() == null || !isCrmUrl(web.getUrl())) {
                notifyStatus("Imprimarea este permisă numai pentru paginile VALMEX CRM.");
                return;
            }
            PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
            if (manager == null) throw new IllegalStateException("Serviciul Android de imprimare nu este disponibil.");
            String job = safePrintName(title);
            manager.print(job, web.createPrintDocumentAdapter(job), defaultPrintAttributes());
        } catch (Exception e) {
            notifyStatus("Nu s-a putut deschide imprimarea Android: " + e.getMessage());
        }
    }

    private void startPdfPrint(String title, byte[] pdf) {
        try {
            PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
            if (manager == null) throw new IllegalStateException("Serviciul Android de imprimare nu este disponibil.");
            manager.print(title, new PdfBytesAdapter(title, pdf), defaultPrintAttributes());
        } catch (Exception e) {
            notifyStatus("Nu s-a putut trimite PDF-ul la imprimare: " + e.getMessage());
        }
    }

    private boolean isCrmUrl(String value) {
        try {
            android.net.Uri uri = android.net.Uri.parse(value);
            String host = uri.getHost();
            return "https".equalsIgnoreCase(uri.getScheme()) &&
                    ("valmex.md".equalsIgnoreCase(host) || "www.valmex.md".equalsIgnoreCase(host));
        } catch (Exception ignored) { return false; }
    }

    private static final class PdfBytesAdapter extends PrintDocumentAdapter {
        private final String title;
        private final byte[] bytes;
        PdfBytesAdapter(String title, byte[] bytes) { this.title = title; this.bytes = bytes; }

        @Override public void onLayout(android.print.PrintAttributes oldAttributes,
                android.print.PrintAttributes newAttributes, android.os.CancellationSignal cancellationSignal,
                LayoutResultCallback callback, android.os.Bundle extras) {
            if (cancellationSignal.isCanceled()) {
                callback.onLayoutCancelled();
                return;
            }
            PrintDocumentInfo info = new PrintDocumentInfo.Builder(title + ".pdf")
                    .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                    .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
                    .build();
            callback.onLayoutFinished(info, !newAttributes.equals(oldAttributes));
        }

        @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
                android.os.CancellationSignal cancellationSignal, WriteResultCallback callback) {
            try (FileOutputStream output = new FileOutputStream(destination.getFileDescriptor())) {
                if (cancellationSignal.isCanceled()) {
                    callback.onWriteCancelled();
                    return;
                }
                output.write(bytes);
                output.flush();
                callback.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
            } catch (IOException e) {
                callback.onWriteFailed(e.getMessage());
            } finally {
                try { destination.close(); } catch (IOException ignored) {}
            }
        }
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
