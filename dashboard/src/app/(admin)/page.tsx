'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/use-async';
import { isBoycott, timeAgo } from '@/lib/format';
import { BarList, Donut, LineChart } from '@/components/charts';
import { Icon, type IconName } from '@/components/icons';
import { ErrorBox, PageHeader, Skeleton } from '@/components/ui';

interface Stats {
  days: number;
  totals: { products: number; reports: number; companyCodes: number; countryCodes: number; denotions: number };
  productsByCategory: { category: string; count: number }[];
  boycottSplit: { value: string; count: number }[];
  reportsPerDay: { date: string; count: number }[];
  topReportedProducts: { id: number; name: string; image: string; reports: number }[];
  latestReports: { id: number; message: string; createdAt: string; product?: { id: number; name: string } }[];
}

const KPIS: { key: keyof Stats['totals']; label: string; icon: IconName; tint: string }[] = [
  { key: 'products', label: 'Products', icon: 'box', tint: 'bg-brand/10 text-brand' },
  { key: 'reports', label: 'Reports', icon: 'flag', tint: 'bg-danger/10 text-danger' },
  { key: 'companyCodes', label: 'Company codes', icon: 'hash', tint: 'bg-warn/10 text-warn' },
  { key: 'countryCodes', label: 'Country codes', icon: 'globe', tint: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  { key: 'denotions', label: 'Donations', icon: 'heart', tint: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' },
];

function Panel({ title, hint, className = '', children }: { title: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4">
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="text-xs text-mute">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function LoadingGrid() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {KPIS.map((k) => <Skeleton key={k.key} className="h-24" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-64 xl:col-span-2" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

export default function Overview() {
  const [days, setDays] = useState(14);
  const { data, error, loading, reload } = useAsync(() => api<Stats>('/admin/stats', { query: { days } }).then((r) => r.data), [days]);

  const header = (
    <PageHeader title="Overview" subtitle="What is happening in the app" action={
      <select aria-label="Range" className="input w-auto" value={days} onChange={(e) => setDays(+e.target.value)}>
        {[7, 14, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
      </select>
    } />
  );

  if (error) return <>{header}<ErrorBox message={error} onRetry={reload} /></>;
  if (loading && !data) return <>{header}<LoadingGrid /></>;
  if (!data) return null;

  const boycott = data.boycottSplit.filter((s) => isBoycott(s.value)).reduce((n, s) => n + s.count, 0);
  const safe = Math.max(0, data.totals.products - boycott);
  const inRange = data.reportsPerDay.reduce((n, d) => n + d.count, 0);

  return (
    <>
      {header}
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {KPIS.map((k) => (
          <div key={k.key} className="card flex items-center gap-4 p-4">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${k.tint}`}><Icon name={k.icon} /></span>
            <div className="min-w-0">
              <p className="truncate text-xs text-mute">{k.label}</p>
              <p className="text-2xl font-bold tabular-nums leading-tight">{data.totals[k.key]}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Reports per day" hint={`${inRange} in the last ${data.days} days`} className="xl:col-span-2">
          <LineChart data={data.reportsPerDay} />
        </Panel>
        <Panel title="Boycott split" hint="Share of products in the catalog">
          <Donut parts={[
            { label: 'Boycotted', value: boycott, color: 'rgb(200 55 55)' },
            { label: 'Not boycotted', value: safe, color: 'rgb(16 140 104)' },
          ]} />
        </Panel>
        <Panel title="Products by category" hint="Top categories">
          <BarList rows={data.productsByCategory.map((c) => ({ label: c.category, value: c.count }))} />
        </Panel>
        <Panel title="Most reported products">
          {data.topReportedProducts.length === 0 ? <p className="text-sm text-mute">No reports yet.</p> :
            <BarList rows={data.topReportedProducts.map((p) => ({ label: p.name, value: p.reports }))} />}
        </Panel>
        <Panel title="Latest reports">
          {data.latestReports.length === 0 ? <p className="text-sm text-mute">No reports yet.</p> : (
            <ul className="divide-y divide-line">
              {data.latestReports.map((r) => (
                <li key={r.id} className="py-3 text-sm first:pt-0 last:pb-0">
                  <p dir="auto" className="line-clamp-2">{r.message}</p>
                  <p className="mt-0.5 text-xs text-mute"><span dir="auto">{r.product?.name ?? 'Deleted product'}</span> · {timeAgo(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
