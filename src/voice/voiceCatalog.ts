import type { Voice } from 'expo-speech';

export type VoiceGender = 'Female' | 'Male';
export type VoiceFilter = 'All' | VoiceGender;
export type VoiceChoice = {
  id: string;
  label: string;
  gender?: VoiceGender;
  language: 'English';
  accent?: string;
  natural: boolean;
  device: Voice;
  offline?: Voice;
};

export const cloudVoiceId = 'yume:cloud';
const limit = 12;
const accents = new Map(Object.entries({
  us: 'US', gb: 'UK', uk: 'UK', au: 'Australian', in: 'Indian', ie: 'Irish', ca: 'Canadian',
  nz: 'New Zealand', za: 'South African', ng: 'Nigerian', sg: 'Singaporean', ph: 'Filipino',
}));

// Yume names are display aliases. Match the complete locale and signature, never
// a fragment of an unknown ID. Device voice tables: RT-Voice PRO, pp. 42–43.
// https://www.crosstales.com/media/data/assets/rtvoice/RTVoice-doc.pdf#page=42
// The af[a-d] Australian aliases are from Yume's supplied voice list.
type Profile = readonly [name: string, gender: VoiceGender];
const google = new Map<string, Profile>([
  ['us-tpf', ['Clara', 'Female']], ['gb-rjs', ['Oliver', 'Male']],
  ['us-sfg', ['Maya', 'Female']], ['us-tpd', ['Liam', 'Male']],
  ['gb-gba', ['Sophie', 'Female']], ['au-aua', ['Chloe', 'Female']],
  ['in-ena', ['Aria', 'Female']], ['us-iom', ['Noah', 'Male']],
  ['gb-gbb', ['Ethan', 'Male']], ['in-end', ['Dev', 'Male']],
  ['au-aub', ['Hugo', 'Male']], ['us-tpc', ['Elena', 'Female']],
  ['us-iob', ['Iris', 'Female']], ['us-iog', ['June', 'Female']],
  ['us-iol', ['Leo', 'Male']], ['gb-gbc', ['Rose', 'Female']],
  ['gb-gbg', ['Isla', 'Female']], ['gb-fis', ['Ada', 'Female']],
  ['gb-gbd', ['Oscar', 'Male']], ['au-auc', ['Ellie', 'Female']],
  ['au-aud', ['Finn', 'Male']], ['au-afh', ['Grace', 'Female']],
  ['au-afa', ['Ruby', 'Female']], ['au-afb', ['Jack', 'Male']],
  ['au-afc', ['Zoe', 'Female']], ['au-afd', ['Henry', 'Male']],
  ['in-enc', ['Priya', 'Female']], ['in-ene', ['Ravi', 'Male']],
  ['in-ahp', ['Anya', 'Female']], ['in-cxx', ['Mira', 'Female']],
]);
const morningOrder = [...google.keys()];

// Only recognized Apple voices in the matching locale can supply a name.
// A Siri voice number on its own carries no gender information.
const apple = new Map<string, Profile>([
  ['us-samantha', ['Samantha', 'Female']], ['us-ava', ['Ava', 'Female']],
  ['us-allison', ['Allison', 'Female']], ['us-nicky', ['Nicky', 'Female']],
  ['us-aaron', ['Aaron', 'Male']], ['us-alex', ['Alex', 'Male']],
  ['us-tom', ['Tom', 'Male']], ['us-evan', ['Evan', 'Male']],
  ['gb-daniel', ['Daniel', 'Male']], ['gb-arthur', ['Arthur', 'Male']],
  ['gb-serena', ['Serena', 'Female']], ['gb-martha', ['Martha', 'Female']],
  ['gb-kate', ['Kate', 'Female']], ['au-karen', ['Karen', 'Female']],
  ['au-catherine', ['Catherine', 'Female']], ['au-gordon', ['Gordon', 'Male']],
  ['au-lee', ['Lee', 'Male']], ['ie-moira', ['Moira', 'Female']],
  ['in-veena', ['Veena', 'Female']], ['in-rishi', ['Rishi', 'Male']],
]);
const siriLabels = new Map(Object.entries({
  'us-female': 'Nicky', 'us-male': 'Aaron', 'gb-female': 'Martha', 'gb-male': 'Arthur',
  'au-female': 'Catherine', 'au-male': 'Gordon', 'ie-female': 'Maeve', 'ie-male': 'Owen',
  'ca-female': 'Claire', 'ca-male': 'Theo', 'in-female': 'Dia', 'in-male': 'Arun',
}));

function signature(id: string) {
  return id.toLowerCase().replace(/_/g, '-').replace(/-(local|network)$/, '')
    .replace(/^(com\.apple\.voice\.)(?:compact|enhanced|premium)\./, '$1')
    .replace(/^(com\.apple\.ttsbundle\..+)-(compact|premium|enhanced)$/, '$1');
}

function describe(device: Voice) {
  const key = signature(device.identifier);
  const locale = device.language.toLowerCase().replace(/_/g, '-');
  const android = /^en-([a-z]{2})-x-([a-z]{3})$/.exec(key);
  const region = android?.[1] ?? /^en-(?:[a-z]{4}-)?([a-z]{2})(?:-|$)/.exec(locale)?.[1];
  const code = android ? android[1] + '-' + android[2] : '';
  const googleVoice = google.get(code);
  const siri = /^com\.apple\.ttsbundle\.siri-(female|male)-en-([a-z]{2})$/.exec(key);
  const appleId = /^com\.apple\.(?:voice\.en-([a-z]{2})|ttsbundle|speech\.voice)\.([a-z]+)$/.exec(key);
  const named = appleId && (!appleId[1] || appleId[1] === region) ? apple.get(region + '-' + appleId[2]) : undefined;
  const profile = googleVoice ?? named;
  const siriGender = siri && siri[2] === region ? (siri[1] === 'female' ? 'Female' : 'Male') : undefined;
  const gender = profile?.[1] ?? siriGender;
  const name = profile?.[0] ?? (siriGender ? siriLabels.get(region + '-' + siriGender.toLowerCase()) : undefined);
  const features = (device.identifier + ' ' + device.name).toLowerCase();
  const network = /(?:^|[-._\s])(?:network|online)(?:$|[-._\s])/.test(features);
  const premium = /premium|neural/.test(features);
  const enhanced = device.quality === 'Enhanced' || /enhanced/.test(features);
  const basic = /pico|e[-_ ]?speak|robot|fallback|legacy|[-_]language\b|#(?:fe)?male|low[-_ ]?quality/.test(features)
    || (/samsung|com\.smt|compact/.test(features) && !premium)
    || /^(?:default|en(?:[-_][a-z]{2})?)$/i.test(device.identifier);
  const natural = !basic && Boolean(googleVoice || network || premium || enhanced || siri || key.startsWith('com.apple.siri.'));
  const quality = (natural ? 100 : 0) + (basic ? 0 : 10) + (network ? 8 : 0) + (premium ? 6 : 0) + (enhanced ? 4 : 0);
  return { key, device, quality, natural, network, gender, name, accent: accents.get(region ?? ''),
    order: googleVoice ? morningOrder.indexOf(code) : morningOrder.length };
}

export function buildVoiceCatalog(voices: readonly Voice[], savedId?: string | null): VoiceChoice[] {
  if (!Array.isArray(voices)) return [];
  const ranked = voices.filter((voice) =>
    typeof voice?.identifier === 'string' && voice.identifier.trim() && typeof voice.name === 'string'
    && typeof voice.language === 'string' && /^en(?:[-_]|$)/i.test(voice.language))
    .map(describe)
    .sort((a, b) => b.quality - a.quality || a.device.identifier.localeCompare(b.device.identifier));

  // Keep an offline twin for real calls without duplicating the picker row.
  const groups = new Map<string, ReturnType<typeof describe> & { offline?: Voice }>();
  for (const candidate of ranked) {
    if (!groups.has(candidate.key)) groups.set(candidate.key, candidate);
    const group = groups.get(candidate.key)!;
    if (!candidate.network && !group.offline) group.offline = candidate.device;
  }
  const all = [...groups.values()];
  const natural = all.filter(item => item.natural);
  const verified = natural.filter(item => item.gender);
  const pool = verified.length >= 4 ? verified : natural.length ? natural : all;
  pool.sort((a, b) => Number(!!b.gender) - Number(!!a.gender)
    || b.quality - a.quality || a.order - b.order || a.key.localeCompare(b.key));

  const visible = pool.slice(0, limit);
  const savedKey = savedId && signature(savedId);
  const saved = savedKey && pool.find(item => item.key === savedKey);
  if (saved && !visible.includes(saved)) visible[limit - 1] = saved;
  // Older iOS releases can expose the same label under two different IDs.
  const usedNames = new Set<string>();
  let unnamed = 0;
  return visible.map(item => {
    const label = item.name && !usedNames.has(item.name) ? item.name : 'Voice ' + ++unnamed;
    usedNames.add(label);
    return {
      id: item.device.identifier, device: item.device, offline: item.offline, label,
      gender: item.gender, language: 'English', accent: item.accent, natural: item.natural,
    };
  });
}

export function resolveVoice(choices: VoiceChoice[], id?: string | null) {
  const key = id ? signature(id) : undefined;
  return choices.find(item => signature(item.id) === key) ?? choices[0];
}

export function filterVoices(choices: VoiceChoice[], filter: VoiceFilter) {
  return filter === 'All' ? choices : choices.filter(item => item.gender === filter);
}

export function formatVoice({ label, gender, language, accent }: VoiceChoice) {
  return {
    title: gender ? label + ' · ' + gender : label,
    subtitle: accent ? language + ' · ' + accent + ' Accent' : language,
  };
}
