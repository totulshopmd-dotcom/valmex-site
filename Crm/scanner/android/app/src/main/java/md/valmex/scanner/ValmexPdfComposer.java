package md.valmex.scanner;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.pdf.PdfDocument;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.util.List;

final class ValmexPdfComposer {
    static Intent createAndShare(Context context, List<byte[]> pages) throws Exception {
        if (pages == null || pages.isEmpty()) throw new IllegalStateException("Nu există pagini scanate.");
        PdfDocument pdf = new PdfDocument();
        File output = null;
        try {
            final int pageWidth = 595;
            final int pageHeight = 842;
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
            for (int i = 0; i < pages.size(); i++) {
                byte[] data = pages.get(i);
                Bitmap bitmap = BitmapFactory.decodeByteArray(data, 0, data.length);
                if (bitmap == null) throw new IllegalStateException("Pagina " + (i + 1) + " nu poate fi decodată.");
                PdfDocument.PageInfo info = new PdfDocument.PageInfo.Builder(pageWidth, pageHeight, i + 1).create();
                PdfDocument.Page page = pdf.startPage(info);
                Canvas canvas = page.getCanvas();
                canvas.drawColor(Color.WHITE);
                float margin = 18f;
                float scale = Math.min((pageWidth - 2f * margin) / bitmap.getWidth(),
                        (pageHeight - 2f * margin) / bitmap.getHeight());
                float w = bitmap.getWidth() * scale;
                float h = bitmap.getHeight() * scale;
                float left = (pageWidth - w) / 2f;
                float top = (pageHeight - h) / 2f;
                canvas.drawBitmap(bitmap, null, new RectF(left, top, left + w, top + h), paint);
                pdf.finishPage(page);
                bitmap.recycle();
            }
            File dir = context.getExternalFilesDir(android.os.Environment.DIRECTORY_DOCUMENTS);
            if (dir == null) dir = context.getFilesDir();
            if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Nu pot crea folderul PDF.");
            output = new File(dir, "VALMEX-Scan-" + System.currentTimeMillis() + ".pdf");
            try (FileOutputStream stream = new FileOutputStream(output)) {
                pdf.writeTo(stream);
                stream.flush();
            }
        } finally {
            pdf.close();
        }
        Intent share = new Intent(Intent.ACTION_SEND);
        share.setType("application/pdf");
        share.putExtra(Intent.EXTRA_STREAM, FileProvider.getUriForFile(
                context, context.getPackageName() + ".fileprovider", output));
        share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return share;
    }
}
