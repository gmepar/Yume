import type { ImageSourcePropType } from 'react-native';
import type { DreamEntry } from '../../store/useYumeStore';

function sampleDate(daysAgo: number): Pick<DreamEntry, 'createdAt' | 'localDate'> {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(6, 45, 0, 0);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return {
    createdAt: date.toISOString(),
    localDate: `${date.getFullYear()}-${month}-${day}`,
  };
}

const woodcutStyle = 'Minimalist Japanese Ukiyo-e woodblock print and Sumi-e ink wash on dark twilight parchment, muted indigo, warm cream, and a subtle vermilion accent, serene surreal composition, strictly no text.';

export const moonlitRiverArtwork: ImageSourcePropType = require('./assets/moonlit-river.jpg');

export const exampleArtwork: Partial<Record<string, ImageSourcePropType>> = {
  'sample-moonlit-river': moonlitRiverArtwork,
};

export const exampleEntries: DreamEntry[] = [
  {
    id: 'sample-moonlit-river',
    ...sampleDate(1),
    demo: true,
    status: 'complete',
    language: 'en',
    transcript: 'I was in a small boat on a river at night. There was a lantern swinging next to me, and the moon was so big I could see it in the water. I thought I was supposed to get to the other bank, but I felt peaceful when I stopped trying to steer.',
    analysis: {
      detected_language: 'en',
      title: 'A lantern on still water',
      summary: 'A small boat drifted under a wide moon. When you let go of the oar, the river felt calm.',
      mood_score: 8,
      emotions: ['peaceful', 'curious'],
      symbols: ['water', 'lantern', 'moon'],
      map_biome: 'Ocean',
      psychological_analysis: {
        core_theme: 'Letting go of the need to steer',
        interpretation: 'The shift from looking for the far bank to noticing the water may reflect a feeling you know from waking life. Where you expected to need a plan, you found that a pause was enough.',
        reflection_prompt: 'Where would it feel safe to stop steering for a moment?',
      },
      folklore_analysis: {
        omen_type: 'Positive',
        traditional_meaning: 'Traditional dream books often read clear, calm water as an image of ease. A lantern in the dark can suggest guidance for a journey.',
        cultural_note: 'In Japanese stories about night journeys, a light can mark the way home.',
      },
      art_prompt: `${woodcutStyle} A lantern boat on still water beneath a large reflected moon.`,
    },
  },
  {
    id: 'sample-morning-check-in',
    ...sampleDate(2),
    demo: true,
    status: 'check-in',
  },
  {
    id: 'sample-door-in-pines',
    ...sampleDate(3),
    demo: true,
    status: 'complete',
    language: 'ka',
    transcript: 'ფიჭვნარში მივდიოდი, როცა პატარა ხის კარი დავინახე. კარის იქით დილის შუქი ჩანდა, მაგრამ გაღება ვერ გავბედე. მეშინოდა და თან ძალიან მაინტერესებდა, რა იყო იქ.',
    analysis: {
      detected_language: 'ka',
      title: 'კარი ფიჭვნარში',
      summary: 'ფიჭვნარში პატარა ხის კარი იპოვე, რომლის მიღმაც დილის შუქი ჩანდა. ცნობისმოყვარეობისა და შიშის მიუხედავად, კართან შეჩერდი.',
      mood_score: 6,
      emotions: ['ცნობისმოყვარეობა', 'შიში'],
      symbols: ['forest', 'door', 'light'],
      map_biome: 'Forest',
      psychological_analysis: {
        core_theme: 'ნაბიჯი უცნობისკენ',
        interpretation: 'კართან შეჩერება შეიძლება იმ განცდას ასახავდეს, როცა ცვლილება ერთდროულად გიზიდავს და გაშინებს. სიზმარში კარის მიღმა შუქი ჩანს, ამიტომ უცნობ გარემოს იმედიც ახლავს.',
        reflection_prompt: 'რომელი ცვლილება გიზიდავს ახლა და რა დაგეხმარებოდა პირველი ნაბიჯის გადადგმაში?',
      },
      folklore_analysis: {
        omen_type: 'Transformative',
        traditional_meaning: 'სიზმრის ტრადიციულ ახსნებში კარი ხშირად ახალი გზის ან ცხოვრების ახალი ეტაპის სიმბოლოა. მის მიღმა დანახული შუქი იმედის ნიშნად იკითხება.',
        cultural_note: 'ხალხურ ზღაპრებში ზღურბლის გადალახვას ხშირად ახალი ამბის დასაწყისი მოჰყვება.',
      },
      art_prompt: `${woodcutStyle} A small wooden door standing among pines with dawn light through the frame.`,
    },
  },
];
