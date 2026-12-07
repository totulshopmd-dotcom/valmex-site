package md.valmex.scanner;

import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.hardware.usb.UsbInterface;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/** Read-only first-stage HP LEDM client based on HPLIP's USB channel mapping. */
final class HpLedmClient {
    private static final int HP_VENDOR_ID = 0x03F0;
    private static final int MAX_RESPONSE = 1024 * 1024;
    private final UsbManager manager;
    private final UsbDevice device;

    HpLedmClient(UsbManager manager, UsbDevice device) {
        this.manager = manager;
        this.device = device;
    }

    String readScannerCapabilities() throws Exception {
        if (device.getVendorId() != HP_VENDOR_ID)
            throw new IllegalStateException("Dispozitivul conectat nu este identificat ca HP.");

        int scannerInterface = findLedmScanInterface();
        if (scannerInterface < 0)
            throw new IllegalStateException("Interfața USB FF/CC/00 pentru scanare nu a fost găsită.");

        // HP Smart Tank USB firmware may expose eSCL rather than the legacy
        // LEDM /Scan/ScanCaps resource. Probe read-only capability resources.
        String[] paths = {
                "/eSCL/ScannerCapabilities",
                "/ScannerCapabilities",
                "/Scan/ScanCaps"
        };
        StringBuilder attempts = new StringBuilder();
        for (String path : paths) {
            byte[] response;
            String request = "GET " + path + " HTTP/1.1\r\n" +
                    "Host: localhost\r\n" +
                    "User-Agent: VALMEX-Scanner/1.0\r\n" +
                    "Accept: application/xml, text/xml\r\n" +
                    "Connection: close\r\n\r\n";
            try (HpUsbTransport transport = new HpUsbTransport(manager, device, scannerInterface)) {
                byte[] bytes = request.getBytes(StandardCharsets.US_ASCII);
                transport.write(bytes, 0, bytes.length, 10000);
                response = readHttpResponse(transport);
            } catch (Exception e) {
                attempts.append(path).append(": ").append(e.getMessage()).append("; ");
                continue;
            }

            int headerEnd = indexOf(response, "\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
            if (headerEnd < 0) {
                attempts.append(path).append(": răspuns HTTP fără antet complet; ");
                continue;
            }
            String headers = new String(response, 0, headerEnd, StandardCharsets.ISO_8859_1);
            String status = headers.split("\r\n", 2)[0];
            if (!status.contains(" 200 ") && !status.contains(" 201 ")) {
                attempts.append(path).append(": ").append(status).append("; ");
                continue;
            }

            byte[] body = new byte[response.length - headerEnd - 4];
            System.arraycopy(response, headerEnd + 4, body, 0, body.length);
            if (headers.toLowerCase(Locale.ROOT).contains("transfer-encoding: chunked"))
                body = decodeChunked(body);

            String xml = new String(body, StandardCharsets.UTF_8).trim();
            if (!xml.isEmpty() && xml.contains("<") && xml.contains(">"))
                return "RESURSĂ: " + path + "\n" + xml;
            attempts.append(path).append(": răspuns fără XML; ");
        }
        throw new IllegalStateException("Nicio adresă de capabilități nu a fost acceptată de HP. Teste: " + attempts);
    }


    /** Starts one A4 platen scan through eSCL and returns the JPEG page bytes. */
    byte[] scanA4Jpeg(int dpi, boolean color) throws Exception {
        if (dpi != 150 && dpi != 300 && dpi != 600 && dpi != 1200)
            throw new IllegalArgumentException("Rezoluția selectată nu este acceptată.");
        int scannerInterface = findLedmScanInterface();
        if (scannerInterface < 0)
            throw new IllegalStateException("Interfața USB pentru scanare nu a fost găsită.");

        String mode = color ? "RGB24" : "Grayscale8";
        String xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" +
                "<scan:ScanSettings xmlns:scan=\"http://schemas.hp.com/imaging/escl/2011/05/03\" " +
                "xmlns:pwg=\"http://www.pwg.org/schemas/2010/12/sm\">" +
                "<pwg:Version>2.63</pwg:Version>" +
                "<scan:Intent>Document</scan:Intent>" +
                "<pwg:InputSource>Platen</pwg:InputSource>" +
                "<pwg:ScanRegions><pwg:ScanRegion>" +
                "<pwg:Height>3508</pwg:Height><pwg:Width>2550</pwg:Width>" +
                "<pwg:XOffset>0</pwg:XOffset><pwg:YOffset>0</pwg:YOffset>" +
                "</pwg:ScanRegion></pwg:ScanRegions>" +
                "<scan:DocumentFormatExt>image/jpeg</scan:DocumentFormatExt>" +
                "<scan:XResolution>" + dpi + "</scan:XResolution>" +
                "<scan:YResolution>" + dpi + "</scan:YResolution>" +
                "<scan:ColorMode>" + mode + "</scan:ColorMode>" +
                "</scan:ScanSettings>";

        byte[] body = xml.getBytes(StandardCharsets.UTF_8);
        String createHeaders = "POST /eSCL/ScanJobs HTTP/1.1\\r\\n" +
                "Host: localhost\\r\\n" +
                "User-Agent: VALMEX-Scanner/1.0\\r\\n" +
                "Content-Type: text/xml; charset=utf-8\\r\\n" +
                "Content-Length: " + body.length + "\\r\\n" +
                "Connection: close\\r\\n\\r\\n";
        byte[] createRequest = join(createHeaders.getBytes(StandardCharsets.US_ASCII), body);
        byte[] createResponse;
        try (HpUsbTransport transport = new HpUsbTransport(manager, device, scannerInterface)) {
            transport.write(createRequest, 0, createRequest.length, 15000);
            createResponse = readHttpResponse(transport);
        }

        HttpParts created = splitHttp(createResponse);
        if (!created.status.contains(" 201 ") && !created.status.contains(" 200 "))
            throw new IllegalStateException("Imprimanta nu a creat lucrarea de scanare: " + created.status +
                    " " + new String(created.body, StandardCharsets.UTF_8));
        String location = headerValue(created.headers, "location");
        if (location == null || location.trim().isEmpty())
            throw new IllegalStateException("HP a creat lucrarea, dar nu a returnat adresa Location.");
        String nextPath = location.trim();
        if (nextPath.startsWith("http://") || nextPath.startsWith("https://")) {
            int slash = nextPath.indexOf('/', nextPath.indexOf("://") + 3);
            nextPath = slash >= 0 ? nextPath.substring(slash) : "/";
        }
        while (nextPath.endsWith("/")) nextPath = nextPath.substring(0, nextPath.length() - 1);
        nextPath += "/NextDocument";

        long deadline = System.currentTimeMillis() + 90000L;
        String lastStatus = "fără răspuns";
        while (System.currentTimeMillis() < deadline) {
            String get = "GET " + nextPath + " HTTP/1.1\\r\\n" +
                    "Host: localhost\\r\\n" +
                    "User-Agent: VALMEX-Scanner/1.0\\r\\n" +
                    "Accept: image/jpeg, application/octet-stream\\r\\n" +
                    "Connection: close\\r\\n\\r\\n";
            byte[] response;
            try (HpUsbTransport transport = new HpUsbTransport(manager, device, scannerInterface)) {
                byte[] request = get.getBytes(StandardCharsets.US_ASCII);
                transport.write(request, 0, request.length, 15000);
                response = readHttpResponse(transport);
            }
            HttpParts page = splitHttp(response);
            lastStatus = page.status;
            if (page.status.contains(" 200 ")) {
                if (page.body.length < 4 || (page.body[0] & 0xff) != 0xff || (page.body[1] & 0xff) != 0xd8)
                    throw new IllegalStateException("HP a răspuns, dar datele primite nu sunt o imagine JPEG validă.");
                return page.body;
            }
            if (page.status.contains(" 404 "))
                throw new IllegalStateException("Lucrarea de scanare s-a încheiat fără să livreze o pagină.");
            if (!page.status.contains(" 503 "))
                throw new IllegalStateException("Eroare la preluarea paginii: " + page.status);
            Thread.sleep(1200L);
        }
        throw new IllegalStateException("Scannerul nu a livrat pagina în timp util. Ultimul răspuns: " + lastStatus);
    }

    private static final class HttpParts {
        final String status, headers;
        final byte[] body;
        HttpParts(String status, String headers, byte[] body) {
            this.status = status; this.headers = headers; this.body = body;
        }
    }

    private static HttpParts splitHttp(byte[] response) throws Exception {
        byte[] separator = "\\r\\n\\r\\n".getBytes(StandardCharsets.US_ASCII);
        int split = indexOf(response, separator);
        if (split < 0) throw new IllegalStateException("Răspuns HTTP incomplet de la imprimantă.");
        String headers = new String(response, 0, split, StandardCharsets.ISO_8859_1);
        String status = headers.split("\\r\\n", 2)[0];
        byte[] body = new byte[response.length - split - 4];
        System.arraycopy(response, split + 4, body, 0, body.length);
        if (headers.toLowerCase(Locale.ROOT).contains("transfer-encoding: chunked"))
            body = decodeChunked(body);
        return new HttpParts(status, headers, body);
    }

    private static String headerValue(String headers, String name) {
        for (String line : headers.split("\\r\\n")) {
            int colon = line.indexOf(':');
            if (colon > 0 && line.substring(0, colon).trim().equalsIgnoreCase(name))
                return line.substring(colon + 1).trim();
        }
        return null;
    }

    private static byte[] join(byte[] first, byte[] second) {
        byte[] all = new byte[first.length + second.length];
        System.arraycopy(first, 0, all, 0, first.length);
        System.arraycopy(second, 0, all, first.length, second.length);
        return all;
    }

    private int findLedmScanInterface() {
        for (int i = 0; i < device.getInterfaceCount(); i++) {
            UsbInterface item = device.getInterface(i);
            if (item.getInterfaceClass() == 0xFF &&
                    item.getInterfaceSubclass() == 0xCC &&
                    item.getInterfaceProtocol() == 0x00) return i;
        }
        return -1;
    }

    private static byte[] readHttpResponse(HpUsbTransport transport) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        long deadline = System.currentTimeMillis() + 60000L;
        while (System.currentTimeMillis() < deadline && out.size() < MAX_RESPONSE) {
            int count;
            try {
                count = transport.read(buffer, 0, buffer.length, 5000);
            } catch (HpUsbTransport.UsbTransportException timeoutOrIo) {
                if (out.size() == 0) throw timeoutOrIo;
                byte[] partial = out.toByteArray();
                if (endsWith(partial, "\r\n0\r\n\r\n".getBytes(StandardCharsets.US_ASCII))) return partial;
                int headerEnd = indexOf(partial, "\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
                if (headerEnd >= 0) {
                    String headerText = new String(partial, 0, headerEnd, StandardCharsets.ISO_8859_1);
                    int expected = parseContentLength(headerText);
                    if (expected >= 0 && partial.length >= headerEnd + 4 + expected) return partial;
                }
                continue;
            }
            if (count <= 0) {
                if (out.size() == 0) throw new IllegalStateException("Nu a sosit răspuns de la scannerul HP.");
                break;
            }
            out.write(buffer, 0, count);
            byte[] current = out.toByteArray();
            if (endsWith(current, "\r\n0\r\n\r\n".getBytes(StandardCharsets.US_ASCII))) return current;
            int split = indexOf(current, "\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
            if (split >= 0) {
                String headers = new String(current, 0, split, StandardCharsets.ISO_8859_1);
                int length = parseContentLength(headers);
                if (length >= 0 && current.length >= split + 4 + length) return current;
            }
        }
        if (out.size() >= MAX_RESPONSE) throw new IllegalStateException("Răspunsul HP depășește limita de siguranță.");
        throw new IllegalStateException(out.size() == 0
                ? "Timpul de așteptare pentru scannerul HP a expirat."
                : "Răspunsul HTTP de la scannerul HP a rămas incomplet.");
    }

    private static int parseContentLength(String headers) {
        for (String line : headers.split("\r\n")) {
            if (line.toLowerCase(Locale.ROOT).startsWith("content-length:")) {
                try { return Integer.parseInt(line.substring(line.indexOf(':') + 1).trim()); }
                catch (NumberFormatException ignored) { return -1; }
            }
        }
        return -1;
    }

    private static byte[] decodeChunked(byte[] data) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int pos = 0;
        while (pos < data.length) {
            int end = indexOf(data, pos, "\r\n".getBytes(StandardCharsets.US_ASCII));
            if (end < 0) throw new IllegalStateException("Răspuns HTTP chunked incomplet.");
            String hex = new String(data, pos, end - pos, StandardCharsets.US_ASCII).trim();
            int semi = hex.indexOf(';');
            if (semi >= 0) hex = hex.substring(0, semi);
            int size;
            try { size = Integer.parseInt(hex, 16); }
            catch (NumberFormatException e) { throw new IllegalStateException("Dimensiune chunk HTTP invalidă."); }
            pos = end + 2;
            if (size == 0) return out.toByteArray();
            if (size < 0 || pos + size + 2 > data.length)
                throw new IllegalStateException("Date chunked trunchiate.");
            out.write(data, pos, size);
            pos += size;
            if (data[pos] != 13 || data[pos + 1] != 10)
                throw new IllegalStateException("Delimitator chunk HTTP invalid.");
            pos += 2;
        }
        throw new IllegalStateException("Răspuns HTTP chunked fără terminator.");
    }

    private static int indexOf(byte[] data, byte[] pattern) { return indexOf(data, 0, pattern); }
    private static int indexOf(byte[] data, int start, byte[] pattern) {
        outer: for (int i = start; i <= data.length - pattern.length; i++) {
            for (int j = 0; j < pattern.length; j++) if (data[i + j] != pattern[j]) continue outer;
            return i;
        }
        return -1;
    }
    private static boolean endsWith(byte[] data, byte[] suffix) {
        if (data.length < suffix.length) return false;
        int offset = data.length - suffix.length;
        for (int i = 0; i < suffix.length; i++) if (data[offset + i] != suffix[i]) return false;
        return true;
    }
}