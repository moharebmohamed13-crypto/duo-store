import type { Product, ProductOption } from './types';

export const money = (n: number | null | undefined) =>
  `${Number(n ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ج.م`;

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toLatinDigits(s: string) {
  return s.replace(/[٠-٩۰-۹]/g, (d) => {
    const i = ARABIC_DIGITS.indexOf(d);
    return String(i >= 0 ? i : PERSIAN_DIGITS.indexOf(d));
  });
}

/** Egyptian mobile: 01[0125]xxxxxxxx, accepts +20 / Arabic digits / spaces. */
export function normalizePhone(raw: string) {
  let p = toLatinDigits(raw).replace(/[^0-9]/g, '');
  if (p.startsWith('20') && p.length === 12) p = '0' + p.slice(2);
  return p;
}
export const isValidPhone = (raw: string) => /^01[0125][0-9]{8}$/.test(normalizePhone(raw));

/** Loose Arabic matching: أ/إ/آ→ا، ة→ه، ى→ي، no diacritics. */
export function normalizeArabic(s: string) {
  return toLatinDigits(s)
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

export const inStock = (p: Pick<Product, 'is_available' | 'stock'>) => p.is_available && p.stock > 0;

export function priceFor(p: Pick<Product, 'price'>, option: ProductOption | null | undefined) {
  return option && option.price != null ? Number(option.price) : Number(p.price);
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString('ar-EG', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    numberingSystem: 'latn',
  });
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('ar-EG', {
    timeZone: 'Africa/Cairo',
    month: 'short',
    day: 'numeric',
    numberingSystem: 'latn',
  });
}

export function whatsappLink(number: string, text?: string) {
  let n = toLatinDigits(number).replace(/[^0-9]/g, '');
  if (n.startsWith('0')) n = '2' + n; // 010… → 2010…
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Plain-text block → paragraphs and "- " bullet lists. */
export function textBlocks(text: string | null | undefined): ({ type: 'p'; text: string } | { type: 'ul'; items: string[] })[] {
  if (!text) return [];
  const blocks: ({ type: 'p'; text: string } | { type: 'ul'; items: string[] })[] = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => /^[-•]\s?/.test(l))) {
      blocks.push({ type: 'ul', items: lines.map((l) => l.replace(/^[-•]\s?/, '')) });
    } else {
      blocks.push({ type: 'p', text: lines.join('\n') });
    }
  }
  return blocks;
}

export const setTitle = (title?: string) => {
  document.title = title ? `${title} | DUO STORE` : 'DUO STORE';
};
