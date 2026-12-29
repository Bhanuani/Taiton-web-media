package com.taiton.hardware;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private String lastCutoutCssScript = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TaitonMediaPlugin.class);
        registerPlugin(TaitonAuthPlugin.class);
        super.onCreate(savedInstanceState);

        // Full edge-to-edge rendering with transparent system bars; Capacitor SystemBars
        // handles CSS safe-area variables and MainActivity exposes exact DisplayCutout metrics.
        EdgeToEdge.enable(
            this,
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        );

        Window window = getWindow();
        final int appCanvasWhite = Color.parseColor("#FFFFFF");
        window.getDecorView().setBackgroundColor(appCanvasWhite);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowManager.LayoutParams params = window.getAttributes();
            params.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            window.setAttributes(params);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams params = window.getAttributes();
            params.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(params);
        }

        if (getBridge() != null) {
            WebView bridgeWebView = getBridge().getWebView();
            if (bridgeWebView != null) {
                bridgeWebView.setBackgroundColor(appCanvasWhite);
                bridgeWebView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
                bridgeWebView.getSettings().setCacheMode(android.webkit.WebSettings.LOAD_DEFAULT);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    bridgeWebView.getSettings().setOffscreenPreRaster(true);
                }
            }
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    super.onPageCommitVisible(view, url);
                    reapplyCutoutVarsToWebView(view);
                }

                @Override
                public void onPageLoaded(WebView view) {
                    super.onPageLoaded(view);
                    reapplyCutoutVarsToWebView(view);
                }

                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    if (getBridge() != null && view != null) {
                        view.post(() -> getBridge().reload());
                        return true;
                    }
                    return false;
                }
            });
        }

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, insets) -> {
                dispatchCutoutCssVars(insets);
                return insets;
            });
            contentView.addOnLayoutChangeListener((v, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> {
                if ((right - left) != (oldRight - oldLeft) || (bottom - top) != (oldBottom - oldTop)) {
                    WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(v);
                    if (rootInsets != null) {
                        dispatchCutoutCssVars(rootInsets);
                    }
                }
            });
            ViewCompat.requestApplyInsets(contentView);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.requestApplyInsets(contentView);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.requestApplyInsets(contentView);
        }
    }

    private void reapplyCutoutVarsToWebView(WebView view) {
        WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(getWindow().getDecorView());
        if (rootInsets != null) {
            DisplayCutoutHelper.CutoutMetrics metrics = DisplayCutoutHelper.extractMetrics(this, rootInsets);
            lastCutoutCssScript = metrics.cssScript;
            if (view != null) {
                view.evaluateJavascript(metrics.cssScript, null);
            }
        } else if (lastCutoutCssScript != null && view != null) {
            view.evaluateJavascript(lastCutoutCssScript, null);
        }
    }

    private void dispatchCutoutCssVars(WindowInsetsCompat insets) {
        if (insets == null) return;
        DisplayCutoutHelper.CutoutMetrics metrics = DisplayCutoutHelper.extractMetrics(this, insets);
        String script = metrics.cssScript;

        if (script.equals(lastCutoutCssScript)) {
            return;
        }
        lastCutoutCssScript = script;
        if (getBridge() != null && getBridge().getWebView() != null) {
            final WebView webView = getBridge().getWebView();
            webView.post(() -> webView.evaluateJavascript(script, null));
        }
    }
}
