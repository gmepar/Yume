export type DreamMessage = { role: 'assistant' | 'user'; content: string };
export const maxDreamReplyLength = 280;

export const dreamGreeting = "Good morning... whenever you're ready, tell me what lingered from your dream.";
export const voicePreview = 'Good morning... take a quiet moment before you start your day.';
export const savedFarewell = "I've saved your dream to your journal — have a gentle morning.";

export function isShortQuestion(line: string) {
  return line.length <= maxDreamReplyLength && line.trim().split(/\s+/).length <= 18
    && /^[^.!?\r\n]+\?$/.test(line.trim());
}

export const dreamNudges = [
  'Mmm... what happened next?',
  'Anything else you remember, or shall I save it?',
] as const;
