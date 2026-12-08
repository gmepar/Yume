export const dreamBiomes = ['Ocean', 'Forest', 'City', 'Sky', 'Labyrinth', 'Void'] as const;
export const dreamOmens = ['Positive', 'Warning', 'Neutral', 'Transformative'] as const;

export type DreamBiome = (typeof dreamBiomes)[number];
export type DreamOmen = (typeof dreamOmens)[number];
export type DreamPersona = 'zen' | 'baku';
export type DreamDialogueTurn = { role: 'user' | 'assistant'; text: string };

export type DreamAnalysis = {
  detected_language: string;
  title: string;
  summary: string;
  mood_score: number;
  emotions: string[];
  symbols: string[];
  map_biome: DreamBiome;
  psychological_analysis: {
    core_theme: string;
    interpretation: string;
    reflection_prompt: string;
  };
  folklore_analysis: {
    omen_type: DreamOmen;
    traditional_meaning: string;
    cultural_note: string;
  };
  art_prompt: string;
};

export const dreamArtStyle = 'Minimalist Japanese Ukiyo-e woodblock print and Sumi-e ink wash on dark twilight parchment, muted indigo, warm cream, and a subtle vermilion accent, serene surreal composition, strictly no text';
export const dreamArtBucket = 'dream-art';
export const dreamAudioBucket = 'dream-audio';
export const maxAudioBytes = 8 * 1024 * 1024;

export const audioTypes = {
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  mp4: 'audio/mp4',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
} as const;

const languagePattern = '^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$';
const slugPattern = '^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$';
const asciiPattern = '^[ -~]+$';

function closedObject<T extends Record<string, unknown>>(properties: T) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

const nonempty = { type: 'string', pattern: '\\S' };
const languageSchema = { type: 'string', pattern: languagePattern };
const psychologySchema = closedObject({
  core_theme: nonempty,
  interpretation: nonempty,
  reflection_prompt: nonempty,
});
const folkloreSchema = closedObject({
  omen_type: { type: 'string', enum: dreamOmens },
  traditional_meaning: nonempty,
  cultural_note: nonempty,
});

export const analysisSchema = closedObject({
  detected_language: languageSchema,
  title: nonempty,
  summary: nonempty,
  mood_score: { type: 'integer', minimum: 1, maximum: 10 },
  emotions: { type: 'array', items: nonempty, maxItems: 8 },
  symbols: { type: 'array', items: { type: 'string', pattern: slugPattern }, maxItems: 12 },
  map_biome: { type: 'string', enum: dreamBiomes },
  psychological_analysis: psychologySchema,
  folklore_analysis: folkloreSchema,
  art_prompt: { type: 'string', pattern: asciiPattern },
} satisfies Record<keyof DreamAnalysis, unknown>);

export const dialogueSchema = closedObject({ message: nonempty, language: languageSchema });

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isLanguageCode(value: unknown): value is string {
  return typeof value === 'string' && new RegExp(languagePattern).test(value);
}

function hasOnlyKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).length === keys.length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

function isTextList(value: unknown, maxLength: number, pattern?: string): value is string[] {
  return Array.isArray(value) && value.length <= maxLength && value.every((item: unknown) =>
    isText(item) && (!pattern || new RegExp(pattern).test(item)));
}

export function parseDreamAnalysis(value: unknown): DreamAnalysis {
  if (!hasOnlyKeys(value, analysisSchema.required)) {
    throw new Error('Dream analysis has an unexpected format.');
  }

  const psychology = value.psychological_analysis;
  const folklore = value.folklore_analysis;
  if (!isLanguageCode(value.detected_language) || !isText(value.title) || !isText(value.summary) ||
    typeof value.mood_score !== 'number' || !Number.isInteger(value.mood_score) ||
    value.mood_score < 1 || value.mood_score > 10 ||
    !isTextList(value.emotions, 8) || !isTextList(value.symbols, 12, slugPattern) ||
    !dreamBiomes.some((biome) => biome === value.map_biome) ||
    !hasOnlyKeys(psychology, psychologySchema.required) || !Object.values(psychology).every(isText) ||
    !hasOnlyKeys(folklore, folkloreSchema.required) || !Object.values(folklore).every(isText) ||
    !dreamOmens.some((omen) => omen === folklore.omen_type) ||
    !isText(value.art_prompt) || !new RegExp(asciiPattern).test(value.art_prompt)) {
    throw new Error('Dream analysis contains invalid field values.');
  }

  return value as DreamAnalysis;
}
