// A picture for every dish. Real photos only where the photo shows that dish; otherwise a plain illustration, so nobody orders idli and expects dosa.
const PHOTOS: [RegExp, string][] = [
  [/dosa/i, '/img/dosa.jpg'], [/biryani/i, '/img/biryani.jpg'], [/thali/i, '/img/thali.jpg'],
];
const EMOJI: [RegExp, string, string][] = [
  [/noodles|manchurian/i, '🍜', '#FFE7DC'], [/rice|khichdi|upma/i, '🍚', '#FFF3D6'], [/salad|bowl|sprouts/i, '🥗', '#E7F5DF'],
  [/brownie/i, '🍫', '#F3E4DA'], [/gulab/i, '🍯', '#FFE3C2'], [/rasmalai/i, '🥛', '#E9F1F8'], [/custard/i, '🍮', '#FFEAD9'], [/chikki/i, '🥜', '#F7E8D0'],
  [/prawn/i, '🍤', '#FFE4DA'], [/crab/i, '🦀', '#FFDFD6'], [/fish/i, '🐟', '#DDF0F7'],
  [/chicken|mutton|rogan/i, '🍗', '#FFE6D2'], [/egg/i, '🍳', '#FFF1CC'], [/roll/i, '🌯', '#FBEBCF'],
  [/pav bhaji/i, '🍛', '#FFE4CC'], [/pav|dabeli/i, '🍔', '#FFE9CF'], [/paratha|bhature/i, '🫓', '#FBEBCF'], [/vada|idli/i, '🥘', '#F6EEDD'],
  [/puri|bhel/i, '🥙', '#FFF0CF'], [/paneer|dal/i, '🍲', '#FFE8D6'],
];
export function dishArt(name: string): { photo?: string; emoji: string; bg: string } {
  const photo = PHOTOS.find(([re]) => re.test(name))?.[1];
  const [, emoji, bg] = EMOJI.find(([re]) => re.test(name)) ?? [null, '🍽️', '#F3EFE9'];
  return { photo, emoji, bg };
}
