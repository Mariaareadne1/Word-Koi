export const MAX_CHARS = 48;
export const MAX_WORDS = 8;
export const DEFAULT_TEXT = 'say something nice';

const segmenter = 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

/** User-visible characters, so an emoji or an accented letter is one glyph. */
export function graphemes(s: string): string[] {
  return segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s);
}

export const isEmoji = (g: string) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g);

export function clean(s: string): string {
  return graphemes(s.replace(/\s+/g, ' ').trimStart()).slice(0, MAX_CHARS).join('');
}

export function words(s: string): string[] {
  return clean(s).trim().split(' ').filter(Boolean).slice(0, MAX_WORDS);
}

/** Links read as mariashowalter.com/word-koi/#say-something-nice */
export function toHash(s: string): string {
  return encodeURIComponent(clean(s).trim()).replace(/-/g, '%2D').replace(/%20/g, '-');
}

export function fromHash(h: string): string {
  try {
    return clean(decodeURIComponent(h.replace(/^#/, '').replace(/-/g, ' '))).trim();
  } catch {
    return '';
  }
}

/** FNV-1a. The same word always hatches the same koi. */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
