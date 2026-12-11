/**
 * Detects whether the current device is a mobile/touch device.
 */
export function isMobileLikeDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const hasTouch = navigator.maxTouchPoints > 0;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile/i.test(
    navigator.userAgent
  );
  return coarse || hasTouch || mobileUA;
}

/**
 * Invokes the Screen Orientation Lock API (`screen.orientation.lock('portrait')`).
 * Optionally requests fullscreen first on mobile devices (required by Android Chrome for orientation lock).
 */
export async function lockPortraitOrientation(requestFullscreenFirst = false): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  if (requestFullscreenFirst && !document.fullscreenElement) {
    try {
      const root = document.documentElement;
      if (root.requestFullscreen) {
        await root.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked or unsupported; continue to attempt orientation lock
    }
  }

  try {
    const orientation = window.screen?.orientation;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('portrait');
      return true;
    }
  } catch {
    // Gracefully ignore when browser disallows orientation lock
  }
  return false;
}
