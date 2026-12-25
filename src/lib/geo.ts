export const CITY_CENTRES: Record<string, { lat: number; lng: number; area: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, area: 'MG Road, Bengaluru' },
  Mumbai: { lat: 19.076, lng: 72.8777, area: 'Bandra Kurla Complex, Mumbai' },
  Delhi: { lat: 28.6139, lng: 77.209, area: 'Connaught Place, New Delhi' },
  Hyderabad: { lat: 17.385, lng: 78.4867, area: 'Abids, Hyderabad' },
  Chennai: { lat: 13.0827, lng: 80.2707, area: 'Egmore, Chennai' },
  Pune: { lat: 18.5204, lng: 73.8567, area: 'Shivajinagar, Pune' },
};
export const CITIES = Object.keys(CITY_CENTRES);

const ALIASES: Record<string, string> = { bangalore: 'Bengaluru', bengaluru: 'Bengaluru', bombay: 'Mumbai', mumbai: 'Mumbai', delhi: 'Delhi', 'new delhi': 'Delhi', hyderabad: 'Hyderabad', chennai: 'Chennai', madras: 'Chennai', pune: 'Pune' };
export function normaliseCity(c: string | undefined | null): string | null {
  if (!c) return null;
  return ALIASES[c.trim().toLowerCase()] ?? null;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** The city a map position belongs to, or null when it is outside every city Twiggy delivers in. */
export const CITY_RADIUS_KM = 25;
export function cityAt(p: { lat: number; lng: number }): string | null {
  const [city, km] = CITIES.map((c) => [c, haversineKm(p, CITY_CENTRES[c])] as const).sort((a, b) => a[1] - b[1])[0];
  return km <= CITY_RADIUS_KM ? city : null;
}

/** Riders average 25 km/h in city traffic (2.4 min per km) plus 4 minutes for pickup and handover. */
export const DELIVERY_RADIUS_KM = 15;
export function travelMinutes(km: number) {
  return Math.round(4 + km * 2.4);
}
/** Delivery ETA = prep time + distance-based travel time. */
export function etaMinutes(prepMinutes: number, km: number) {
  return prepMinutes + travelMinutes(km);
}
export function deliveryFee(km: number) {
  return Math.min(60, 20 + Math.round(km * 4));
}
