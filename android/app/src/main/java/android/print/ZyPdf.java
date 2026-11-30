package android.print;

// 紙研：不跳列印畫面，直接用 WebView 的列印引擎產生文字 PDF · 作者:ArchieKUO
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

import java.io.File;

public class ZyPdf {
    public interface Done {
        void ok(File f);
        void fail(String why);
    }

    public static void write(final PrintDocumentAdapter ad, PrintAttributes attrs, final File out, final Done cb) {
        ad.onStart();
        ad.onLayout(null, attrs, new CancellationSignal(), new PrintDocumentAdapter.LayoutResultCallback() {
            @Override
            public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                try {
                    final ParcelFileDescriptor pfd = ParcelFileDescriptor.open(out,
                            ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_READ_WRITE);
                    ad.onWrite(new PageRange[]{PageRange.ALL_PAGES}, pfd, new CancellationSignal(), new PrintDocumentAdapter.WriteResultCallback() {
                        @Override
                        public void onWriteFinished(PageRange[] pages) {
                            try { pfd.close(); } catch (Exception ignored) { }
                            ad.onFinish();
                            cb.ok(out);
                        }

                        @Override
                        public void onWriteFailed(CharSequence e) {
                            try { pfd.close(); } catch (Exception ignored) { }
                            ad.onFinish();
                            cb.fail("write: " + e);
                        }

                        @Override
                        public void onWriteCancelled() {
                            try { pfd.close(); } catch (Exception ignored) { }
                            ad.onFinish();
                            cb.fail("write cancelled");
                        }
                    });
                } catch (Throwable t) {
                    cb.fail(t.toString());
                }
            }

            @Override
            public void onLayoutFailed(CharSequence e) { cb.fail("layout: " + e); }

            @Override
            public void onLayoutCancelled() { cb.fail("layout cancelled"); }
        }, null);
    }
}
