import {useMemo} from 'react';

export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Remove tashkeel/diacritics
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

export function arabicFuzzyMatch(query: string, target: string): boolean {
  const q = normalizeArabic(query);
  if (!q) return true;
  const t = normalizeArabic(target);
  if (t.includes(q)) return true;

  const qTokens = q.split(' ').filter(Boolean);
  const tTokens = t.split(' ').filter(Boolean);

  return qTokens.every((qt) => {
    if (t.includes(qt)) return true;
    if (qt.length < 3) return false;
    return tTokens.some((tt) => {
      const maxDist = qt.length >= 5 ? 2 : 1;
      return levenshtein(qt, tt.slice(0, qt.length + 1)) <= maxDist || levenshtein(qt, tt) <= maxDist;
    });
  });
}

export function useArabicSearch<T>(
  items: T[],
  query: string,
  getSearchableText: (item: T) => string
): T[] {
  return useMemo(() => {
    const clean = query.trim();
    if (!clean) return items;
    return items.filter((item) => arabicFuzzyMatch(clean, getSearchableText(item)));
  }, [items, query, getSearchableText]);
}
