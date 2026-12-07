/** Money is always integer minor units (cents). Never floats. */
export type Cents = number;

const SYMBOLS: Record<string, { sym: string; after?: boolean }> = {
  EUR: { sym: '€' },
  USD: { sym: '$' },
  GBP: { sym: '£' },
  CHF: { sym: 'CHF ', after: false },
  CZK: { sym: ' Kč', after: true },
  PLN: { sym: ' zł', after: true },
  HUF: { sym: ' Ft', after: true },
  SEK: { sym: ' kr', after: true },
  NOK: { sym: ' kr', after: true },
  DKK: { sym: ' kr', after: true },
};

export const CURRENCIES = Object.keys(SYMBOLS);

const MINUS = '−';
const NBSP = ' ';

function group(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface FormatOpts {
  /** Hide cents: true = when they're .00, 'always', or 'auto' = from 1,000 up (tight spots). */
  whole?: boolean | 'always' | 'auto';
  /** Prefix positives with "+". */
  sign?: boolean;
  /** 1.2k / 3.4M for big numbers. */
  compact?: boolean;
  /** Omit the currency symbol. */
  bare?: boolean;
}

export const Money = {
  /** Rounds a float to whole cents, half away from zero. */
  round(x: number): Cents {
    const r = Math.round(Math.abs(x));
    return x < 0 ? -r : r;
  },

  /** Parses user input: "12,50", "12.50", "1.234,56", "1,234.56", "€ -3", "3.2". Returns undefined when not a number. */
  parse(input: string): Cents | undefined {
    let s = input.trim().replace(/[\s '’]/g, '').replace(/[€$£]|eur|usd|gbp|czk|chf|pln|kč|zł/gi, '');
    if (!s) return undefined;
    let neg = false;
    if (/^[-−–]/.test(s)) {
      neg = true;
      s = s.slice(1);
    } else if (/^\+/.test(s)) s = s.slice(1);
    if (/[-−–]$/.test(s)) {
      neg = true;
      s = s.slice(0, -1);
    }
    if (/^\(.*\)$/.test(s)) {
      neg = true;
      s = s.slice(1, -1);
    }
    if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return undefined;
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    let intPart: string;
    let frac = '';
    const sep = Math.max(lastDot, lastComma);
    if (sep === -1) intPart = s;
    else {
      const sepChar = s[sep]!;
      const after = s.slice(sep + 1);
      const otherUsed = sepChar === '.' ? lastComma !== -1 : lastDot !== -1;
      const sameCount = s.split(sepChar).length - 1;
      // "1,234" or "1.234.567": a single separator followed by exactly 3 digits with no other separator is thousands
      // only when repeated; a lone "1,234" is ambiguous — treat as thousands only if the separator appears more than once.
      const isThousands = after.length === 3 && !otherUsed && sameCount > 1;
      if (isThousands) intPart = s;
      else {
        intPart = s.slice(0, sep);
        frac = after;
      }
    }
    intPart = intPart.replace(/[.,]/g, '');
    if (frac.length > 2) frac = frac.slice(0, 3);
    if (!/^\d*$/.test(intPart) || !/^\d*$/.test(frac)) return undefined;
    const whole = Number(intPart || '0');
    let cents = Number((frac + '00').slice(0, 2));
    if (frac.length > 2 && Number(frac[2]) >= 5) cents += 1;
    const v = whole * 100 + cents;
    return neg ? -v : v;
  },

  /** Parses with a known decimal separator (CSV columns): the other separator is a thousands mark. */
  parseWith(input: string, decimal: '.' | ','): Cents | undefined {
    const thousands = decimal === '.' ? ',' : '.';
    const s = input.split(thousands).join('');
    return Money.parse(decimal === ',' ? s.replace(',', '.') : s);
  },

  format(c: Cents, currency = 'EUR', o: FormatOpts = {}): string {
    const neg = c < 0;
    const abs = Math.abs(Math.round(c));
    let body: string;
    if (o.compact && abs >= 1_000_000) {
      const units = abs / 100;
      body = units >= 1_000_000 ? `${trim1(units / 1_000_000)}M` : `${trim1(units / 1000)}k`;
    } else {
      const w = Math.floor(abs / 100);
      const f = abs % 100;
      const always = o.whole === 'always' || (o.whole === 'auto' && abs >= 100_000);
      const hide = always || (o.whole === true && f === 0) || (o.whole === 'auto' && f === 0);
      body = hide ? group(always ? Math.round(abs / 100) : w) : `${group(w)}.${String(f).padStart(2, '0')}`;
    }
    const s = SYMBOLS[currency] ?? { sym: `${currency} `, after: false };
    const withSym = o.bare ? body : s.after ? `${body}${s.sym.replace(' ', NBSP)}` : `${s.sym.replace(' ', NBSP)}${body}`;
    const sign = neg ? MINUS : o.sign && c > 0 ? '+' : '';
    return sign + withSym;
  },

  /** Plain decimal text for an input field: 1250 → "12.50", 1200 → "12". */
  toInput(c: Cents): string {
    const abs = Math.abs(c);
    const f = abs % 100;
    const t = f === 0 ? String(Math.floor(abs / 100)) : `${Math.floor(abs / 100)}.${String(f).padStart(2, '0')}`;
    return c < 0 ? `-${t}` : t;
  },

  symbol(currency = 'EUR'): string {
    return (SYMBOLS[currency]?.sym ?? currency).trim();
  },

  symbolAfter(currency = 'EUR'): boolean {
    return SYMBOLS[currency]?.after ?? false;
  },

  /** Integer share: c × ratio, rounded. */
  pct(c: Cents, ratio: number): Cents {
    return Money.round(c * ratio);
  },

  sum(xs: Cents[]): Cents {
    let t = 0;
    for (const x of xs) t += x;
    return t;
  },
};

function trim1(x: number): string {
  return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '');
}
