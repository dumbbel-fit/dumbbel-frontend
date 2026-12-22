// Camera help for every kind of device: what's blocking the camera and the exact taps to turn it on.
// Used by the photo picker (members, gym photos) and the QR scanners (check-in, staff attendance).

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '');

/** Which phone / browser this is, as far as the camera settings go. */
export function cameraPlatform() {
  const u = ua();
  const ios = /iPhone|iPad|iPod/i.test(u) || (/Macintosh/.test(u) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  if (/FBAN|FBAV|Instagram|Line\/|WhatsApp|Snapchat|\bwv\b|; wv\)/i.test(u)) return 'inapp';
  if (ios) return /CriOS/i.test(u) ? 'ios-chrome' : /FxiOS/i.test(u) ? 'ios-firefox' : /EdgiOS/i.test(u) ? 'ios-edge' : 'ios-safari';
  if (/Android/i.test(u)) return /SamsungBrowser/i.test(u) ? 'samsung' : /Firefox/i.test(u) ? 'android-firefox' : /EdgA/i.test(u) ? 'android-edge' : 'android-chrome';
  if (/Edg\//.test(u)) return 'desktop-edge';
  if (/Firefox/i.test(u)) return 'desktop-firefox';
  if (/Safari/i.test(u) && !/Chrome|Chromium/i.test(u)) return 'mac-safari';
  return 'desktop-chrome';
}

const SITE = typeof window !== 'undefined' ? window.location.host : 'dumbbel.fit';

/** Step-by-step taps to turn the camera on for this site, for this device. */
export function cameraSteps(platform = cameraPlatform()) {
  const appSettings = (app) => [`If it’s still blocked: open the phone’s Settings → Apps → ${app} → Permissions → Camera → Allow.`];
  return {
    inapp: ['This page is open inside another app (WhatsApp, Instagram…), which can’t use the camera.', 'Tap ⋮ or the share icon → “Open in Chrome” / “Open in browser”, then try again.'],
    'android-chrome': [`Tap the icon left of ${SITE} in the address bar (lock or ⚙).`, 'Tap Permissions → Camera → Allow.', ...appSettings('Chrome')],
    'android-edge': [`Tap the lock icon left of ${SITE} → Permissions → Camera → Allow.`, ...appSettings('Edge')],
    'android-firefox': [`Tap the lock icon left of ${SITE} → Camera → Allow.`, ...appSettings('Firefox')],
    samsung: [`Tap the lock icon left of ${SITE} → Site permissions → Camera → Allow.`, ...appSettings('Samsung Internet')],
    'ios-safari': [`Tap “aA” (or the ⋯ icon) in the address bar → Website Settings → Camera → Allow.`, 'If it’s still blocked: iPhone Settings → Apps → Safari → Camera → Allow (or Ask).'],
    'ios-chrome': ['Open iPhone Settings → Apps → Chrome → turn Camera on.', 'Come back here and tap Try again.'],
    'ios-firefox': ['Open iPhone Settings → Apps → Firefox → turn Camera on.', 'Come back here and tap Try again.'],
    'ios-edge': ['Open iPhone Settings → Apps → Edge → turn Camera on.', 'Come back here and tap Try again.'],
    'desktop-chrome': [`Click the icon left of ${SITE} in the address bar (lock or camera with a red ✕).`, 'Set Camera to Allow, then reload the page.', 'Windows: also check Settings → Privacy → Camera is on. Mac: System Settings → Privacy & Security → Camera → Chrome on.'],
    'desktop-edge': [`Click the lock icon left of ${SITE} → Permissions for this site → Camera → Allow, then reload.`, 'Windows: also check Settings → Privacy → Camera is on.'],
    'desktop-firefox': [`Click the camera icon (or lock) left of ${SITE} → remove “Blocked” for the camera, then reload.`],
    'mac-safari': ['In the menu bar: Safari → Settings for This Website → Camera → Allow, then reload.', 'Also check System Settings → Privacy & Security → Camera → Safari on.'],
  }[platform] || [`Allow the camera for ${SITE} in your browser’s site settings, then try again.`];
}

/** 'granted' | 'denied' | 'prompt' | 'unknown' — Safari / older browsers don't say. */
export async function cameraPermission() {
  try { const r = await navigator.permissions?.query({ name: 'camera' }); return r?.state || 'unknown'; } catch { return 'unknown'; }
}

/** Ask the browser for the camera (shows the Allow prompt where it still can), then let it go again. */
export async function askForCamera() {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    s.getTracks().forEach((t) => t.stop());
    return { ok: true };
  } catch (e) { return { ok: false, error: e }; }
}

/** What went wrong, in plain words. */
export function cameraProblem(e) {
  const n = String(e?.name || '') + ' ' + String(e?.message || e || '');
  const platform = cameraPlatform();
  if (platform === 'inapp') return { kind: 'inapp', title: 'Open this page in your browser', steps: cameraSteps(platform) };
  if (/INSECURE|Unsupported/i.test(n) || (typeof window !== 'undefined' && !window.isSecureContext)) return { kind: 'unsupported', title: 'The camera can’t open here', steps: [`Open https://${SITE} in Chrome or Safari and try again.`] };
  if (/NotAllowed|Permission|Security|denied/i.test(n)) return { kind: 'blocked', title: 'Camera is blocked for this site', steps: cameraSteps(platform) };
  if (/NotReadable|TrackStart|Abort|in use/i.test(n)) return { kind: 'busy', title: 'The camera is busy', steps: ['Close other apps using the camera (camera app, WhatsApp or video call), then tap Try again.', 'If it keeps failing, restart the browser.'] };
  if (/NotFound|Overconstrained|DevicesNotFound/i.test(n)) return { kind: 'none', title: 'No camera found', steps: ['This device has no camera we can use. Choose a photo from the gallery instead.'] };
  return { kind: 'other', title: 'The camera didn’t start', steps: ['Tap Try again.', ...cameraSteps(platform).slice(0, 2)] };
}
