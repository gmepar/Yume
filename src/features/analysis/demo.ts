import { dreamArtStyle, type DreamAnalysis } from '../../../supabase/functions/_shared/analysis';

export const sampleDreamFragments = [
  'I walked along the shore under a pale moon. A single red lantern floated out over the water.',
  'I felt curious and calm, like the lantern knew where it was going.',
  'I remember the vermilion light reflecting in the water just before I woke up.',
] as const;

const demoSymbols = [
  { pattern: /\b(water|sea|ocean|river)\b/i, slug: 'water', label: 'water', biome: 'Ocean' },
  { pattern: /\b(forest|trees|woods)\b/i, slug: 'forest', label: 'a forest', biome: 'Forest' },
  { pattern: /\b(city|street|buildings)\b/i, slug: 'city', label: 'a city', biome: 'City' },
  { pattern: /\b(fly|flying|sky|clouds)\b/i, slug: 'flying', label: 'the sky', biome: 'Sky' },
  { pattern: /\b(maze|labyrinth|corridor)\b/i, slug: 'labyrinth', label: 'a winding passage', biome: 'Labyrinth' },
  { pattern: /\b(lantern|lamp)\b/i, slug: 'lantern', label: 'a lantern', biome: 'Void' },
  { pattern: /\b(moon|moonlight)\b/i, slug: 'moon', label: 'moonlight', biome: 'Sky' },
  { pattern: /\b(tooth|teeth)\b/i, slug: 'teeth', label: 'teeth', biome: 'Void' },
] as const;

function typedDemoAnalysis(transcript: string): DreamAnalysis {
  const matches = demoSymbols.filter(({ pattern }) => pattern.test(transcript));
  const image = matches[0]?.label;
  const symbols = matches.map(({ slug }) => slug);

  return {
    detected_language: 'en',
    title: 'A Dream Fragment',
    summary: image
      ? `You remembered ${image} from the dream. Return to your note and notice which details still feel vivid.`
      : 'You saved a fragment of the dream. Return to your note and notice which details still feel vivid.',
    emotions: [],
    symbols,
    mood_score: 5,
    map_biome: matches[0]?.biome ?? 'Void',
    psychological_analysis: {
      core_theme: 'Dream recall',
      interpretation: 'Your notes hold the details you remembered on waking. Notice whether any image carries a strong feeling when you read them again.',
      reflection_prompt: 'What feeling stayed with you after this dream?',
    },
    folklore_analysis: {
      omen_type: 'Neutral',
      traditional_meaning: 'In folk dream books, a single image can carry several meanings depending on the setting.',
      cultural_note: 'Dream-book associations vary across communities.',
    },
    art_prompt: `${dreamArtStyle}. Render a quiet dream scene ${symbols.length ? `with these motifs: ${symbols.join(', ')}` : 'with abstract charcoal brushwork'}.`,
  };
}

export function getDemoAnalysis(transcript: string): DreamAnalysis {
  if (!transcript.includes(sampleDreamFragments[0])) return typedDemoAnalysis(transcript);

  return {
    detected_language: 'en',
    title: 'The Lantern on the Water',
    summary: 'A red lantern floated across quiet water as you walked under a pale moon. The scene left you calm and curious.',
    mood_score: 8,
    emotions: ['calm', 'curious'],
    symbols: ['water', 'lantern', 'moon'],
    map_biome: 'Ocean',
    psychological_analysis: {
      core_theme: 'Letting things unfold',
      interpretation: 'Following a light from the shore might reflect a recent moment of curiosity without pressure to act. The calm in the dream is a good place to start exploring that feeling.',
      reflection_prompt: 'Where in your waking life would it feel good to let something unfold in its own time?',
    },
    folklore_analysis: {
      omen_type: 'Positive',
      traditional_meaning: 'In some folk dream books, clear and quiet water is associated with peace. The lantern adds an image of direction in the dark.',
      cultural_note: 'Folk dream interpretations vary by community and treat symbols as possibilities.',
    },
    art_prompt: `${dreamArtStyle}. An unlit shoreline under a pale moon, with a red paper lantern floating out over still water.`,
  };
}
