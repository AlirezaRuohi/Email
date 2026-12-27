/**
 * Persian spell-check & half-space auto-corrector using the exact rules
 * from mallahyari/ghalatyab (MIT license).
 *
 * The font itself (GhalatyabNotes-Regular.woff2) highlights errors and draws
 * green correction hints underneath via OpenType `calt`. This module applies
 * those same rules when the user clicks the «اصلاح متن» button.
 */

export interface GhalatyabRules {
  loose: string[];
  after_mi: string[];
  after_half: string[];
  after: Record<string, string[]>;
  near: [string, string, string, string][];
  keep: [string, string][];
  half_near: [string, string, string][];
  mi_wrong: Record<string, string>;
  wrong: Record<string, string>;
}

export interface GhalatyabFixResult {
  text: string;
  fixed: number;
  left: number;
}

export type GhalatyabFixer = (text: string) => GhalatyabFixResult;

const Z = "\u200c";
const L = "ء-غف-يپچژکگۀی";
const M = "\u064b-\u0655\u0670";
const W = `[${L}][${L}${M}]*`;

const bare = (word: string): string =>
  word.replace(new RegExp(`[${M}]`, "g"), "").replace(/[يى]/g, "ی").replace(/ك/g, "ک");

export function createGhalatyabFixer(rules: GhalatyabRules): GhalatyabFixer {
  const loose = new Set(rules.loose);
  const wine = new Set(rules.after_mi);
  const half = new Set(rules.after_half);
  const ends = Object.keys(rules.after);
  const tails: Record<string, Set<string>> = Object.fromEntries(
    ends.map((e) => [e, new Set(rules.after[e])]),
  );

  const after = (w: string, e: string): boolean => {
    const tailSet = tails[e];
    if (!tailSet) return false;
    for (let i = 0; i < w.length - 2; i += 1) {
      if (tailSet.has(w.slice(i))) return true;
    }
    return false;
  };

  const near = new Map(
    rules.near.map(([side, c, w, b]) => [`${side}${c} ${w}`, b]),
  );
  const pairs = new Set(rules.near.map((r) => r[2]));
  const keep = new Set(rules.keep.map((r) => r.join(" ")));
  const joined = new Map(rules.half_near.map(([c, w, b]) => [`${c}${Z}${w}`, b]));

  // Intentionally matches Persian combining vowel marks (tanwin, harakat, superscript alef)
  /* eslint-disable no-misleading-character-class */
  const lastWord = (s: string): string =>
    bare((s.match(new RegExp(`([${L}${M}]+)[ \\u00a0]$`)) || [])[1] || "");
  const firstWord = (s: string): string =>
    bare((s.match(new RegExp(`^[ \\u00a0]([${L}${M}]+)`)) || [])[1] || "");

  const arabicRe = new RegExp(`[${L}${M}]*[يك][${L}${M}]*`, "g");
  const wordRe = new RegExp(`(?<![${L}${M}])${W}(?![${L}${Z}])`, "g");
  const splitRe = new RegExp(`(${W}(?:${Z}${W})*)`);
  /* eslint-enable no-misleading-character-class */

  return (input: string): GhalatyabFixResult => {
    let fixed = 0;
    let left = 0;
    let text = input;

    // 1. Arabic yeh/kaf -> Persian, unless surrounded by clearly Arabic text
    text = text.replace(arabicRe, (w, at: number) => {
      if (
        /[ةإ]/.test(text.slice(Math.max(0, at - 48), at + w.length + 48)) ||
        /^ال/.test(w)
      ) {
        return w;
      }
      fixed += 1;
      return w.replace(/ي/g, "ی").replace(/ك/g, "ک");
    });

    // 2. Misspellings, homophones, and near-word rules
    text = text.replace(wordRe, (w, at: number, all: string) => {
      const b0 = bare(w);
      const beforeCtx = all.slice(Math.max(0, at - 40), at);
      if (pairs.has(b0)) {
        const right = firstWord(all.slice(at + w.length, at + w.length + 40));
        let replacement = near.get(`before${lastWord(beforeCtx)} ${b0}`);
        for (let n = right.length; !replacement && n > 2; n -= 1) {
          replacement = near.get(`after${right.slice(0, n)} ${b0}`);
        }
        if (replacement) {
          fixed += 1;
          return replacement;
        }
      }

      if (all[at - 1] === Z) {
        const prevWord = bare(
          /* eslint-disable-next-line no-misleading-character-class */
          (beforeCtx.match(new RegExp(`([${L}${M}]+)${Z}$`)) || [])[1] || "",
        );
        for (let i = 0; i < prevWord.length - 1; i += 1) {
          const replacement = joined.get(`${prevWord.slice(i)}${Z}${b0}`);
          if (replacement) {
            fixed += 1;
            return replacement;
          }
        }
      }

      const own = beforeCtx.replace(/ن?می[ \u00a0\u200c]$/, "");
      if (
        keep.has(`${lastWord(own)} ${b0}`) ||
        keep.has(`${lastWord(beforeCtx)} ${b0.replace(/^(ن?می|ب|ن)/, "")}`)
      ) {
        return w;
      }

      const mi = rules.mi_wrong[b0];
      if (
        mi &&
        /(^|[^ء-ی\u200cپچژکگ])ن?می[ \u00a0\u200c]$/.test(
          bare(all.slice(Math.max(0, at - 6), at)),
        )
      ) {
        fixed += 1;
        return mi;
      }

      const candidate =
        all[at - 1] === Z && !half.has(b0) ? undefined : rules.wrong[b0];
      if (candidate === undefined) return w;
      if (!candidate) {
        left += 1;
        return w;
      }
      fixed += 1;
      return candidate;
    });

    // 3. Half-spaces (ZWNJ) between prefixes/suffixes and words
    const parts = text.split(splitRe);
    for (let i = 1; i < parts.length; i += 2) {
      const w = bare(parts[i]);
      const next = parts[i + 2];
      const gap = parts[i + 1];
      const before = parts[i - 1];
      const isSingleSpace = (g: string | undefined) => g === " " || g === "\u00a0";

      if (w === "می" || w === "نمی") {
        const isStandalone =
          /^مِ/.test(parts[i]) ||
          (w === "می" &&
            (/[0-9۰-۹٠-٩][ \u00a0]$/.test(before) ||
              /^[ \u00a0][0-9۰-۹٠-٩]/.test(gap) ||
              Boolean(next && isSingleSpace(gap) && wine.has(bare(next)))));
        if (isStandalone) continue;
        if (next && isSingleSpace(gap)) {
          parts[i + 1] = Z;
          fixed += 1;
        } else if (/^[ \u00a0]/.test(gap)) {
          left += 1;
        }
      } else if (
        loose.has(w) ||
        (tails[w] &&
          i > 1 &&
          isSingleSpace(before) &&
          after(bare(parts[i - 2]).split(Z).pop() || "", w))
      ) {
        if (i > 1 && isSingleSpace(before)) {
          parts[i - 1] = Z;
          fixed += 1;
        } else {
          left += 1;
        }
      }
    }

    return { text: parts.join(""), fixed, left };
  };
}

let cachedFixerPromise: Promise<GhalatyabFixer> | null = null;

/** Lazy-loads the Ghalatyab rules JSON once and caches the compiled fixer. */
export function loadGhalatyabFixer(): Promise<GhalatyabFixer> {
  if (!cachedFixerPromise) {
    cachedFixerPromise = fetch("/fonts/ghalatyab-rules.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<GhalatyabRules>;
      })
      .then((rules) => createGhalatyabFixer(rules))
      .catch((error) => {
        cachedFixerPromise = null;
        throw error;
      });
  }
  return cachedFixerPromise;
}
