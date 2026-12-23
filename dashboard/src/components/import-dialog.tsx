'use client';
import { useEffect, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { KINDS, MAX_ROWS, readImportFile, templateCsv, type ImportKind, type ImportResult, type TableResult } from '@/lib/import';
import { Icon } from '@/components/icons';
import { Modal, useToast } from '@/components/ui';

type Step = 'pick' | 'checking' | 'review' | 'saving' | 'done';

/**
 * Pick a file, see exactly what would happen (a dry run on the server), then confirm.
 * Nothing is written until the person presses "Import".
 */
export function ImportDialog({ kind, onClose, onDone }: { kind: ImportKind; onClose: () => void; onDone: () => void }) {
  const cfg = KINDS[kind];
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('pick');
  const [fileName, setFileName] = useState('');
  const [table, setTable] = useState<TableResult | null>(null);
  const [update, setUpdate] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');

  const rows = table?.rows ?? [];
  const blocked = !table || table.missingColumns.length > 0 || rows.length === 0 || table.tooMany;

  async function check(next: TableResult, mode: 'skip' | 'update') {
    setStep('checking');
    setError('');
    try {
      const res = await api<ImportResult>(cfg.endpoint, { method: 'POST', body: { rows: next.rows, mode, dryRun: true } });
      setResult(res.data);
      setStep('review');
    } catch (e) {
      setError(errorText(e));
      setStep('pick');
    }
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    setError('');
    setResult(null);
    setFileName(file.name);
    try {
      const parsed = await readImportFile(file, kind);
      setTable(parsed);
      if (parsed.missingColumns.length || !parsed.rows.length || parsed.tooMany) return; // the problem is shown below
      await check(parsed, update ? 'update' : 'skip');
    } catch (e) {
      setTable(null);
      setError(e instanceof Error ? e.message : 'Could not read this file.');
    }
  }

  // changing the option re-checks, so the numbers always match what "Import" will do
  useEffect(() => {
    if (step === 'review' && table) void check(table, update ? 'update' : 'skip');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [update]);

  async function run() {
    if (!table) return;
    setStep('saving');
    setError('');
    try {
      const res = await api<ImportResult>(cfg.endpoint, { method: 'POST', body: { rows: table.rows, mode: update ? 'update' : 'skip', dryRun: false } });
      setResult(res.data);
      setStep('done');
      toast(`Imported: ${res.data.created} added, ${res.data.updated} updated`);
      onDone();
    } catch (e) {
      setError(errorText(e));
      setStep('review');
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([templateCsv(kind)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const busy = step === 'checking' || step === 'saving';
  return (
    <Modal title={`Import ${cfg.label}`} onClose={onClose} wide>
      <div className="space-y-4 text-sm">
        {step !== 'done' && (
          <>
            <p className="text-mute">
              Choose a CSV, Excel (.xlsx) or JSON file. The first row must be the column names.
              Required: <b>{cfg.required.join(', ')}</b>{cfg.optional.length ? <>. Optional: {cfg.optional.join(', ')}</> : null}.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input ref={input} type="file" accept=".csv,.xlsx,.json,text/csv" className="sr-only" aria-label="Choose a file" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
              <button type="button" className="btn-primary" disabled={busy} onClick={() => input.current?.click()}>
                <Icon name="upload" className="h-4 w-4" />{fileName ? 'Choose another file' : 'Choose a file'}
              </button>
              <button type="button" className="btn-ghost" onClick={downloadTemplate}>Download a template</button>
              {fileName && <span className="truncate text-mute" dir="auto">{fileName}</span>}
            </div>
          </>
        )}

        {error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-danger">{error}</p>}

        {table && step !== 'done' && (
          <>
            {table.missingColumns.length > 0 && (
              <p role="alert" className="rounded-xl bg-danger/10 p-3 text-danger">
                Missing column{table.missingColumns.length > 1 ? 's' : ''}: <b>{table.missingColumns.join(', ')}</b>. Check the first row of the file or download the template.
              </p>
            )}
            {table.missingColumns.length === 0 && rows.length === 0 && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-danger">The file has no data rows.</p>}
            {table.tooMany && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-danger">The file has more than {MAX_ROWS} rows. Split it into smaller files.</p>}
            {table.ignoredColumns.length > 0 && (
              <p className="rounded-xl bg-warn/10 p-3 text-warn">These columns are not used and will be ignored: {table.ignoredColumns.join(', ')}.</p>
            )}
          </>
        )}

        {busy && <p className="text-mute" role="status">{step === 'checking' ? 'Checking the file…' : 'Importing…'}</p>}

        {result && (step === 'review' || step === 'saving') && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Will be added" value={result.created} tone="ok" />
              <Stat label="Will be updated" value={result.updated} tone="ok" />
              <Stat label="Skipped" value={result.skipped.length} tone="mute" />
              <Stat label="Problems" value={result.failed.length} tone={result.failed.length ? 'danger' : 'mute'} />
            </div>

            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={update} disabled={busy} onChange={(e) => setUpdate(e.target.checked)} />
              <span>Update rows that already exist <span className="text-mute">(only the columns that are filled in the file change)</span></span>
            </label>

            {result.failed.length > 0 && (
              <Problems title="Rows with problems (these are not imported)" tone="danger" items={result.failed.map((f) => ({ row: f.row, text: f.errors.join('; ') }))} />
            )}
            {result.skipped.length > 0 && (
              <Problems title="Skipped rows" tone="mute" items={result.skipped.map((s) => ({ row: s.row, text: s.reason }))} />
            )}
            {result.total > 0 && result.created + result.updated === 0 && <p className="text-mute">Nothing to import with these settings.</p>}
          </div>
        )}

        {step === 'done' && result && (
          <div className="space-y-3">
            <p className="rounded-xl bg-ok/10 p-3 text-ok" role="status">
              Done. {result.created} added, {result.updated} updated, {result.skipped.length} skipped, {result.failed.length} with problems.
            </p>
            {result.failed.length > 0 && <Problems title="Rows with problems (not imported)" tone="danger" items={result.failed.map((f) => ({ row: f.row, text: f.errors.join('; ') }))} />}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>{step === 'done' ? 'Close' : 'Cancel'}</button>
          {(step === 'review' || step === 'saving') && result && (
            <button type="button" className="btn-primary" disabled={busy || blocked || result.created + result.updated === 0} onClick={() => void run()}>
              {step === 'saving' ? 'Importing…' : `Import ${result.created + result.updated} ${cfg.label}`}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: 'ok' | 'danger' | 'mute' }) {
  const color = tone === 'ok' ? 'text-ok' : tone === 'danger' ? 'text-danger' : 'text-mute';
  return (
    <div className="rounded-xl border border-line p-3">
      <div className={`text-2xl font-bold tabular-nums ${color}`}>{value}</div>
      <div className="text-xs text-mute">{label}</div>
    </div>
  );
}

function Problems({ title, items, tone }: { title: string; items: { row: number; text: string }[]; tone: 'danger' | 'mute' }) {
  return (
    <details open={tone === 'danger'} className="rounded-xl border border-line">
      <summary className="cursor-pointer select-none p-3 font-medium">{title} ({items.length})</summary>
      <ul className="max-h-48 space-y-1 overflow-y-auto border-t border-line p-3">
        {items.map((it, i) => (
          <li key={i} className={tone === 'danger' ? 'text-danger' : 'text-mute'}><b>Row {it.row}:</b> <span dir="auto">{it.text}</span></li>
        ))}
      </ul>
    </details>
  );
}
