const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

/** Convert integers 1–1000 into English number names (e.g. 1 -> "One", 342 -> "Three Hundred Forty-Two"). */
export function numberToWords(n: number): string {
  const v = Math.floor(n);
  if (v <= 0) return 'Zero';
  if (v === 1000) return 'One Thousand';
  if (v > 1000) return String(v);

  const parts: string[] = [];
  const hundreds = Math.floor(v / 100);
  const rem = v % 100;
  if (hundreds > 0) parts.push(`${ONES[hundreds]} Hundred`);
  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const t = TENS[Math.floor(rem / 10)];
      const o = ONES[rem % 10];
      parts.push(o ? `${t}-${o}` : t);
    }
  }
  return parts.join(' ');
}

/**
 * Format a word for TTS spelling letter-by-letter followed by the whole word:
 * e.g. "One" -> "O, N, E. One", "Lion" -> "L, I, O, N. Lion".
 */
export function spellAndSpeak(word: string): string {
  const letters = [...word.toUpperCase()].filter((c) => c >= 'A' && c <= 'Z');
  const spokenWord = word.replace(/-/g, ' ');
  if (letters.length === 0) return spokenWord;
  return `${letters.join(', ')}. ${spokenWord}`;
}
