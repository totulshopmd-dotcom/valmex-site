package md.valmex.scanner;

import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;

/**
 * Low-level bulk USB transport for the HP scanner protocol layer.
 *
 * This class deliberately does not guess HP commands or choose an interface.
 * The caller must select an interface only after the model/protocol profile
 * has identified it. All transfers use Android's authorized USB connection.
 */
final class HpUsbTransport implements AutoCloseable {
    private static final int DEFAULT_TIMEOUT_MS = 5000;
    private static final int MAX_TRANSFER_BYTES = 16 * 1024;

    private final UsbDevice device;
    private final UsbDeviceConnection connection;
    private final UsbInterface usbInterface;
    private final UsbEndpoint bulkIn;
    private final UsbEndpoint bulkOut;
    private boolean claimed;

    HpUsbTransport(UsbManager manager, UsbDevice device, int interfaceIndex)
            throws UsbTransportException {
        if (manager == null || device == null) {
            throw new UsbTransportException("Lipsește dispozitivul USB sau managerul USB.");
        }
        if (!manager.hasPermission(device)) {
            throw new UsbTransportException("Permisiunea USB pentru imprimanta HP nu este acordată.");
        }
        if (interfaceIndex < 0 || interfaceIndex >= device.getInterfaceCount()) {
            throw new UsbTransportException("Indexul interfeței USB nu este valid.");
        }

        this.device = device;
        this.usbInterface = device.getInterface(interfaceIndex);

        UsbEndpoint in = null;
        UsbEndpoint out = null;
        for (int i = 0; i < usbInterface.getEndpointCount(); i++) {
            UsbEndpoint endpoint = usbInterface.getEndpoint(i);
            if (endpoint.getType() != UsbConstants.USB_ENDPOINT_XFER_BULK) continue;
            if (endpoint.getDirection() == UsbConstants.USB_DIR_IN && in == null) in = endpoint;
            if (endpoint.getDirection() == UsbConstants.USB_DIR_OUT && out == null) out = endpoint;
        }
        if (in == null || out == null) {
            throw new UsbTransportException("Interfața selectată nu are pereche de endpoint-uri bulk IN/OUT.");
        }
        this.bulkIn = in;
        this.bulkOut = out;

        UsbDeviceConnection opened = manager.openDevice(device);
        if (opened == null) {
            throw new UsbTransportException("Android nu a putut deschide conexiunea USB.");
        }
        this.connection = opened;

        if (!connection.claimInterface(usbInterface, true)) {
            connection.close();
            throw new UsbTransportException("Android nu a putut revendica interfața USB selectată.");
        }
        claimed = true;
    }

    synchronized int write(byte[] data, int offset, int length, int timeoutMs)
            throws UsbTransportException {
        checkBuffer(data, offset, length);
        int total = 0;
        while (total < length) {
            int chunk = Math.min(MAX_TRANSFER_BYTES, length - total);
            int sent = connection.bulkTransfer(
                    bulkOut, data, offset + total, chunk,
                    timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS);
            if (sent <= 0) {
                throw new UsbTransportException("Transferul USB OUT a eșuat sau a expirat.");
            }
            total += sent;
        }
        return total;
    }

    synchronized int read(byte[] buffer, int offset, int length, int timeoutMs)
            throws UsbTransportException {
        checkBuffer(buffer, offset, length);
        if (length == 0) return 0;
        int requested = Math.min(MAX_TRANSFER_BYTES, length);
        int received = connection.bulkTransfer(
                bulkIn, buffer, offset, requested,
                timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS);
        if (received < 0) {
            throw new UsbTransportException("Transferul USB IN a eșuat sau a expirat.");
        }
        return received;
    }

    int getInterfaceId() {
        return usbInterface.getId();
    }

    int getBulkInAddress() {
        return bulkIn.getAddress();
    }

    int getBulkOutAddress() {
        return bulkOut.getAddress();
    }

    private static void checkBuffer(byte[] data, int offset, int length)
            throws UsbTransportException {
        if (data == null || offset < 0 || length < 0 || offset > data.length - length) {
            throw new UsbTransportException("Buffer USB invalid.");
        }
    }

    @Override
    public synchronized void close() {
        if (claimed) {
            connection.releaseInterface(usbInterface);
            claimed = false;
        }
        connection.close();
    }

    static final class UsbTransportException extends Exception {
        UsbTransportException(String message) {
            super(message);
        }
    }
}