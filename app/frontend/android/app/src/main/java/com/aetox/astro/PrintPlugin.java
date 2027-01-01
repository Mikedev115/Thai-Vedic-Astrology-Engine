package com.aetox.astro;

import android.app.Activity;
import android.content.Context;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * AstroPrint: hands a report HTML page to Android's print dialog, where "Save as PDF"
 * puts the file in Downloads. The page calls it through deliver.ts:
 * print({ html, name }) -> { path: "Downloads/<name>.pdf" }.
 */
@CapacitorPlugin(name = "AstroPrint")
public class PrintPlugin extends Plugin {

    // The job running now. The WebView and the print adapter stay in these fields so
    // that the garbage collector keeps its hands off them until the dialog is done.
    private PluginCall pending;
    private WebView web;
    private PrintDocumentAdapter adapter;

    @PluginMethod
    public void print(PluginCall call) {
        String html = call.getString("html");
        String name = call.getString("name");
        if (html == null || html.isEmpty()) {
            call.reject("ไม่มีเนื้อหา HTML ของรายงาน (html is missing)");
            return;
        }
        if (name == null || name.trim().isEmpty()) {
            call.reject("ไม่มีชื่อไฟล์รายงาน (name is missing)");
            return;
        }
        if (pending != null) {
            call.reject("กำลังพิมพ์รายงานอื่นอยู่ (a print dialog is still open)");
            return;
        }
        pending = call;
        final String title = name.trim();
        getBridge().executeOnMainThread(() -> load(title, html));
    }

    /** Builds an off-screen WebView for the report; it prints once the page is rendered. */
    private void load(String title, String html) {
        Activity activity = getActivity();
        if (activity == null) {
            fail("ไม่มีหน้าต่างแอปให้พิมพ์ (no activity)");
            return;
        }
        /* The report is one self-contained page: SVG, styles and fonts are inside it, and
           no script is needed (ExportPreview escapes any). JavaScript stays off. */
        WebView view = new WebView(activity);
        web = view;
        view.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                show(v, title);
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
                fail("โหลดรายงานเพื่อพิมพ์ไม่สำเร็จ (page could not be loaded)");
            }
        });
        view.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    /** Opens the system print dialog with the page's own document adapter. */
    private void show(WebView view, String title) {
        if (pending == null || adapter != null) return; // cancelled, or already printing
        PrintManager manager = (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
        if (manager == null) {
            fail("เปิดหน้าพิมพ์ไม่ได้ในเครื่องนี้ (print service is missing)");
            return;
        }
        try {
            adapter = new FinishingAdapter(view.createPrintDocumentAdapter(title), () -> finish(title));
            manager.print(title, adapter, null);
        } catch (Exception e) {
            fail("เปิดหน้าพิมพ์ไม่สำเร็จ (" + e.getMessage() + ")");
        }
    }

    /** Android is done with the document: the user saved it or closed the dialog. */
    private void finish(String title) {
        PluginCall call = pending;
        if (call == null) return;
        pending = null;
        JSObject out = new JSObject();
        out.put("path", "Downloads/" + title + ".pdf");
        call.resolve(out);
        release();
    }

    /** Ends the job with an error the page shows. */
    private void fail(String message) {
        PluginCall call = pending;
        pending = null;
        if (call != null) call.reject(message);
        release();
    }

    private void release() {
        final WebView view = web;
        web = null;
        adapter = null;
        if (view == null) return;
        if (Looper.myLooper() == Looper.getMainLooper()) view.destroy();
        else getBridge().executeOnMainThread(view::destroy);
    }

    @Override
    protected void handleOnDestroy() {
        fail("ปิดหน้าต่างพิมพ์ก่อนแอปหยุดทำงาน (print was interrupted)");
        super.handleOnDestroy();
    }

    /**
     * Passes every call to the adapter of the WebView, and says once when Android is
     * done with the document, which ends the call of the page.
     */
    private static final class FinishingAdapter extends PrintDocumentAdapter {

        private final PrintDocumentAdapter inner;
        private final Runnable done;
        private boolean finished;

        FinishingAdapter(PrintDocumentAdapter inner, Runnable done) {
            this.inner = inner;
            this.done = done;
        }

        @Override
        public void onStart() {
            inner.onStart();
        }

        @Override
        public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes, CancellationSignal cancellationSignal,
                              LayoutResultCallback callback, Bundle extras) {
            inner.onLayout(oldAttributes, newAttributes, cancellationSignal, callback, extras);
        }

        @Override
        public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancellationSignal,
                            WriteResultCallback callback) {
            inner.onWrite(pages, destination, cancellationSignal, callback);
        }

        @Override
        public void onFinish() {
            inner.onFinish();
            if (finished) return;
            finished = true;
            done.run();
        }
    }
}
