import type { DreamBiome } from '../analysis';
import type { DreamEntry } from '../../store/useYumeStore';

export const realmWidth = 760;
export const realmHeight = 1020;

export type RealmRegion = {
  biome: DreamBiome;
  watermark: string;
  ink: string;
  x: number;
  y: number;
};

export const realmRegions: readonly RealmRegion[] = [
  { biome: 'Forest', watermark: '森', ink: '#99A27B', x: 210, y: 192 },
  { biome: 'Sky', watermark: '空', ink: '#99ACBD', x: 550, y: 169 },
  { biome: 'Ocean', watermark: '海', ink: '#83A1B3', x: 195, y: 456 },
  { biome: 'City', watermark: '町', ink: '#B99575', x: 552, y: 457 },
  { biome: 'Labyrinth', watermark: '鳥居', ink: '#C19379', x: 219, y: 745 },
  { biome: 'Void', watermark: '無', ink: '#AD9FBA', x: 542, y: 743 },
];

export type RealmPin = {
  entry: DreamEntry;
  x: number;
  y: number;
  spacing: number;
};

export function findRealmPin(pins: readonly { id: string; x: number; y: number; diameter: number }[], x: number, y: number, radius: number, pinScale: number) {
  'worklet';
  let nearest: string | undefined;
  let distance = Infinity;
  for (const pin of pins) {
    const hitRadius = Math.max(radius, pin.diameter * pinScale / 2);
    const candidate = (pin.x - x) ** 2 + (pin.y - y) ** 2;
    if (candidate <= hitRadius * hitRadius && candidate < distance) {
      distance = candidate;
      nearest = pin.id;
    }
  }
  return nearest;
}

export function arrangeRealm(entries: DreamEntry[]) {
  const voidDreams: DreamEntry[] = [];
  const byBiome = new Map<DreamBiome, DreamEntry[]>(realmRegions.map(({ biome }) => [biome, biome === 'Void' ? voidDreams : []]));
  for (const entry of entries) {
    if (entry.status === 'check-in') continue;
    const dreams = byBiome.get(entry.analysis?.map_biome ?? 'Void') ?? voidDreams;
    dreams.push(entry);
  }

  return realmRegions.map((region) => {
    const dreams = byBiome.get(region.biome) ?? [];
    const columns = Math.max(1, Math.ceil(Math.sqrt(dreams.length * 1.65)));
    const rows = Math.max(1, Math.ceil(dreams.length / columns));
    const stepX = Math.min(78, 225 / Math.max(columns - 1, 1));
    const stepY = Math.min(70, 129 / Math.max(rows - 1, 1));
    const pins = dreams.map((entry, index): RealmPin => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const rowLength = Math.min(columns, dreams.length - row * columns);
      return {
        entry,
        x: region.x + (column - (rowLength - 1) / 2) * stepX,
        y: region.y + 8 + (row - (rows - 1) / 2) * stepY,
        spacing: Math.min(stepX, stepY),
      };
    });
    return { region, pins };
  });
}
