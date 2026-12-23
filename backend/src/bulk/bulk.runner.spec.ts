import { strict as assert } from 'assert';
import { runBulkImport } from './bulk.runner';
import { companyKey, normalizeCompanyRow } from './bulk.util';

// A fake model: remembers what the runner asks it to write, and runs the "transaction" callback directly.
function fakeModel() {
  const calls: { bulkCreate: any[][]; update: any[]; transactions: number } = {
    bulkCreate: [],
    update: [],
    transactions: 0,
  };
  return {
    calls,
    sequelize: {
      transaction: async (fn: (t: unknown) => Promise<void>) => {
        calls.transactions++;
        await fn({ id: 'tx' });
      },
    },
    bulkCreate: async (rows: any[], opts: any) => {
      calls.bulkCreate.push([rows, opts]);
    },
    update: async (values: any, opts: any) => {
      calls.update.push([values, opts]);
    },
  };
}

const run = (
  model: any,
  rows: any[],
  over: Partial<{ mode: 'skip' | 'update'; dryRun: boolean }> = {},
) =>
  runBulkImport({
    model,
    rows,
    mode: over.mode ?? 'skip',
    dryRun: over.dryRun ?? false,
    adminId: 7,
    normalize: normalizeCompanyRow,
    keyOf: companyKey,
    findExisting: async (keys) =>
      new Map(keys.filter((k) => k === '222').map((k) => [k, 99])),
    forCreate: (v) => ({ name: v.name, barcodeNumber: v.barcodeNumber }),
    forUpdate: (v) => ({ name: v.name }),
  });

const rows = [
  { name: 'New Co', barcodeNumber: 111 },
  { name: 'Old Co renamed', barcodeNumber: 222 },
  { name: 'Broken', barcodeNumber: 'x' },
];

describe('runBulkImport', () => {
  it('creates new rows in one transaction, stamps the admin, and skips existing ones by default', async () => {
    const model = fakeModel();
    const res = await run(model, rows);
    assert.equal(res.created, 1);
    assert.equal(res.updated, 0);
    assert.equal(res.skipped.length, 1);
    assert.equal(res.failed.length, 1);
    assert.equal(model.calls.transactions, 1);
    assert.deepEqual(model.calls.bulkCreate[0][0], [
      { name: 'New Co', barcodeNumber: 111, adminId: 7 },
    ]);
    assert.equal(model.calls.update.length, 0);
  });

  it('updates existing rows only in update mode', async () => {
    const model = fakeModel();
    const res = await run(model, rows, { mode: 'update' });
    assert.equal(res.updated, 1);
    assert.equal(res.skipped.length, 0);
    assert.deepEqual(model.calls.update[0][0], { name: 'Old Co renamed' });
    assert.deepEqual(model.calls.update[0][1].where, { id: 99 });
  });

  it('a dry run reports the same numbers but writes nothing', async () => {
    const model = fakeModel();
    const res = await run(model, rows, { dryRun: true, mode: 'update' });
    assert.deepEqual([res.created, res.updated, res.dryRun], [1, 1, true]);
    assert.equal(model.calls.transactions, 0);
    assert.equal(model.calls.bulkCreate.length, 0);
    assert.equal(model.calls.update.length, 0);
  });

  it('does not open a transaction when there is nothing to write', async () => {
    const model = fakeModel();
    const res = await run(model, [{ name: 'Broken', barcodeNumber: 'x' }]);
    assert.equal(res.created, 0);
    assert.equal(model.calls.transactions, 0);
  });
});
