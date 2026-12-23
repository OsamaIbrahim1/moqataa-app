// Reads a spreadsheet the admin picked (CSV, Excel .xlsx or JSON) into plain row objects for the import endpoints.
// Everything here is plain functions, so it is covered by unit tests without a browser.

export type ImportKind = 'products' | 'companyCodes' | 'countryCodes';
export interface ParsedRow { _row: number; [key: string]: string | number }

interface KindConfig {
  endpoint: string;
  label: string;
  required: string[];
  optional: string[];
  /** header spellings (lower case, without spaces or underscores) that map to the real column names */
  aliases: Record<string, string>;
  example: string[][];
}

export const MAX_ROWS = 2000;

export const KINDS: Record<ImportKind, KindConfig> = {
  products: {
    endpoint: '/product/bulk',
    label: 'products',
    required: ['name', 'category', 'country', 'boycott'],
    optional: ['boycottReason', 'rate', 'image'],
    aliases: {
      name: 'name', productname: 'name', الاسم: 'name', المنتج: 'name',
      category: 'category', التصنيف: 'category', الفئة: 'category', القسم: 'category',
      country: 'country', الدولة: 'country', بلد: 'country',
      boycott: 'boycott', مقاطعة: 'boycott', المقاطعة: 'boycott', boycotted: 'boycott',
      boycottreason: 'boycottReason', reason: 'boycottReason', السبب: 'boycottReason', سببالمقاطعة: 'boycottReason',
      rate: 'rate', ratign: 'rate', rating: 'rate', التقييم: 'rate',
      image: 'image', imageurl: 'image', photo: 'image', الصورة: 'image', رابطالصورة: 'image',
    },
    example: [
      ['name', 'category', 'country', 'boycott', 'boycottReason', 'rate', 'image'],
      ['Example Cola', 'مشروبات', 'USA', 'نعم', 'Short reason shown in the app', '4', 'https://example.com/cola.png'],
    ],
  },
  companyCodes: {
    endpoint: '/companyCode/bulk',
    label: 'company codes',
    required: ['name', 'barcodeNumber'],
    optional: [],
    aliases: {
      name: 'name', company: 'name', الشركة: 'name', الاسم: 'name',
      barcodenumber: 'barcodeNumber', barcode: 'barcodeNumber', code: 'barcodeNumber', الباركود: 'barcodeNumber', رقمالباركود: 'barcodeNumber',
    },
    example: [['name', 'barcodeNumber'], ['Example Company', '1048']],
  },
  countryCodes: {
    endpoint: '/countryCode/bulk',
    label: 'country codes',
    required: ['name', 'firstCode', 'lastCode'],
    optional: [],
    aliases: {
      name: 'name', country: 'name', الدولة: 'name', الاسم: 'name',
      firstcode: 'firstCode', from: 'firstCode', first: 'firstCode', من: 'firstCode',
      lastcode: 'lastCode', to: 'lastCode', last: 'lastCode', إلى: 'lastCode', الى: 'lastCode',
    },
    example: [['name', 'firstCode', 'lastCode'], ['Egypt', '622', '622']],
  },
};

// ---------------------------------------------------------------- CSV

/** Excel in some regions saves CSV with ";" or tabs, so look at the header line to find the separator. */
export function detectDelimiter(text: string): string {
  const header = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? '';
  const count = (c: string) => header.split(c).length - 1;
  const best = [',', ';', '\t'].map((c) => [c, count(c)] as const).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : ',';
}

/** RFC 4180 parser: quoted cells may contain separators, line breaks and doubled quotes. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// ---------------------------------------------------------------- table -> rows

export interface TableResult {
  rows: ParsedRow[];
  /** columns of the file that are not used (so the person can spot a typo in a header) */
  ignoredColumns: string[];
  missingColumns: string[];
  tooMany: boolean;
}

const normHeader = (h: string) => h.toLowerCase().replace(/[\s_\-]+/g, '').trim();

/** First row = headers. Empty rows are dropped; `_row` keeps the real spreadsheet row number for error messages. */
export function tableToRows(table: unknown[][], kind: ImportKind): TableResult {
  const cfg = KINDS[kind];
  const [head = [], ...body] = table;
  const columns = head.map((h) => cfg.aliases[normHeader(String(h ?? ''))] ?? null);
  const ignoredColumns = head.filter((_, i) => columns[i] === null && String(head[i] ?? '').trim() !== '').map((h) => String(h).trim());
  const missingColumns = cfg.required.filter((c) => !columns.includes(c));

  const rows: ParsedRow[] = [];
  body.forEach((cells, index) => {
    const row: ParsedRow = { _row: index + 2 };
    let any = false;
    columns.forEach((col, i) => {
      if (!col) return;
      const v = cells[i];
      const s = v === undefined || v === null ? '' : String(v).trim();
      if (s !== '') { row[col] = s; any = true; }
    });
    if (any) rows.push(row);
  });
  return { rows, ignoredColumns, missingColumns, tooMany: rows.length > MAX_ROWS };
}

export function jsonToRows(text: string, kind: ImportKind): TableResult {
  const data = JSON.parse(text);
  if (!Array.isArray(data) || data.some((r) => r === null || typeof r !== 'object')) {
    throw new Error('The JSON file must be a list of objects, like [{"name": "..."}]');
  }
  const headers = Array.from(new Set(data.flatMap((r: object) => Object.keys(r))));
  return tableToRows([headers, ...data.map((r: Record<string, unknown>) => headers.map((h) => r[h]))], kind);
}

// ---------------------------------------------------------------- files

/** UTF-8 first. A CSV saved by Arabic Excel as "CSV (Comma delimited)" is Windows-1256, so fall back to that. */
export function decodeText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1256').decode(buffer);
  }
}

export async function readImportFile(file: File, kind: ImportKind): Promise<TableResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx')) {
    // loaded only when an Excel file is chosen, so the dashboard's other pages stay light.
    // "web-worker" is the same reader without its own background worker, which keeps the Next.js build simple.
    const { readSheet } = await import('read-excel-file/web-worker');
    const data = (await readSheet(file)) as unknown[][];
    return tableToRows(data, kind);
  }
  if (name.endsWith('.xls')) throw new Error('Old .xls files are not supported. In Excel choose Save As, then "Excel Workbook (.xlsx)" or "CSV UTF-8".');
  const text = decodeText(await file.arrayBuffer());
  if (name.endsWith('.json')) return jsonToRows(text, kind);
  return tableToRows(parseCsv(text), kind);
}

/** A CSV with the right headers and one example row. The BOM makes Excel open Arabic text correctly. */
export function templateCsv(kind: ImportKind): string {
  const esc = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return '\uFEFF' + KINDS[kind].example.map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- server answer

export interface ImportResult {
  dryRun: boolean;
  mode: 'skip' | 'update';
  total: number;
  created: number;
  updated: number;
  skipped: { row: number; reason: string }[];
  failed: { row: number; errors: string[] }[];
}
