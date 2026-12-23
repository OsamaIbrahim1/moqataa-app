'use client';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { api, errorText } from '@/lib/api';
import { useAsync } from '@/lib/use-async';
import { Icon } from '@/components/icons';
import { ImportDialog } from '@/components/import-dialog';
import type { ImportKind } from '@/lib/import';
import { Confirm, Empty, ErrorBox, Modal, PageHeader, Skeleton, useToast } from '@/components/ui';

export interface Field { key: string; label: string; type?: 'text' | 'number' | 'url'; min?: number; max?: number }
interface Config {
  title: string;
  subtitle: string;
  singular: string;
  basePath: string; // e.g. /companyCode
  create: string;   // e.g. addCompanyCode
  update: string;   // e.g. updateCompanyCode (id is appended)
  remove: string;
  list: string;
  fields: Field[];
  /** when set, the page gets an "Import file" button */
  importKind?: ImportKind;
}
type Row = { id: number } & Record<string, string | number>;

/** One list + create/edit/delete screen driven by a field list, used for the three small resources. */
export function CrudPage({ cfg }: { cfg: Config }) {
  const { data, error, loading, reload } = useAsync(() => api<Row[]>(`${cfg.basePath}/${cfg.list}`).then((r) => r.data), [cfg.basePath]);
  const { readOnly } = useAuth();
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const toast = useToast();

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body: Record<string, string | number> = {};
    for (const f of cfg.fields) {
      const v = String(form.get(f.key) ?? '').trim();
      body[f.key] = f.type === 'number' ? Number(v) : v;
    }
    setBusy(true);
    setFormError('');
    try {
      if (editing === 'new') await api(`${cfg.basePath}/${cfg.create}`, { method: 'POST', body });
      else if (editing) await api(`${cfg.basePath}/${cfg.update}/${editing.id}`, { method: 'PUT', body });
      toast(editing === 'new' ? `${cfg.singular} added` : `${cfg.singular} updated`);
      setEditing(null);
      reload();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!toDelete) return;
    setBusy(true);
    try {
      await api(`${cfg.basePath}/${cfg.remove}/${toDelete.id}`, { method: 'DELETE' });
      toast(`${cfg.singular} deleted`);
      reload();
    } catch (err) {
      toast(errorText(err), 'err');
    } finally {
      setToDelete(null);
      setBusy(false);
    }
  }

  const current = editing && editing !== 'new' ? editing : null;
  return (
    <>
      <PageHeader title={cfg.title} subtitle={cfg.subtitle} action={readOnly ? undefined : <div className="flex flex-wrap gap-2">{cfg.importKind && <button className="btn-ghost" onClick={() => setImporting(true)}><Icon name="upload" className="h-4 w-4" />Import file</button>}<button className="btn-primary" onClick={() => { setFormError(''); setEditing('new'); }}><Icon name="plus" className="h-4 w-4" />Add {cfg.singular}</button></div>} />
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? (
        <div className="card space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : (
        <div className="card overflow-x-auto">
          {!data?.length ? <Empty title={`No ${cfg.title.toLowerCase()} yet`} hint={`Use “Add ${cfg.singular}” to create the first one.`} /> : (
            <table className="w-full">
              <thead><tr className="border-b border-line bg-line/20">{cfg.fields.map((f) => <th key={f.key} className="th">{f.label}</th>)}<th className="th"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.id} className="row">
                    {cfg.fields.map((f) => <td key={f.key} className="td max-w-xs truncate" dir="auto">{row[f.key]}</td>)}
                    <td className="td whitespace-nowrap text-end">
                      <span className="inline-flex gap-2">
                        {!readOnly && <button className="btn-icon" aria-label="Edit" title="Edit" onClick={() => { setFormError(''); setEditing(row); }}><Icon name="pencil" className="h-4 w-4" /></button>}
                        {!readOnly && <button className="btn-icon hover:text-danger" aria-label="Delete" title="Delete" onClick={() => setToDelete(row)}><Icon name="trash" className="h-4 w-4" /></button>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {importing && cfg.importKind && <ImportDialog kind={cfg.importKind} onClose={() => setImporting(false)} onDone={reload} />}
      {editing && (
        <Modal title={current ? `Edit ${cfg.singular}` : `Add ${cfg.singular}`} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-4">
            {formError && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{formError}</p>}
            {cfg.fields.map((f) => (
              <div key={f.key}>
                <label htmlFor={`f-${f.key}`} className="label">{f.label}</label>
                <input id={`f-${f.key}`} name={f.key} required dir="auto" type={f.type ?? 'text'} defaultValue={current ? String(current[f.key] ?? '') : ''} className="input" />
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </Modal>
      )}
      {toDelete && <Confirm title={`Delete ${cfg.singular}`} text="This cannot be undone." busy={busy} onYes={remove} onNo={() => setToDelete(null)} />}
    </>
  );
}
