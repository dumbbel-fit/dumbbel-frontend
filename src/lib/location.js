// Location help for every kind of device: why the phone didn't give its location and the exact taps to fix it.
// Used by the gym-QR check-in (members) and staff attendance.
import { cameraPlatform } from './camera';

const SITE = typeof window !== 'undefined' ? window.location.host : 'dumbbel.fit';

/** 'granted' | 'denied' | 'prompt' | 'unknown' */
export async function locationPermission() {
  try { const r = await navigator.permissions?.query({ name: 'geolocation' }); return r?.state || 'unknown'; } catch { return 'unknown'; }
}

const once = (opts) => new Promise((resolve) => {
  navigator.geolocation.getCurrentPosition(
    (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy_m: Math.round(p.coords.accuracy || 0) }),
    (e) => resolve({ error: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
    opts,
  );
});

/** The phone's location. quick: one fast try (used when the gym doesn't require it). Otherwise tries precise GPS first; if that is slow or off, falls back to network location.
 * -> { lat, lng, accuracy_m } or { error: 'denied' | 'unavailable' | 'timeout' | 'unsupported' } */
export async function getLocation({ quick = false } = {}) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return { error: 'unsupported' };
  if (quick) return once({ enableHighAccuracy: false, timeout: 4000, maximumAge: 300000 }); // nice to have, never a wait
  const first = await once({ enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 });
  if (!first.error || first.error === 'denied') return first;
  const second = await once({ enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
  return second.error ? { error: first.error === 'timeout' && second.error === 'timeout' ? 'timeout' : second.error } : second;
}

/** Steps to allow location for this site, for this phone / browser. */
export function siteLocationSteps(platform = cameraPlatform()) {
  const app = (name) => `If it’s still blocked: phone Settings → Apps → ${name} → Permissions → Location → Allow.`;
  return {
    inapp: ['This page is open inside another app (WhatsApp, Instagram…), which can’t share your location.', 'Tap ⋮ or the share icon → “Open in Chrome” / “Open in browser”, then scan again.'],
    'android-chrome': [`Tap the icon left of ${SITE} in the address bar (lock or ⚙).`, 'Tap Permissions → Location → Allow.', app('Chrome')],
    'android-edge': [`Tap the lock icon left of ${SITE} → Permissions → Location → Allow.`, app('Edge')],
    'android-firefox': [`Tap the lock icon left of ${SITE} → Location → Allow.`, app('Firefox')],
    samsung: [`Tap the lock icon left of ${SITE} → Site permissions → Location → Allow.`, app('Samsung Internet')],
    'ios-safari': ['Tap “aA” (or ⋯) in the address bar → Website Settings → Location → Allow.', 'If it’s still blocked: iPhone Settings → Privacy & Security → Location Services → On, and Safari Websites → While Using.'],
    'ios-chrome': ['Open iPhone Settings → Apps → Chrome → Location → While Using the App.', 'Also check Settings → Privacy & Security → Location Services is On.'],
    'ios-firefox': ['Open iPhone Settings → Apps → Firefox → Location → While Using the App.', 'Also check Settings → Privacy & Security → Location Services is On.'],
    'ios-edge': ['Open iPhone Settings → Apps → Edge → Location → While Using the App.', 'Also check Settings → Privacy & Security → Location Services is On.'],
    'desktop-chrome': [`Click the icon left of ${SITE} in the address bar → Location → Allow, then try again.`],
    'desktop-edge': [`Click the lock icon left of ${SITE} → Permissions for this site → Location → Allow.`],
    'desktop-firefox': [`Click the lock icon left of ${SITE} → remove “Blocked” for location, then try again.`],
    'mac-safari': ['Safari → Settings for This Website → Location → Allow.'],
  }[platform] || [`Allow location for ${SITE} in your browser’s site settings, then try again.`];
}

/** Steps to switch the phone's location (GPS) itself on. */
export function phoneLocationSteps(platform = cameraPlatform()) {
  if (platform.startsWith('ios')) return ['Open iPhone Settings → Privacy & Security → Location Services → turn it On.', 'Come back here and tap Try again.'];
  if (platform.startsWith('android') || platform === 'samsung' || platform === 'inapp') return ['Swipe down from the top of the screen and turn on Location (the pin icon).', 'Come back here and tap Try again.'];
  return ['Turn on location for this computer in system settings, then tap Try again.'];
}

/** What went wrong with the location, in plain words. `error` is getLocation()'s error, or undefined if the
 * location came through but the server still said location was needed / too far. */
export function locationProblem(error, code) {
  const platform = cameraPlatform();
  if (platform === 'inapp') return { kind: 'inapp', title: 'Open this page in your browser', steps: siteLocationSteps(platform) };
  if (code === 'too_far' || code === 'TOO_FAR') return { kind: 'far', title: 'You don’t seem to be at the gym', steps: ['Scan from inside the gym.', 'Already inside? Step near a window or the door for a few seconds so GPS can find you, then try again.', 'Still not working? Ask the front desk to check you in.'] };
  if (error === 'denied') return { kind: 'blocked', title: 'Location is blocked for this site', steps: siteLocationSteps(platform) };
  if (error === 'unsupported' || (typeof window !== 'undefined' && !window.isSecureContext)) return { kind: 'unsupported', title: 'Location isn’t available here', steps: [`Open https://${SITE} in Chrome or Safari and scan again.`] };
  if (error === 'unavailable' || error === 'timeout') return { kind: 'off', title: error === 'timeout' ? 'Couldn’t find your location in time' : 'Your phone’s location is off', steps: [...phoneLocationSteps(platform), 'Weak signal indoors? Step near a window or the door and try again.'] };
  return { kind: 'ask', title: 'Turn on location', steps: ['Tap Allow location below. When the phone asks, choose Allow.', ...siteLocationSteps(platform).slice(0, 2)] };
}
