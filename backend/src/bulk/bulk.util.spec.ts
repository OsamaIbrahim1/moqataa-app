import { strict as assert } from 'assert';
import {
  capResult,
  chunk,
  companyKey,
  normalizeCompanyRow,
  normalizeCountryRow,
  normalizeProductRow,
  prepareRows,
  productKey,
} from './bulk.util';

describe('normalizeProductRow', () => {
  it('accepts a full row and maps yes/no to the values the app uses', () => {
    const r = normalizeProductRow({
      name: ' Cola ',
      category: 'مشروبات',
      country: 'USA',
      boycott: 'Yes',
      rate: '4,5',
      image: 'https://x.test/a.png',
      boycottReason: 'reason',
    });
    assert.ok(r.ok);
    if (r.ok) {
      assert.equal(r.value.name, 'Cola');
      assert.equal(r.value.Boycott, 'نعم');
      assert.equal(r.value.rate, 4.5);
    }
  });

  it('accepts the seed spelling "ratign" and the "Boycott" column', () => {
    const r = normalizeProductRow({
      name: 'ab',
      category: 'cd',
      country: 'ef',
      Boycott: 'لا',
      ratign: 4.3,
    });
    assert.ok(r.ok);
    if (r.ok) assert.deepEqual([r.value.Boycott, r.value.rate], ['لا', 4.3]);
  });

  it('leaves optional fields out so an update never blanks them', () => {
    const r = normalizeProductRow({
      name: 'ab',
      category: 'cd',
      country: 'ef',
      boycott: 'no',
    });
    assert.ok(r.ok);
    if (r.ok)
      assert.deepEqual(Object.keys(r.value).sort(), [
        'Boycott',
        'category',
        'country',
        'name',
      ]);
  });

  it('lists every problem of a row', () => {
    const r = normalizeProductRow({
      name: 'a',
      category: '',
      country: 'ef',
      boycott: 'maybe',
      rate: 9,
      image: 'javascript:alert(1)',
    });
    assert.ok(!r.ok);
    if ('errors' in r) {
      assert.equal(r.errors.length, 5);
      assert.ok(r.errors.some((e) => e.startsWith('image must be a link')));
    }
  });
});

describe('normalizeCompanyRow', () => {
  it('needs a whole barcode number', () => {
    assert.ok(
      normalizeCompanyRow({ name: 'Nestle', barcodeNumber: 50003329 }).ok,
    );
    assert.ok(
      normalizeCompanyRow({ name: 'Nestle', barcodeNumber: '1048' }).ok,
    );
    assert.ok(
      !normalizeCompanyRow({ name: 'Nestle', barcodeNumber: 'abc' }).ok,
    );
    assert.ok(
      !normalizeCompanyRow({ name: 'Nestle', barcodeNumber: '99999999999' }).ok,
    );
    assert.ok(!normalizeCompanyRow({ name: 'Nestle' }).ok);
  });
});

describe('normalizeCountryRow', () => {
  it('restores the leading zeros a spreadsheet removed', () => {
    const r = normalizeCountryRow({
      name: 'United States drugs',
      firstCode: 30,
      lastCode: 39,
    });
    assert.ok(r.ok);
    if (r.ok)
      assert.deepEqual([r.value.firstCode, r.value.lastCode], ['030', '039']);
  });

  it('rejects a range that runs backwards and non-digit codes', () => {
    assert.ok(
      !normalizeCountryRow({ name: 'Egypt', firstCode: '630', lastCode: '622' })
        .ok,
    );
    assert.ok(
      !normalizeCountryRow({ name: 'Egypt', firstCode: 'x', lastCode: '622' })
        .ok,
    );
  });
});

describe('prepareRows', () => {
  it('reports spreadsheet row numbers, repeats and failures', () => {
    const rows = [
      { name: 'Nestle', barcodeNumber: 1 },
      { name: 'Bad', barcodeNumber: 'x' },
      { name: 'Nestle again', barcodeNumber: 1 },
      { _row: 40, name: 'Other', barcodeNumber: 2 },
    ];
    const { items, failed, skipped } = prepareRows(
      rows,
      normalizeCompanyRow,
      companyKey,
    );
    assert.deepEqual(
      items.map((i) => i.row),
      [2, 40],
    );
    assert.deepEqual(
      failed.map((f) => f.row),
      [3],
    );
    assert.deepEqual(skipped, [
      { row: 4, reason: 'repeated in the file (same as row 2)' },
    ]);
  });

  it('matches product names without caring about case', () => {
    const rows = [
      { name: 'Cola', category: 'cc', country: 'cc', boycott: 'no' },
      { name: 'COLA', category: 'cc', country: 'cc', boycott: 'no' },
    ];
    const { items, skipped } = prepareRows(
      rows,
      normalizeProductRow,
      productKey,
    );
    assert.equal(items.length, 1);
    assert.equal(skipped.length, 1);
  });

  it('survives rows that are not objects', () => {
    const { failed } = prepareRows(
      [null as never, 5 as never],
      normalizeCompanyRow,
      companyKey,
    );
    assert.equal(failed.length, 2);
  });
});

describe('helpers', () => {
  it('chunk splits a list', () =>
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]));
  it('capResult trims the long lists', () => {
    const failed = Array.from({ length: 150 }, (_, i) => ({
      row: i,
      errors: ['x'],
    }));
    const out = capResult({
      dryRun: true,
      mode: 'skip',
      total: 150,
      created: 0,
      updated: 0,
      skipped: [],
      failed,
    });
    assert.equal(out.failed.length, 100);
  });
});
