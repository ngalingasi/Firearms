// Writes an amount in English words for printed invoices, e.g. 15474446 ->
// "fifteen million four hundred seventy four thousand four hundred forty six"

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

// 0 - 999 (no hyphens, matching the house style: "seventy four", "forty six")
function underThousand(n: number): string {
  const parts: string[] = [];
  if (n >= 100) { parts.push(ONES[Math.floor(n / 100)], 'hundred'); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)]); n %= 10; if (n) parts.push(ONES[n]); }
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(' ');
}

export function wholeNumberToWords(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'zero';
  const groups: string[] = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    const chunk = n % 1000;
    if (chunk) groups.unshift(`${underThousand(chunk)}${SCALES[i] ? ' ' + SCALES[i] : ''}`);
  }
  return groups.join(' ');
}

/** "Tanzania Shillings fifteen million ... forty six", plus " and fifty cents" when there are cents. */
export function amountInWords(amount: number | string, currency = 'Tanzania Shillings'): string {
  const total = Math.round(Math.abs(Number(amount) || 0) * 100);
  const shillings = Math.floor(total / 100);
  const cents = total % 100;
  return `${currency} ${wholeNumberToWords(shillings)}${cents ? ` and ${wholeNumberToWords(cents)} cents` : ''}`;
}
