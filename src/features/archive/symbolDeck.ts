import type { DreamEntry } from '../../store/useYumeStore';

export const symbolDeck = [
  {
    id: 'water', label: 'Water', aliases: ['water', 'ocean', 'sea', 'river', 'waves', 'wave', 'swimming', 'flood'],
    psychology: 'Notice whether your feelings moved gently or surged.',
    folklore: 'Clear currents suggest ease. Rough water suggests change.',
  },
  {
    id: 'flight', label: 'Flight', aliases: ['flight', 'flying', 'fly', 'levitation', 'floating-in-the-air', 'taking-flight'],
    psychology: 'Freedom or a wish for distance can surface as flight.',
    folklore: 'Rising into the sky can represent a new perspective.',
  },
  {
    id: 'chased', label: 'Chased', aliases: ['chased', 'chase', 'chasing', 'being-chased', 'pursuit', 'being-pursued', 'running-away'],
    psychology: 'What feels hard to face when you are awake?',
    folklore: 'A pursuer can stand for a task left unfinished.',
  },
  {
    id: 'falling', label: 'Falling', aliases: ['falling', 'fall', 'freefall', 'free-fall', 'falling-from-height', 'falling-from-a-height'],
    psychology: 'A fall may mirror an uncertain footing in waking life.',
    folklore: 'The fall is sometimes read as a call for caution.',
  },
  {
    id: 'teeth', label: 'Teeth', aliases: ['teeth', 'tooth', 'losing-teeth', 'tooth-loss', 'teeth-falling-out', 'tooth-falling-out', 'broken-teeth'],
    psychology: 'Consider changes that leave you feeling exposed.',
    folklore: 'Lost teeth are often linked with worries about change.',
  },
  {
    id: 'lost-keys', label: 'Lost Keys', aliases: ['lost-keys', 'lost-key', 'missing-key', 'missing-keys', 'losing-keys', 'keys', 'key'],
    psychology: 'Notice where access, choice, or control feels uncertain.',
    folklore: 'A misplaced key can mean a delayed opportunity.',
  },
  {
    id: 'stranger', label: 'Stranger', aliases: ['stranger', 'strangers', 'unknown-person', 'unfamiliar-person', 'mysterious-figure', 'unknown-figure'],
    psychology: 'An unfamiliar person can bring an overlooked quality into view.',
    folklore: 'A visitor can signal news or an unexpected encounter.',
  },
  {
    id: 'mirror', label: 'Mirror', aliases: ['mirror', 'mirrors', 'reflection', 'looking-glass', 'broken-mirror', 'looking-in-a-mirror'],
    psychology: 'What surprised you about the self you saw?',
    folklore: 'A mirror can reveal something concealed from ordinary sight.',
  },
  {
    id: 'forest', label: 'Forest', aliases: ['forest', 'woods', 'woodland', 'trees', 'tree', 'pine', 'pines', 'pine-grove'],
    psychology: 'An unmarked path can reflect uncertainty or curiosity.',
    folklore: 'Entering the woods can mark the start of a journey.',
  },
  {
    id: 'fire', label: 'Fire', aliases: ['fire', 'flames', 'flame', 'burning', 'bonfire', 'wildfire', 'house-fire'],
    psychology: 'Fire may reflect strong feelings or a desire for change.',
    folklore: 'A tended flame suggests warmth. A spreading fire suggests upheaval.',
  },
] as const;

export type SymbolCard = (typeof symbolDeck)[number];
export type SymbolId = SymbolCard['id'];

const aliases = new Map<string, SymbolId>(symbolDeck.flatMap((card) =>
  card.aliases.map((alias): [string, SymbolId] => [alias, card.id]),
));

export function countSymbolDreams(entries: readonly DreamEntry[]) {
  const counts = new Map<SymbolId, number>();
  const counted = new Set<string>();

  for (const entry of entries) {
    if (!entry.analysis || entry.status === 'check-in' || counted.has(entry.id)) continue;
    counted.add(entry.id);
    const symbols = new Set<SymbolId>();
    for (const symbol of entry.analysis.symbols) {
      const id = aliases.get(symbol.trim().toLowerCase().replace(/[\s_]+/g, '-'));
      if (id) symbols.add(id);
    }
    for (const id of symbols) counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return counts;
}

export function getSymbolTier(count: number) {
  if (count >= 7) return { name: 'Kintsugi', next: null } as const;
  if (count >= 3) return { name: 'Gin', next: { name: 'Kintsugi', target: 7 } } as const;
  return { name: 'Sumi', next: { name: 'Gin', target: 3 } } as const;
}
