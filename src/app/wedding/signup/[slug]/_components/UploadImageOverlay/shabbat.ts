/**
 * Posting is closed from candle lighting to havdalah (Shabbat and Yom Tov),
 * New York time, using Hebcal's published zmanim.
 */
const DAY = 24 * 60 * 60 * 1000;
const NEW_YORK = "5128581"; // GeoNames id Hebcal uses for New York City

/** [start, end) instants when posting is closed; null until Hebcal answers. */
let closed: [number, number][] | null = null;

const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Fetches the candle-lighting/havdalah windows around today. Two weeks ahead
 * so the coming Shabbat always has its havdalah in range.
 */
export async function loadShabbatTimes() {
  const now = Date.now();
  const url =
    `https://www.hebcal.com/hebcal?v=1&cfg=json&geonameid=${NEW_YORK}` +
    `&c=on&M=on&maj=on&start=${ymd(now - 3 * DAY)}&end=${ymd(now + 14 * DAY)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const { items } = (await res.json()) as {
      items: { category: string; date: string }[];
    };
    closed = windowsFrom(items);
  } catch {
    // Keep the fallback below; a guest without Hebcal still cannot post on Shabbat.
  }
}

/** Pairs each candle lighting with the next havdalah; two-day Yom Tov merges. */
export function windowsFrom(items: { category: string; date: string }[]) {
  const windows: [number, number][] = [];
  let start: number | null = null;
  for (const { category, date } of [...items].sort((a, b) =>
    a.date.localeCompare(b.date),
  )) {
    const at = Date.parse(date);
    if (category === "candles" && start === null) start = at;
    if (category === "havdalah" && start !== null) {
      windows.push([start, at]);
      start = null;
    }
  }
  return windows;
}

/**
 * Without Hebcal, close generously: Friday from noon through all of Saturday,
 * New York time, which always contains Shabbat.
 */
function fallbackClosed(now: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value;
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  return weekday === "Sat" || (weekday === "Fri" && hour >= 12);
}

export const isShabbat = (now = Date.now()) =>
  closed
    ? closed.some(([start, end]) => now >= start && now < end)
    : fallbackClosed(now);
