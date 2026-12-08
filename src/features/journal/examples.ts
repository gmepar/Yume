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
    transcript: 'I was walking through a pine grove when I found a little wooden door. I could see morning light on the other side. I wanted to open it, but I stayed where I was a little longer.',
    analysis: {
      detected_language: 'en',
      title: 'A door in the pines',
      summary: 'A small wooden door stood among the pines with sunlight glowing on the other side. You paused at the threshold, curious about what you might find.',
      mood_score: 6,
      emotions: ['curiosity', 'unease'],
      symbols: ['forest', 'door', 'light'],
      map_biome: 'Forest',
      psychological_analysis: {
        core_theme: 'Taking your time at a threshold',
        interpretation: 'The light beyond the door may echo a change that feels inviting, even while part of you wants more time. Your pause could be a way to notice what you need before taking the next step.',
        reflection_prompt: 'What would help you feel ready to open a door you have been waiting at?',
      },
      folklore_analysis: {
        omen_type: 'Transformative',
        traditional_meaning: 'Dream books often read a door as a threshold between one stage of life and another. Light beyond it can symbolize hope or guidance.',
        cultural_note: 'In many folk tales, crossing a threshold is what sets a new story in motion.',
      },
      art_prompt: `${woodcutStyle} A small wooden door standing among pines with dawn light through the frame.`,
    },
  },
];
