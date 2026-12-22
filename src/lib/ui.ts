// Dish colours follow the landing page "rooms". Photos are CC0 from the WordPress Photo Directory.
export const CUISINE_STYLE: Record<string, { bg: string; ink: string; photo?: string }> = {
  'South Indian': { bg: '#f6b81c', ink: '#2a1606', photo: '/img/dosa.jpg' },
  Biryani: { bg: '#c8361c', ink: '#fff1dc', photo: '/img/biryani.jpg' },
  'North Indian': { bg: '#9fe0c0', ink: '#0f3b2c', photo: '/img/paneer.jpg' },
  Healthy: { bg: '#b9e769', ink: '#1f3a0c', photo: '/img/thali.jpg' },
  Desserts: { bg: '#ff9db0', ink: '#4a0f22' },
  Chinese: { bg: '#ff6a4d', ink: '#2a0d06' },
  Seafood: { bg: '#8fd3f4', ink: '#0b2a3a' },
  'Street Food': { bg: '#ffd27a', ink: '#3a2205', photo: '/img/chai.jpg' },
};
export function dishPhoto(name: string, cuisine?: string) {
  const n = name.toLowerCase();
  if (n.includes('thali')) return '/img/thali.jpg';
  if (n.includes('dosa') || n.includes('idli') || n.includes('vada') || n.includes('upma')) return '/img/dosa.jpg';
  if (n.includes('biryani')) return '/img/biryani.jpg';
  if (n.includes('paneer') || n.includes('tikka')) return '/img/paneer.jpg';
  return cuisine ? CUISINE_STYLE[cuisine]?.photo : undefined;
}
export const styleFor = (cuisine?: string) => CUISINE_STYLE[cuisine ?? ''] ?? { bg: '#fff4e4', ink: '#1d120b' };
export const inr = (n: number) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;
