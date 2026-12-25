'use client';
// Browser permissions. Location is only read when the user taps the button, and only sent to Twiggy when they save.
import { useEffect, useState } from 'react';

const BLOCKED = 'Location is blocked for Twiggy. Allow it in your browser settings, or type your address instead.';

export function askLocation(): Promise<{ lat: number; lng: number } | { error: string }> {
  return new Promise((done) => {
    if (!('geolocation' in navigator)) { done({ error: "This browser can't share a location. Type your address instead." }); return; }
    navigator.geolocation.getCurrentPosition(
      // Four decimals is about 11 metres: enough for a delivery, and no more precise than needed.
      (p) => done({ lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4) }),
      (e) => done({ error: e.code === e.PERMISSION_DENIED ? BLOCKED : "Couldn't find you. Check that location is on, try again, or type your address." }),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  });
}

export type Permission = 'granted' | 'denied' | 'prompt' | 'unknown';
/** Follows a permission, also when it is changed in the browser's own settings. */
export function usePermission(name: 'geolocation' | 'microphone'): Permission {
  const [state, setState] = useState<Permission>('unknown');
  useEffect(() => {
    let status: PermissionStatus | undefined;
    let gone = false;
    const read = () => { if (status && !gone) setState(status.state); };
    // Some browsers don't know every name and throw.
    Promise.resolve().then(() => navigator.permissions.query({ name: name as PermissionName })).then((s) => { status = s; read(); s.addEventListener('change', read); }).catch(() => {});
    return () => { gone = true; status?.removeEventListener('change', read); };
  }, [name]);
  return state;
}
