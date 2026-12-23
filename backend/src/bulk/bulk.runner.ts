import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import {
  BulkResult,
  Prepared,
  RawRow,
  RowFailure,
  RowSkip,
  capResult,
  chunk,
  prepareRows,
} from './bulk.util';

interface Options<T> {
  model: any; // the sequelize-typescript model class
  rows: RawRow[];
  mode: 'skip' | 'update';
  dryRun: boolean;
  normalize: (
    raw: RawRow,
  ) => { ok: true; value: T } | { ok: false; errors: string[] };
  keyOf: (value: T) => string;
  /** Looks up rows that already exist for these keys and returns key -> id. */
  findExisting: (keys: string[]) => Promise<Map<string, number>>;
  /** Columns written for a new row (the runner adds adminId). */
  forCreate: (value: T) => Record<string, unknown>;
  /** Columns changed on an existing row in "update" mode. */
  forUpdate: (value: T) => Record<string, unknown>;
  adminId: number;
}

/**
 * Shared flow of the three imports: validate, find what already exists, then create and update in ONE transaction,
 * so a file is imported completely or not at all. With dryRun it does everything except the writes.
 */
export async function runBulkImport<T>(o: Options<T>): Promise<BulkResult> {
  const { items, failed, skipped } = prepareRows(o.rows, o.normalize, o.keyOf);

  const existing = new Map<string, number>();
  for (const keys of chunk(
    items.map((i) => i.key),
    500,
  )) {
    for (const [k, id] of await o.findExisting(keys)) existing.set(k, id);
  }

  const toCreate: Prepared<T>[] = [];
  const toUpdate: { item: Prepared<T>; id: number }[] = [];
  const skippedAll: RowSkip[] = [...skipped];
  for (const item of items) {
    const id = existing.get(item.key);
    if (id === undefined) toCreate.push(item);
    else if (o.mode === 'update') toUpdate.push({ item, id });
    else
      skippedAll.push({
        row: item.row,
        reason: 'already exists (use "update existing" to change it)',
      });
  }

  if (!o.dryRun && (toCreate.length || toUpdate.length)) {
    const sequelize: Sequelize = o.model.sequelize;
    await sequelize.transaction(async (t: Transaction) => {
      for (const part of chunk(toCreate, 200)) {
        await o.model.bulkCreate(
          part.map((i) => ({ ...o.forCreate(i.value), adminId: o.adminId })),
          { transaction: t },
        );
      }
      for (const { item, id } of toUpdate) {
        await o.model.update(o.forUpdate(item.value), {
          where: { id },
          transaction: t,
        });
      }
    });
  }

  const failedSorted: RowFailure[] = [...failed].sort((a, b) => a.row - b.row);
  skippedAll.sort((a, b) => a.row - b.row);
  return capResult({
    dryRun: o.dryRun,
    mode: o.mode,
    total: o.rows.length,
    created: toCreate.length,
    updated: toUpdate.length,
    skipped: skippedAll,
    failed: failedSorted,
  });
}
