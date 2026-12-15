import accents from "../../data/megillah-accents.json";

const FALLBACK = "#0d224f";
/** Card background = dominant cover color mixed this far toward white. */
const BG_LIGHTEN = 0.8;
const stored = accents as Record<string, string>;

/** Cover line color: the dominant color computed from the cover image. */
export function accentFor(issue: number, override?: string | null): string {
  const trimmed = override?.trim() ?? "";
  const fromFile = stored[String(issue)];
  // The precomputed cover color (computed from the cover image) wins; an admin value only
  // applies to issues that have no computed color.
  const chosen = fromFile ?? (trimmed.length > 0 ? trimmed : FALLBACK);
  return /^#[0-9a-fA-F]{6}$/.test(chosen) ? chosen : FALLBACK;
}

function rgbOf(hex: string): [number, number, number] {
  const value = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : FALLBACK;
  return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) || 0) as [number, number, number];
}

function hexOf(rgb: number[]): string {
  return `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(rgb: number[]): number {
  const r = rgb[0] ?? 0;
  const g = rgb[1] ?? 0;
  const b = rgb[2] ?? 0;
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Mix a color toward white by `amount` (0 = unchanged, 1 = white). */
function lighten(rgb: number[], amount: number): number[] {
  return rgb.map((v) => v + (255 - v) * amount);
}

/** Contrast ratio against black (#000). */
function contrastWithBlack(rgb: number[]): number {
  return (luminance(rgb) + 0.05) / 0.05;
}

function contrast(a: number[], b: number[]): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function mix(a: number[], b: number[], amount: number): number[] {
  return a.map((v, i) => v + ((b[i] ?? 0) - v) * amount);
}

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

function hexToRgb(hex: string): number[] {
  return rgbOf(hex);
}

/**
 * Card colors from the cover's dominant color.
 * bar: the dominant color, darkened only if it would be too faint on the light card.
 * bg: that color lightened by 80%, lightened further if black text would drop below 7:1.
 * ink: the dominant color darkened until it reads at 4.5:1 or better on the card background
 *   (and on white), and white text on an ink fill also reads at 4.5:1. Buttons, links and labels use it.
 * muted: a softer tint of ink for the author and page line, still 4.5:1 on the card background.
 */
export function cardColors(accent: string): { bar: string; bg: string; ink: string; muted: string } {
  const base = rgbOf(accent);
  let bg = lighten(base, BG_LIGHTEN);
  let extra = BG_LIGHTEN;
  while (contrastWithBlack(bg) < 7 && extra < 0.95) {
    extra += 0.05;
    bg = lighten(base, extra);
  }
  let bar: number[] = base;
  let shade = 1;
  const bgLum = luminance(bg);
  while (((bgLum + 0.05) / (luminance(bar) + 0.05)) < 1.6 && shade > 0.3) {
    shade -= 0.1;
    bar = base.map((v) => v * shade);
  }
  let ink: number[] = base;
  let inkShade = 1;
  while ((contrast(ink, bg) < 5 || contrast(ink, WHITE) < 5 || contrast(ink, [255, 255, 255]) < 5) && inkShade > 0.05) {
    inkShade -= 0.04;
    ink = base.map((v) => v * inkShade);
  }
  let muted: number[] = ink;
  for (const amount of [0.3, 0.25, 0.2, 0.15, 0.1, 0.05, 0]) {
    muted = mix(ink, WHITE, amount);
    if (contrast(muted, bg) >= 4.6) break;
  }
  return { bar: hexOf(bar), bg: hexOf(bg), ink: hexOf(ink), muted: hexOf(muted) };
}

/** The one place card colors are turned into CSS variables. Hero, list cards and issue pages all use this. */
export function issueCardStyle(accent: string): Record<string, string> {
  const colors = cardColors(accent);
  return {
    "--issue-accent": accent,
    "--issue-bar": colors.bar,
    "--issue-bg": colors.bg,
    "--issue-ink": colors.ink,
    "--issue-ink-muted": colors.muted,
    "--issue-on-bar": contrast(hexToRgb(colors.bar), WHITE) >= contrast(hexToRgb(colors.bar), BLACK) ? "#ffffff" : "#000000",
  };
}
