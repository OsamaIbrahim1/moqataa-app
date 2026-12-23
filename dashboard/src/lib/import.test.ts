import { describe, expect, it } from 'vitest';
import { decodeText, detectDelimiter, jsonToRows, parseCsv, tableToRows, templateCsv } from './import';

describe('parseCsv', () => {
  it('handles quotes, commas, doubled quotes and line breaks inside cells', () => {
    const rows = parseCsv('name,reason\r\n"Cola, zero","He said ""no""\nand left"\r\nPlain,x\r\n');
    expect(rows).toEqual([['name', 'reason'], ['Cola, zero', 'He said "no"\nand left'], ['Plain', 'x']]);
  });

  it('strips the BOM and detects semicolons and tabs', () => {
    expect(parseCsv('\uFEFFa;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
    expect(detectDelimiter('single')).toBe(',');
  });

  it('keeps a last line without a line break', () => {
    expect(parseCsv('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
  });
});

describe('tableToRows', () => {
  it('maps header aliases (English and Arabic) and keeps spreadsheet row numbers', () => {
    const res = tableToRows([
      ['الاسم', 'Category', 'COUNTRY', 'boycott', 'ratign', 'Notes'],
      ['كوكاكولا', 'drinks', 'USA', 'نعم', '4.5', 'x'],
      ['', '', '', '', '', ''],
      ['بيبسي', 'drinks', 'USA', 'نعم', '', ''],
    ], 'products');
    expect(res.missingColumns).toEqual([]);
    expect(res.ignoredColumns).toEqual(['Notes']);
    expect(res.rows).toEqual([
      { _row: 2, name: 'كوكاكولا', category: 'drinks', country: 'USA', boycott: 'نعم', rate: '4.5' },
      { _row: 4, name: 'بيبسي', category: 'drinks', country: 'USA', boycott: 'نعم' },
    ]);
  });

  it('reports required columns that are missing', () => {
    const res = tableToRows([['name'], ['x']], 'companyCodes');
    expect(res.missingColumns).toEqual(['barcodeNumber']);
  });

  it('turns numbers from Excel into text', () => {
    const res = tableToRows([['name', 'from', 'to'], ['Testland', 30, 39]], 'countryCodes');
    expect(res.rows[0]).toEqual({ _row: 2, name: 'Testland', firstCode: '30', lastCode: '39' });
  });
});

describe('jsonToRows', () => {
  it('reads a list of objects and rejects anything else', () => {
    const res = jsonToRows('[{"name":"A","barcodeNumber":5}]', 'companyCodes');
    expect(res.rows[0]).toEqual({ _row: 2, name: 'A', barcodeNumber: '5' });
    expect(() => jsonToRows('{"a":1}', 'companyCodes')).toThrow();
  });
});

describe('decodeText', () => {
  it('reads UTF-8 and falls back to Windows-1256 for Arabic Excel CSVs', () => {
    const utf8 = new TextEncoder().encode('مقاطعة');
    expect(decodeText(utf8.buffer as ArrayBuffer)).toBe('مقاطعة');
    // "مقاطعة" in Windows-1256
    const win = new Uint8Array([0xe3, 0xde, 0xc7, 0xd8, 0xda, 0xc9]);
    expect(decodeText(win.buffer)).toBe('مقاطعة');
  });
});

describe('templateCsv', () => {
  it('round-trips through the parser', () => {
    const rows = parseCsv(templateCsv('products'));
    expect(rows[0][0]).toBe('name');
    expect(tableToRows(rows, 'products').missingColumns).toEqual([]);
  });
});
