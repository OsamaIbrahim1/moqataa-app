// Pure helpers for importing many rows at once (products, company codes, country codes).
// No database and no Nest imports in here, so everything is easy to unit test.

export const MAX_BULK_ROWS = 2000;
export const BOYCOTT_YES = 'نعم';
export const BOYCOTT_NO = 'لا';
export const DEFAULT_RATE = 3; // same default the seed script uses for products without a rating

export type RawRow = Record<string, unknown>;

export interface RowFailure {
  row: number; // the row number in the spreadsheet (header is row 1)
  errors: string[];
}
export interface RowSkip {
  row: number;
  reason: string;
}
export interface BulkResult {
  dryRun: boolean;
  mode: 'skip' | 'update';
  total: number;
  created: number;
  updated: number;
  skipped: RowSkip[];
  failed: RowFailure[];
}
export interface Prepared<T> {
  row: number;
  key: string;
  value: T;
}
type Normalized<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const text = (v: unknown): string =>
  v === undefined || v === null ? '' : String(v).trim();
const present = (v: unknown) => text(v) !== '';

/** Accepts the first column name that has a value ("boycott", "Boycott", ...). */
function pick(raw: RawRow, ...names: string[]): unknown {
  for (const n of names) if (present(raw[n])) return raw[n];
  return undefined;
}

function lengthErrors(
  label: string,
  value: string,
  min: number,
  max: number,
): string[] {
  if (value.length < min) return [`${label} is required`];
  if (value.length > max)
    return [`${label} is too long (max ${max} characters)`];
  return [];
}

// ---------------------------------------------------------------- products

export interface ProductValues {
  name: string;
  category: string;
  country: string;
  Boycott: string;
  boycottReason?: string;
  rate?: number;
  image?: string;
}

const YES = ['نعم', 'yes', 'y', 'true', '1'];
const NO = ['لا', 'no', 'n', 'false', '0'];

export function normalizeProductRow(raw: RawRow): Normalized<ProductValues> {
  const errors: string[] = [];
  const name = text(raw.name);
  const category = text(raw.category);
  const country = text(raw.country);
  errors.push(...lengthErrors('name', name, 2, 100));
  errors.push(...lengthErrors('category', category, 2, 100));
  errors.push(...lengthErrors('country', country, 2, 100));

  const flag = text(pick(raw, 'boycott', 'Boycott')).toLowerCase();
  let Boycott = '';
  if (YES.includes(flag)) Boycott = BOYCOTT_YES;
  else if (NO.includes(flag)) Boycott = BOYCOTT_NO;
  else
    errors.push(
      flag === ''
        ? 'boycott is required (نعم or لا)'
        : `boycott must be نعم or لا (got "${flag}")`,
    );

  const value: ProductValues = { name, category, country, Boycott };

  const reason = text(raw.boycottReason);
  if (reason) {
    if (reason.length > 5000)
      errors.push('boycottReason is too long (max 5000 characters)');
    value.boycottReason = reason;
  }

  const rawRate = pick(raw, 'rate', 'ratign');
  if (rawRate !== undefined) {
    const n = Number(text(rawRate).replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > 5)
      errors.push('rate must be a number from 0 to 5');
    else value.rate = Math.round(n * 10) / 10;
  }

  const image = text(raw.image);
  if (image) {
    if (!/^https?:\/\/\S+$/i.test(image))
      errors.push('image must be a link starting with http:// or https://');
    else if (image.length > 2000) errors.push('image link is too long');
    else value.image = image;
  }

  return errors.length ? { ok: false, errors } : { ok: true, value };
}
export const productKey = (v: ProductValues) => v.name.toLowerCase();

// ---------------------------------------------------------------- company codes

export interface CompanyValues {
  name: string;
  barcodeNumber: number;
}

export function normalizeCompanyRow(raw: RawRow): Normalized<CompanyValues> {
  const errors: string[] = [];
  const name = text(raw.name);
  errors.push(...lengthErrors('name', name, 2, 100));

  const code = text(raw.barcodeNumber);
  let barcodeNumber = 0;
  if (
    !/^\d{1,10}$/.test(code) ||
    Number(code) < 1 ||
    Number(code) > 2147483647
  ) {
    errors.push(
      code === ''
        ? 'barcodeNumber is required'
        : 'barcodeNumber must be a whole number (digits only)',
    );
  } else barcodeNumber = Number(code);

  return errors.length
    ? { ok: false, errors }
    : { ok: true, value: { name, barcodeNumber } };
}
export const companyKey = (v: CompanyValues) => String(v.barcodeNumber);

// ---------------------------------------------------------------- country codes

export interface CountryValues {
  name: string;
  firstCode: string;
  lastCode: string;
}

/** Spreadsheets drop leading zeros ("030" becomes 30), and barcode country prefixes have 3 digits. */
function prefix(label: string, v: unknown, errors: string[]): string {
  const s = text(v);
  if (!/^\d{1,6}$/.test(s)) {
    errors.push(
      s === '' ? `${label} is required` : `${label} must be digits only`,
    );
    return '';
  }
  return s.padStart(3, '0');
}

export function normalizeCountryRow(raw: RawRow): Normalized<CountryValues> {
  const errors: string[] = [];
  const name = text(raw.name);
  errors.push(...lengthErrors('name', name, 2, 100));
  const firstCode = prefix('firstCode', raw.firstCode, errors);
  const lastCode = prefix('lastCode', raw.lastCode, errors);
  if (firstCode && lastCode && Number(firstCode) > Number(lastCode))
    errors.push('firstCode must not be bigger than lastCode');
  return errors.length
    ? { ok: false, errors }
    : { ok: true, value: { name, firstCode, lastCode } };
}
export const countryKey = (v: CountryValues) => v.name.toLowerCase();

// ---------------------------------------------------------------- shared flow

/**
 * Validates every row and drops repeats inside the file (the first one wins).
 * Row numbers are the spreadsheet row when the client sends `_row`, otherwise index + 2 (header is row 1).
 */
export function prepareRows<T>(
  rows: RawRow[],
  normalize: (raw: RawRow) => Normalized<T>,
  keyOf: (value: T) => string,
): { items: Prepared<T>[]; failed: RowFailure[]; skipped: RowSkip[] } {
  const items: Prepared<T>[] = [];
  const failed: RowFailure[] = [];
  const skipped: RowSkip[] = [];
  const seen = new Map<string, number>();

  rows.forEach((raw, index) => {
    const r =
      typeof raw?._row === 'number' && Number.isInteger(raw._row)
        ? raw._row
        : index + 2;
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      failed.push({ row: r, errors: ['row is not an object'] });
      return;
    }
    const result = normalize(raw);
    // `in` narrows the union even when strictNullChecks is off, which this project has
    if ('errors' in result) {
      failed.push({ row: r, errors: result.errors });
      return;
    }
    const key = keyOf(result.value);
    const first = seen.get(key);
    if (first !== undefined) {
      skipped.push({
        row: r,
        reason: `repeated in the file (same as row ${first})`,
      });
      return;
    }
    seen.set(key, r);
    items.push({ row: r, key, value: result.value });
  });

  return { items, failed, skipped };
}

/** The response lists are capped so a bad 2000-row file cannot produce a huge answer. */
export function capResult(result: BulkResult, max = 100): BulkResult {
  return {
    ...result,
    skipped: result.skipped.slice(0, max),
    failed: result.failed.slice(0, max),
  };
}

export function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
