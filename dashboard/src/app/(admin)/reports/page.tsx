'use client';
import { useState } from 'react';
import { api, errorText } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/use-async';
import { timeAgo } from '@/lib/format';
import { Icon } from '@/components/icons';
import { Confirm, Empty, ErrorBox, PageHeader, Pager, Skeleton, useToast } from '@/components/ui';

interface Report { id: number; message: string; createdAt: string; product?: { id: number; name: string } }

export default function ReportsPage() {
  const { readOnly } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useAsync(() => api<Report[]>('/report/getAllReports', { query: { page, size: 15 } }), [page]);

  async function remove() {
    if (!toDelete) return;
    setBusy(true);
    try {
      await api(`/report/deleteReport/${toDelete.id}`, { method: 'DELETE' });
      toast('Report deleted');
      reload();
    } catch (e) {
      toast(errorText(e), 'err');
    } finally {
      setToDelete(null);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Reports" subtitle="Problems reported by app users" />
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? (
        <div className="card space-y-3 p-4">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            {!data?.data.length ? <Empty title="No reports" hint="New reports from the app will show up here." /> : (
              <table className="w-full">
                <thead><tr className="border-b border-line bg-line/20"><th className="th">Message</th><th className="th">Product</th><th className="th">When</th><th className="th"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {data.data.map((r) => (
                    <tr key={r.id} className="row">
                      <td className="td max-w-md" dir="auto">{r.message}</td>
                      <td className="td font-medium" dir="auto">{r.product?.name ?? '—'}</td>
                      <td className="td whitespace-nowrap text-mute">{timeAgo(r.createdAt)}</td>
                      <td className="td text-end">
                        {!readOnly && <button className="btn-icon hover:text-danger" aria-label="Delete" title="Delete" onClick={() => setToDelete(r)}><Icon name="trash" className="h-4 w-4" /></button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {data?.meta && <Pager page={data.meta.page} pages={data.meta.pages} onPage={setPage} />}
        </div>
      )}
      {toDelete && <Confirm title="Delete report" text="This report will be removed permanently." busy={busy} onYes={remove} onNo={() => setToDelete(null)} />}
    </>
  );
}
