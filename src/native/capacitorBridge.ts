import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

let initialized = false;
let lastLightSurface: boolean | null = null;

/** Returns true only when running inside the native Capacitor Android shell. */
export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/**
 * Configures native Android edge-to-edge integration, status bar readability,
 * splash screen dismissal, and minimal hardware back-button navigation.
 */
export function initCapacitorBridge(): void {
  if (initialized || !Capacitor.isNativePlatform()) {
    return;
  }
  initialized = true;

  if (isNativeAndroid()) {
    document.documentElement.classList.add('cap-android');
  }

  void syncNativeStatusBarStyle(false);

  void App.addListener('backButton', ({ canGoBack }) => {
    const backEvent = new CustomEvent('taiton:android-back', { cancelable: true });
    window.dispatchEvent(backEvent);
    if (backEvent.defaultPrevented) {
      return;
    }
    if (canGoBack) {
      window.history.back();
      return;
    }
    void App.exitApp();
  });
}

/**
 * Keeps Android status-bar icons readable against the current surface:
 * - Light background (scrolled header / HUD): dark icons (Style.Light)
 * - Dark background (Hero video scrim at scroll top): white icons (Style.Dark)
 */
export async function syncNativeStatusBarStyle(isLightSurface: boolean): Promise<void> {
  if (!isNativeAndroid() || lastLightSurface === isLightSurface) {
    return;
  }
  lastLightSurface = isLightSurface;

  try {
    await StatusBar.setStyle({ style: isLightSurface ? Style.Light : Style.Dark });
  } catch {
    // Ignore on platforms where status bar styling is unavailable.
  }
}

/** Hides the native Android 12+ splash only after React paints its identical StartupSplash frame. */
export function dismissNativeSplashAfterFirstPaint(): void {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      void SplashScreen.hide({ fadeOutDuration: 0 }).catch(() => undefined);
    });
  });
}
