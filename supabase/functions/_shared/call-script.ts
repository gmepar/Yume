export type DreamMessage = { role: 'assistant' | 'user'; content: string };
export const maxDreamReplyLength = 280;

export const dreamGreeting = 'Good morning... take your time. Tell me about your dream before it fades.';

export const dreamNudges = [
  'Mmm... what happened next?',
  'Anything else you remember, or shall I save it?',
] as const;
