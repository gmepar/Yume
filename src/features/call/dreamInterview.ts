import { dreamArtStyle, type DreamAnalysis, type DreamBiome } from '../../../supabase/functions/_shared/analysis';
import type { DreamMessage } from '../analysis';

const finishCue = /(^|[.!?;,]\s*|\s+(?:(?:and|but)\s+)?)(?:(?:well|okay|ok|yes|yeah)[\s,]+)?(?:that(?:'s| is) (?:all|everything)(?: i remember)?|i(?:'m| am) done|nothing (?:else|more)(?: i remember)?|i (?:don't|do not|can't|cannot) remember (?:anything else|any more|more)|(?:please )?(?:save (?:it|that|the dream|my dream)|finish and save))(?:[.!?;, ]+(?:please|thanks|thank you|save it|that's all))*[.!? ]*$/i;
const reportedSpeech = /\b(?:said|says|asked|whispered|shouted|yelled|told me)\s*,?$/i;
const yes = /^(?:yes(?:[, ]+(?:please|i am|i'm ready))?|yeah|yep|sure|okay|ok|go ahead|please do|please)[.!? ]*$/i;
const no = /^(?:no(?:[, ]+not yet)?|not yet|i(?:'m| am) not ready|keep going)[.!? ]*$/i;

export function readDreamReply(content: string, askingToSave: boolean) {
  const text = content.trim().replace(/\s+/g, ' ');
  const control = text.replace(/[\u2018\u2019]/g, "'").toLowerCase();
  const cue = finishCue.exec(control);
  if (cue) {
    const boundary = /^[.!?;,]/.test(cue[1] ?? '') ? 1 : 0;
    const detail = text.slice(0, cue.index + boundary).trim();
    if (!reportedSpeech.test(detail)) return { detail, finish: true };
  }
  if (askingToSave && yes.test(control)) return { detail: '', finish: true };
  if (askingToSave && no.test(control)) return { detail: '', finish: false };
  return { detail: text, finish: false };
}

type Motif = {
  match: RegExp;
  symbol: string;
  subject: string;
  title: string;
  biome?: DreamBiome;
  question: string;
  folklore: string;
};

const motifs: Motif[] = [
  { match: /\b(water|ocean|sea|river|beach|shore|lake|waves?|swam|swimming)\b/i, symbol: 'water', subject: 'the water', title: 'The Water', biome: 'Ocean', question: 'What was the water like as the dream unfolded?', folklore: 'In folk dream books, still water often suggests peace, while rough water can suggest change.' },
  { match: /\b(forest|woods|woodland|pines?|trees?|grove)\b/i, symbol: 'forest', subject: 'the trees', title: 'Among the Trees', biome: 'Forest', question: 'What could you see or hear among the trees?', folklore: 'Forest stories often place discoveries along an unfamiliar path.' },
  { match: /\b(cit(?:y|ies)|streets?|buildings?|houses?|train|station|school|room)\b/i, symbol: 'city', subject: 'the place you were in', title: 'Somewhere Familiar', biome: 'City', question: 'Did that place feel familiar, or unlike anywhere you know?', folklore: 'Folk stories sometimes treat an unfamiliar room as an invitation to explore.' },
  { match: /\b(flying|flew|soar(?:ed|ing)?|wings?)\b/i, symbol: 'flying', subject: 'the flight', title: 'In Flight', biome: 'Sky', question: 'How did it feel to be in the air?', folklore: 'In many stories, flight stands for freedom or a wish to escape.' },
  { match: /\b(sky|clouds?|moon|moonlight|stars?)\b/i, symbol: 'sky', subject: 'the sky', title: 'Beneath the Sky', biome: 'Sky', question: 'What do you remember about the light above you?', folklore: 'Folk stories often use lights in the sky as points of orientation.' },
  { match: /\b(maze|labyrinth|tunnels?|corridors?|gates?|doorways?)\b/i, symbol: 'labyrinth', subject: 'the passage', title: 'The Passage', biome: 'Labyrinth', question: 'Did you find a way through, or did the dream take you somewhere else?', folklore: 'A passage or doorway often marks a change of direction in folklore.' },
  { match: /\b(chased|chasing|followed|pursued|pursuit)\b/i, symbol: 'being-chased', subject: 'being followed', title: 'The Pursuit', question: 'What happened when you realized you were being followed?', folklore: 'In some stories a pursuer brings an unfinished task back into view.' },
  { match: /\b(falling|fell|plunged|dropped)\b/i, symbol: 'falling', subject: 'the fall', title: 'The Fall', question: 'What do you remember just before you started to fall?', folklore: 'A fall sometimes marks a turning point in stories about a sudden change.' },
  { match: /\b(teeth|tooth)\b/i, symbol: 'teeth', subject: 'the teeth', title: 'The Teeth', question: 'What feeling came up when you noticed your teeth?', folklore: 'Many dream traditions connect teeth with change, though their readings differ.' },
  { match: /\b(keys?|locked out)\b/i, symbol: 'lost-keys', subject: 'the keys', title: 'Looking for the Key', question: 'Do you remember what the key was meant to open?', folklore: 'A key is often an image of access, discovery, or a choice.' },
  { match: /\b(strangers?|unfamiliar (?:man|woman|person|face)|someone i didn.t know)\b/i, symbol: 'stranger', subject: 'the stranger', title: 'The Stranger', question: 'How did you feel around the person you met?', folklore: 'An unfamiliar visitor can bring news or an unexpected change in folk stories.' },
  { match: /\b(mirrors?|reflections?)\b/i, symbol: 'mirror', subject: 'the reflection', title: 'In the Mirror', question: 'Did the reflection look the way you expected?', folklore: 'Reflections often stand for recognition or a change in perspective.' },
  { match: /\b(fire|flames?|burning|embers?)\b/i, symbol: 'fire', subject: 'the fire', title: 'The Fire', question: 'Did the fire feel comforting or threatening?', folklore: 'Fire can represent warmth, danger, or renewal in different traditions.' },
  { match: /\b(lanterns?|lamps?)\b/i, symbol: 'lantern', subject: 'the light', title: 'A Light in the Dark', question: 'Where did the light take you, if anywhere?', folklore: 'In stories a lantern can suggest companionship or a direction to follow.' },
];

const feelings = [
  { match: /\b(calm|peaceful|relaxed|safe|stillness)\b/i, label: 'calm', score: 8 },
  { match: /\b(happy|joyful|excited|relieved|wonderful|delighted)\b/i, label: 'joy', score: 9 },
  { match: /\b(curious|intrigued|wonder(?:ed|ing)?)\b/i, label: 'curiosity', score: 7 },
  { match: /\b(sad|grief|lonely|unhappy|cried|crying)\b/i, label: 'sadness', score: 3 },
  { match: /\b(scared|afraid|fear|terrified|panic|worried|anxious|uneasy)\b/i, label: 'fear', score: 3 },
  { match: /\b(confused|strange|uncertain|puzzled)\b/i, label: 'uncertainty', score: 5 },
] as const;

const openQuestions = [
  'What could you see or hear around you?',
  'Was anyone else there with you?',
  'What did you feel in that moment?',
  'Did something change as the dream went on?',
  'What is the last thing you remember before waking?',
  'Do you remember a color, sound, or other small detail?',
  'Was there a moment that caught you by surprise?',
  'What part of the dream stayed with you after you woke up?',
];

export const saveQuestion = 'Are you ready for me to save your dream?';
export const closingLine = 'Thank you for sharing your dream. I saved it to your journal. Have a peaceful morning.';

export function offlineDreamFollowUp(messages: readonly DreamMessage[], persona: 'zen' | 'baku') {
  const latest = [...messages].reverse().find(({ role }) => role === 'user')?.content ?? '';
  const prompts = messages.filter(({ role }) => role === 'assistant');
  const unasked = (question: string) => !prompts.some(({ content }) => content.includes(question));
  const theme = motifs.find(({ match, question }) => match.test(latest) && unasked(question));
  if (theme) {
    const opener = persona === 'baku' ? 'I’m curious about' : 'I’m thinking about';
    return `${opener} ${theme.subject}. ${theme.question}`;
  }
  const feeling = feelings.find(({ match }) => match.test(latest));
  const contrast = 'Was that feeling there the whole time, or did it change?';
  if (feeling && unasked(contrast)) return `I hear the ${feeling.label} in that moment. ${contrast}`;
  const question = openQuestions.find(unasked);
  return question ? `Thank you for that detail. ${question}` : saveQuestion;
}

export function narrateDream(parts: readonly string[]) {
  return parts.map((part) => {
    const line = part.trim().replace(/[,;:]+$/, '');
    return /[.!?]$/.test(line) ? line : `${line}.`;
  }).join('\n\n');
}

export function buildOfflineDreamAnalysis(transcript: string): DreamAnalysis {
  const found = motifs.filter(({ match }) => match.test(transcript));
  const emotions = feelings.filter(({ match }) => match.test(transcript));
  const located = found.find(({ biome }) => biome);
  const motif = located ?? found[0];
  const mood = emotions.length ? Math.round(emotions.reduce((total, { score }) => total + score, 0) / emotions.length) : 5;
  const subject = motif?.subject ?? 'the part of the dream that stayed with you';
  const titleText = transcript.trim().replace(/^(?:i (?:dream(?:t|ed)|remember) (?:that )?|in my dream[ ,]+)+/i, '');
  const titleFragment = titleText.match(/^[\p{L}\p{N} '-]+/u)?.[0].trim().split(/\s+/).slice(0, 6).join(' ');
  const inferredTitle = titleFragment ? titleFragment.charAt(0).toUpperCase() + titleFragment.slice(1) : 'A Dream Fragment';
  const parts = transcript.split('\n\n');
  const shortSummary = [parts[0], parts.length > 1 ? parts.at(-1) : undefined].filter(Boolean).join(' ');
  const summary = shortSummary.length <= 320 ? shortSummary : shortSummary.slice(0, 320).replace(/\s+\S*$/, '').trimEnd() + '…';
  return {
    detected_language: 'en',
    title: motif?.title ?? inferredTitle,
    summary,
    mood_score: mood,
    emotions: emotions.map(({ label }) => label),
    symbols: found.slice(0, 12).map(({ symbol }) => symbol),
    map_biome: located?.biome ?? 'Void',
    psychological_analysis: {
      core_theme: emotions[0] ? `Dream recall and ${emotions[0].label}` : 'Remembering the dream',
      interpretation: `Consider what ${subject} brings to mind in waking life. Notice how that connection feels to you when you read your own words.`,
      reflection_prompt: `What do you feel now when you think about ${subject}?`,
    },
    folklore_analysis: {
      omen_type: mood >= 8 ? 'Positive' : mood <= 3 ? 'Warning' : 'Neutral',
      traditional_meaning: motif?.folklore ?? 'In folk dream books, the same image can take on different meanings depending on the setting and the dreamer.',
      cultural_note: 'These are folk associations for reflection. Dream traditions vary across communities.',
    },
    art_prompt: `${dreamArtStyle}. ${motif ? `Render a quiet study of ${motif.symbol.replace(/-/g, ' ')}.` : 'Render a quiet abstract scene in charcoal brushwork.'}`,
  };
}
