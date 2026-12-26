// Hindi script to the Hinglish the rest of Genie understands. No imports: the browser uses isHinglish too.
export const HINGLISH = /\b(kuch|kya|hai|karo|kar do|chahiye|jaldi|teekha|tikha|mein|ke under|ke andar|se kam|wala|wali|bhai|yaar|haan|nahi|aur|bhi|khana|meetha|phir se|dobara|ruko|accha|achha|thoda|bahut|kam|kaunsa|batao)\b/;
export const isHinglish = (s: string) => HINGLISH.test(s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' '));

/** Dishes people say in Hindi. Also given to the speech service, so it knows to expect them. */
export const HINDI_DISHES: Record<string, string> = {
  'आलू पराठा': 'aloo paratha', 'भेल पूरी': 'bhel puri', 'बटर चिकन': 'butter chicken', 'चिली पनीर': 'chilli paneer', 'छोले भटूरे': 'chole bhature',
  'दाबेली': 'dabeli', 'दाल मखनी': 'dal makhani', 'गुलाब जामुन': 'gulab jamun', 'हैदराबादी': 'hyderabadi', 'बिरयानी': 'biryani', 'इडली सांभर': 'idli sambar',
  'जीरा राइस': 'jeera rice', 'कढ़ाई पनीर': 'kadai paneer', 'मसाला डोसा': 'masala dosa', 'मेदू वड़ा': 'medu vada', 'खिचड़ी': 'khichdi', 'पनीर टिक्का': 'paneer tikka',
  'पनीर बटर मसाला': 'paneer butter masala', 'पानी पूरी': 'pani puri', 'पाव भाजी': 'pav bhaji', 'चिक्की': 'chikki', 'रसमलाई': 'rasmalai', 'उपमा': 'upma',
  'रोगन जोश': 'rogan josh', 'वड़ा पाव': 'vada pav', 'हक्का नूडल्स': 'hakka noodles', 'मंचूरियन': 'manchurian', 'थाली': 'thali', 'सोन पापड़ी': 'soan papdi',
};
const WORDS: Record<string, string> = {
  'हां': 'haan', 'हा': 'haan', 'जी': 'ji', 'नहीं': 'nahi', 'नही': 'nahi', 'मत': 'mat', 'रुको': 'ruko', 'ठीक': 'theek', 'है': 'hai', 'हैं': 'hai', 'कर': 'kar', 'दो': 'do', 'करो': 'karo', 'दीजिए': 'do',
  'ऑर्डर': 'order', 'ओर्डर': 'order', 'कैंसल': 'cancel', 'कैंसिल': 'cancel', 'ट्रैक': 'track', 'कुछ': 'kuch', 'तीखा': 'teekha', 'तीखी': 'teekha', 'चटपटा': 'chatpata', 'मीठा': 'meetha', 'मीठी': 'meetha', 'मिठाई': 'mithai',
  'हल्का': 'halka', 'सस्ता': 'sasta', 'चाहिए': 'chahiye', 'चाहिये': 'chahiye', 'जल्दी': 'jaldi', 'अभी': 'abhi', 'के': 'ke', 'अंदर': 'andar', 'अन्दर': 'andar', 'से': 'se', 'कम': 'kam', 'तक': 'tak', 'बिना': 'bina',
  'और': 'aur', 'या': 'ya', 'में': 'mein', 'मुझे': 'mujhe', 'मेरा': 'mera', 'खाना': 'khana', 'बहुत': 'bahut', 'थोड़ा': 'thoda', 'ज्यादा': 'zyada', 'एक': 'ek', 'तीन': 'teen', 'चार': 'char', 'पांच': 'paanch', 'छह': 'chhe', 'छे': 'chhe', 'सात': 'saat', 'आठ': 'aath', 'नौ': 'nau', 'दस': 'das',
  'सौ': 'sau', 'ढाई': 'dhai', 'डेढ़': 'dedh', 'पचास': 'pachas', 'रुपये': 'rupees', 'रुपए': 'rupees', 'रूपये': 'rupees', 'मिनट': 'minute', 'वाला': 'wala', 'वाली': 'wali', 'दोबारा': 'dobara', 'फिर': 'phir', 'कहां': 'kahan', 'कब': 'kab', 'आएगा': 'aayega',
  'एलर्जी': 'allergy', 'मूंगफली': 'peanut', 'दूध': 'milk', 'अंडा': 'egg', 'अंडे': 'egg', 'काजू': 'kaju', 'बादाम': 'badam', 'झींगा': 'prawn', 'गेहूं': 'wheat', 'सोया': 'soy', 'डेयरी': 'dairy', 'ग्लूटेन': 'gluten',
  'वेज': 'veg', 'नॉनवेज': 'nonveg', 'नॉन': 'non', 'शाकाहारी': 'shakahari', 'जैन': 'jain', 'चिकन': 'chicken', 'मटन': 'mutton', 'मछली': 'fish', 'पनीर': 'paneer', 'बटर': 'butter', 'मसाला': 'masala', 'डोसा': 'dosa', 'दाल': 'dal', 'राइस': 'rice', 'चावल': 'rice', 'नान': 'naan', 'इडली': 'idli', 'वड़ा': 'vada', 'पाव': 'pav', 'पूरी': 'puri', 'छोले': 'chole', 'नूडल्स': 'noodles', 'सलाद': 'salad', 'स्नैक्स': 'snacks', 'नाश्ता': 'nashta', 'लंच': 'lunch', 'डिनर': 'dinner', 'चाय': 'chai',
};
const plain = (s: string) => s.normalize('NFD').replace(/\u093C/g, '').replace(/\u0901/g, '\u0902');
const table = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => [plain(k), v] as const);
const PHRASES = table(HINDI_DISHES).sort((a, b) => b[0].length - a[0].length);
const LOOKUP = new Map([...table(WORDS), ...PHRASES.flatMap(([k, v]) => { const a = k.split(' '); const b = v.split(' '); return a.length === b.length ? a.map((x, i) => [x, b[i]] as const) : []; })]);

const CONS: Record<string, string> = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l' };
const VOW: Record<string, string> = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऋ: 'ri' };
const SIGN: Record<string, string> = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ृ': 'ri' };
/** Words we don't know are spelled out by sound, close enough for the model to read. */
function bySound(w: string) {
  let out = '';
  const c = [...w];
  for (let i = 0; i < c.length; i++) {
    const next = c[i + 1];
    if (CONS[c[i]]) out += CONS[c[i]] + (next === undefined || SIGN[next] || next === '्' ? '' : 'a');
    else out += VOW[c[i]] ?? SIGN[c[i]] ?? (c[i] === '\u0902' ? 'n' : '');
  }
  return out;
}
const HUNDREDS: Record<string, number> = { ek: 1, dedh: 1.5, do: 2, dhai: 2.5, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9 };

/** "कुछ तीखा ढाई सौ के अंदर" becomes "kuch teekha 250 ke andar". English and Hinglish pass through, apart from spoken amounts. */
export function toLatin(text: string): string {
  let s = text;
  if (/[\u0900-\u097F]/.test(s)) {
    s = plain(s).replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).replace(/।/g, '.');
    for (const [k, v] of PHRASES) s = s.replaceAll(k, ` ${v} `);
    s = s.replace(/[\u0900-\u097F]+/g, (w) => ` ${LOOKUP.get(w) ?? bySound(w)} `).replace(/ +([.,!?])/g, '$1').replace(/ +/g, ' ').trim();
  }
  return s
    .replace(/\b(ek|dedh|do|dhai|teen|chaar|char|paanch|panch|chhe|saat|aath|nau|[1-9]) sau( pachas)?\b/gi, (_, n: string, half) => String((HUNDREDS[n.toLowerCase()] ?? +n) * 100 + (half ? 50 : 0)))
    // The speech service writes a spoken "two fifty rupees" as "2 50 rupees".
    .replace(/\b([1-9]) ([1-9]0)(?=\s*(?:rupees?|rs|₹|bucks|ke andar|ke under|se kam|tak)\b)/gi, '$1$2');
}
