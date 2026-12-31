package com.taiton.hardware;

import android.app.Activity;
import android.graphics.Rect;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.DisplayCutoutCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import java.util.List;
import java.util.Locale;

/**
 * Extracts normalized display-cutout and system-bar geometry in CSS pixels (dp)
 * so Android devices with centered punch-holes, corner cutouts, or no cutouts
 * position the Dynamic Island search capsule accurately inside safe bounds.
 */
final class DisplayCutoutHelper {

    private DisplayCutoutHelper() {}

    static final class CutoutMetrics {
        final float cutoutTopDp;
        final float cutoutBottomDp;
        final float cutoutLeftDp;
        final float cutoutRightDp;
        final float cutoutWidthDp;
        final float cutoutHeightDp;
        final float statusBarTopDp;
        final float clearanceTopDp;
        final float imeBottomDp;
        final float viewportWidthDp;
        final float viewportHeightDp;
        final float density;
        final boolean hasTopCutout;
        final boolean isCenteredCutout;
        final String centerXCss;
        final String cssScript;

        CutoutMetrics(
            float cutoutTopDp,
            float cutoutBottomDp,
            float cutoutLeftDp,
            float cutoutRightDp,
            float cutoutWidthDp,
            float cutoutHeightDp,
            float statusBarTopDp,
            float clearanceTopDp,
            float imeBottomDp,
            float viewportWidthDp,
            float viewportHeightDp,
            float density,
            boolean hasTopCutout,
            boolean isCenteredCutout,
            String centerXCss,
            String cssScript
        ) {
            this.cutoutTopDp = cutoutTopDp;
            this.cutoutBottomDp = cutoutBottomDp;
            this.cutoutLeftDp = cutoutLeftDp;
            this.cutoutRightDp = cutoutRightDp;
            this.cutoutWidthDp = cutoutWidthDp;
            this.cutoutHeightDp = cutoutHeightDp;
            this.statusBarTopDp = statusBarTopDp;
            this.clearanceTopDp = clearanceTopDp;
            this.imeBottomDp = imeBottomDp;
            this.viewportWidthDp = viewportWidthDp;
            this.viewportHeightDp = viewportHeightDp;
            this.density = density;
            this.hasTopCutout = hasTopCutout;
            this.isCenteredCutout = isCenteredCutout;
            this.centerXCss = centerXCss;
            this.cssScript = cssScript;
        }

        JSObject toJSObject() {
            JSObject obj = new JSObject();
            obj.put("top", round2(cutoutTopDp));
            obj.put("bottom", round2(cutoutBottomDp));
            obj.put("left", round2(cutoutLeftDp));
            obj.put("right", round2(cutoutRightDp));
            obj.put("width", round2(cutoutWidthDp));
            obj.put("height", round2(cutoutHeightDp));
            obj.put("statusBarTop", round2(statusBarTopDp));
            obj.put("clearanceTop", round2(clearanceTopDp));
            obj.put("imeBottom", round2(imeBottomDp));
            obj.put("viewportWidth", round2(viewportWidthDp));
            obj.put("viewportHeight", round2(viewportHeightDp));
            obj.put("density", density);
            obj.put("hasTopCutout", hasTopCutout);
            obj.put("isCenteredCutout", isCenteredCutout);
            obj.put("centerX", centerXCss);
            return obj;
        }
    }

    static CutoutMetrics extractFromActivity(Activity activity) {
        if (activity == null) return null;
        View decorView = activity.getWindow() != null ? activity.getWindow().getDecorView() : null;
        WindowInsetsCompat insets = decorView != null ? ViewCompat.getRootWindowInsets(decorView) : null;
        if (insets == null) return null;
        return extractMetrics(activity, insets);
    }

    static CutoutMetrics extractMetrics(Activity activity, WindowInsetsCompat insets) {
        float density = activity.getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;

        View decorView = activity.getWindow() != null ? activity.getWindow().getDecorView() : null;
        int viewportWidthPx =
            (decorView != null && decorView.getWidth() > 0)
                ? decorView.getWidth()
                : activity.getResources().getDisplayMetrics().widthPixels;
        int viewportHeightPx =
            (decorView != null && decorView.getHeight() > 0)
                ? decorView.getHeight()
                : activity.getResources().getDisplayMetrics().heightPixels;

        float viewportWidthDp = viewportWidthPx / density;
        float viewportHeightDp = viewportHeightPx / density;

        Insets statusBarInsets = insets.getInsets(WindowInsetsCompat.Type.statusBars());
        Insets cutoutInsets = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
        Insets navInsets = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
        Insets imeInsets = insets.getInsets(WindowInsetsCompat.Type.ime());

        float statusBarTopDp = Math.max(0f, statusBarInsets.top / density);
        float cutoutInsetTopDp = Math.max(0f, cutoutInsets.top / density);
        float imeBottomDp = Math.max(0f, (imeInsets.bottom - navInsets.bottom) / density);

        DisplayCutoutCompat cutout = insets.getDisplayCutout();
        Rect topRect = null;
        if (cutout != null) {
            List<Rect> rects = cutout.getBoundingRects();
            int maxTopPx = Math.max(cutoutInsets.top, statusBarInsets.top) + Math.round(8f * density);
            int maxTopCutoutHeightPx = Math.max(1, Math.round(viewportHeightPx * 0.25f));
            float halfWidthPx = viewportWidthPx * 0.5f;
            float bestCenterDist = Float.MAX_VALUE;

            for (Rect r : rects) {
                if (r == null || r.width() <= 0 || r.height() <= 0) continue;
                if (r.top > maxTopPx || r.bottom <= 0) continue;
                if (r.height() > maxTopCutoutHeightPx) continue;
                float rectCenterX = (r.left + r.right) * 0.5f;
                float dist = Math.abs(rectCenterX - halfWidthPx);
                if (topRect == null || r.top < topRect.top || (r.top == topRect.top && dist < bestCenterDist)) {
                    topRect = r;
                    bestCenterDist = dist;
                }
            }
        }

        boolean hasTopCutout = topRect != null;
        float cutoutLeftDp = hasTopCutout ? (topRect.left / density) : 0f;
        float cutoutTopDp = hasTopCutout ? (topRect.top / density) : 0f;
        float cutoutRightDp = hasTopCutout ? (topRect.right / density) : 0f;
        float cutoutBottomDp = hasTopCutout ? (topRect.bottom / density) : statusBarTopDp;
        float cutoutWidthDp = hasTopCutout ? Math.max(0f, cutoutRightDp - cutoutLeftDp) : 0f;
        float cutoutHeightDp = hasTopCutout ? Math.max(0f, cutoutBottomDp - cutoutTopDp) : 0f;

        float cutoutCenterXDp = hasTopCutout ? ((cutoutLeftDp + cutoutRightDp) * 0.5f) : (viewportWidthDp * 0.5f);
        float centerToleranceDp = Math.min(24f, viewportWidthDp * 0.08f);
        float minSideMarginDp = viewportWidthDp * 0.28f;
        boolean isCenteredCutout =
            hasTopCutout &&
            cutoutWidthDp > 0f &&
            cutoutWidthDp <= viewportWidthDp * 0.40f &&
            cutoutLeftDp >= minSideMarginDp &&
            (viewportWidthDp - cutoutRightDp) >= minSideMarginDp &&
            Math.abs(cutoutCenterXDp - (viewportWidthDp * 0.5f)) <= centerToleranceDp;

        float clearanceTopDp = Math.max(
            statusBarTopDp,
            Math.max(cutoutInsetTopDp, hasTopCutout ? cutoutBottomDp : 0f)
        );
        String centerExpr = isCenteredCutout ? String.format(Locale.US, "%.2fpx", cutoutCenterXDp) : "50%";

        String script = String.format(
            Locale.US,
            "(function(){try{var s=document.documentElement.style;" +
            "s.setProperty('--cap-cutout-top','%.2fpx');" +
            "s.setProperty('--cap-cutout-bottom','%.2fpx');" +
            "s.setProperty('--cap-cutout-left','%.2fpx');" +
            "s.setProperty('--cap-cutout-right','%.2fpx');" +
            "s.setProperty('--cap-cutout-width','%.2fpx');" +
            "s.setProperty('--cap-cutout-height','%.2fpx');" +
            "s.setProperty('--cap-status-top','%.2fpx');" +
            "s.setProperty('--cap-cutout-clearance','%.2fpx');" +
            "s.setProperty('--cap-cutout-center-x','%s');" +
            "s.setProperty('--cap-cutout-centered','%s');" +
            "s.setProperty('--cap-ime-bottom','%.2fpx');" +
            "window.dispatchEvent(new CustomEvent('taiton:cutout-change',{detail:{" +
            "top:%.2f,bottom:%.2f,left:%.2f,right:%.2f,width:%.2f,height:%.2f," +
            "statusBarTop:%.2f,clearanceTop:%.2f,imeBottom:%.2f," +
            "viewportWidth:%.2f,viewportHeight:%.2f,density:%.4f," +
            "hasTopCutout:%s,isCenteredCutout:%s,centerX:'%s'" +
            "}}));" +
            "}catch(e){}})();",
            cutoutTopDp,
            cutoutBottomDp,
            cutoutLeftDp,
            cutoutRightDp,
            cutoutWidthDp,
            cutoutHeightDp,
            statusBarTopDp,
            clearanceTopDp,
            centerExpr,
            isCenteredCutout ? "1" : "0",
            imeBottomDp,
            cutoutTopDp,
            cutoutBottomDp,
            cutoutLeftDp,
            cutoutRightDp,
            cutoutWidthDp,
            cutoutHeightDp,
            statusBarTopDp,
            clearanceTopDp,
            imeBottomDp,
            viewportWidthDp,
            viewportHeightDp,
            density,
            hasTopCutout ? "true" : "false",
            isCenteredCutout ? "true" : "false",
            centerExpr
        );

        return new CutoutMetrics(
            cutoutTopDp,
            cutoutBottomDp,
            cutoutLeftDp,
            cutoutRightDp,
            cutoutWidthDp,
            cutoutHeightDp,
            statusBarTopDp,
            clearanceTopDp,
            imeBottomDp,
            viewportWidthDp,
            viewportHeightDp,
            density,
            hasTopCutout,
            isCenteredCutout,
            centerExpr,
            script
        );
    }

    private static double round2(float value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
