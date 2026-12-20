import { mulberry32, seedFromString } from './svg-utils.mjs';

/**
 * Deterministic fallback sample dataset used only when profile/data/github.json
 * has not been fetched yet. Cards rendering this data display a "Sample data" label.
 */
export function buildSampleData(username = 'ThanhPhuocIT3905') {
  const rand = mulberry32(seedFromString(`${username}:sample-v1`));
  const weeks = [];
  const endDate = new Date('2026-12-20T00:00:00Z');
  // Align to the Sunday 51 weeks before the current week's Sunday
  const endDay = endDate.getUTCDay();
  const start = new Date(endDate);
  start.setUTCDate(start.getUTCDate() - (51 * 7 + endDay));

  let total = 0;
  const longestDates = [];
  const flat = [];

  for (let w = 0; w < 52; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (date > endDate) break;
      const iso = date.toISOString().slice(0, 10);

      // Build a natural-looking pattern with one clear 18-day streak around weeks 33-35
      let count = 0;
      const inLongest = (w === 33 && d >= 2) || w === 34 || (w === 35 && d <= 5);
      const inCurrent = w === 51 && d >= endDay - 4 && d <= endDay;

      if (inLongest) {
        count = 2 + Math.floor(rand() * 7);
        longestDates.push(iso);
      } else if (inCurrent) {
        count = 1 + Math.floor(rand() * 5);
      } else {
        const roll = rand();
        if (roll > 0.56) {
          count = 1 + Math.floor(rand() * 3);
        }
        if (roll > 0.8) {
          count = 4 + Math.floor(rand() * 5);
        }
        if (roll > 0.94) {
          count = 9 + Math.floor(rand() * 6);
        }
      }

      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 9 ? 3 : 4;
      total += count;
      const dayObj = { date: iso, count, level, weekday: d };
      days.push(dayObj);
      flat.push(dayObj);
    }
    weeks.push(days);
  }

  // Recompute streaks from generated days so numbers strictly match the grid
  let longest = { count: 0, start: null, end: null, dates: [] };
  let run = [];
  for (const day of flat) {
    if (day.count > 0) {
      run.push(day.date);
      if (run.length > longest.count) {
        longest = { count: run.length, start: run[0], end: run[run.length - 1], dates: [...run] };
      }
    } else {
      run = [];
    }
  }

  const currentDates = [];
  for (let i = flat.length - 1; i >= 0; i -= 1) {
    if (flat[i].count > 0) currentDates.push(flat[i].date);
    else break;
  }
  currentDates.reverse();
  const current = {
    count: currentDates.length,
    start: currentDates[0] ?? null,
    end: currentDates[currentDates.length - 1] ?? null,
    dates: currentDates,
  };

  return {
    isSample: true,
    username,
    stats: {
      commits: 412,
      prs: 28,
      issues: 14,
      stars: 19,
      repos: 11,
      followers: 8,
    },
    languages: [
      { name: 'TypeScript', bytes: 42000, percentage: 42 },
      { name: 'Java', bytes: 24000, percentage: 24 },
      { name: 'C#', bytes: 14000, percentage: 14 },
      { name: 'JavaScript', bytes: 10000, percentage: 10 },
      { name: 'CSS', bytes: 6000, percentage: 6 },
      { name: 'HTML', bytes: 4000, percentage: 4 },
    ],
    calendar: {
      total,
      weeks,
      streaks: { current, longest },
    },
  };
}
