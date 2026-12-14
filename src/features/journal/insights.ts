import { currentStreak, trackedDates, type DreamEntry } from '../../store/useYumeStore';

export function journalInsights(entries: DreamEntry[], today = new Date()) {
  const dreams = entries.filter((entry) => !entry.demo && entry.status !== 'check-in');
  const counts = new Map<string, number>();
  const moods = { Difficult: 0, Mixed: 0, Peaceful: 0 };
  let lucid = 0;
  for (const entry of dreams) {
    if (entry.lucid) lucid++;
    if (!entry.analysis) continue;
    const { symbols, mood_score: score } = entry.analysis;
    moods[score < 4 ? 'Difficult' : score < 8 ? 'Mixed' : 'Peaceful']++;
    // Each dream casts a single vote for each symbol, even if it appeared several times.
    for (const name of new Set(symbols.map((s) => s.toLowerCase().replace(/[-_]+/g, ' ').trim()))) {
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const recurring = [...counts].filter(([, n]) => n > 1)
    .sort(([a, n], [b, m]) => m - n || a.localeCompare(b)).slice(0, 3);
  return { total: dreams.length, lucid, streak: currentStreak(trackedDates(entries), today), moods, recurring };
}
