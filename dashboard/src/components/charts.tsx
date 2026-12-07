import { shortDate } from '@/lib/format';

export function LineChart({ data }: { data: { date: string; count: number }[] }) {
  const W = 640, H = 200, P = { l: 28, r: 8, t: 12, b: 24 };
  const max = Math.max(1, ...data.map((d) => d.count));
  const x = (i: number) => P.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - P.l - P.r));
  const y = (v: number) => P.t + (1 - v / max) * (H - P.t - P.b);
  const pts = data.map((d, i) => `${x(i)},${y(d.count)}`).join(' ');
  const area = data.length ? `${x(0)},${H - P.b} ${pts} ${x(data.length - 1)},${H - P.b}` : '';
  const ticks = [...new Set([0, Math.ceil(max / 2), max])]; // max = 1 would give [0, 1, 1]: duplicate keys
  const step = Math.max(1, Math.ceil(data.length / 6));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Reports per day" className="w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--line))" />
          <text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="rgb(var(--mute))">{t}</text>
        </g>
      ))}
      <polygon points={area} fill="rgb(var(--brand))" opacity="0.12" />
      <polyline points={pts} fill="none" stroke="rgb(var(--brand))" strokeWidth="2.5" strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={d.date}>
          <circle cx={x(i)} cy={y(d.count)} r="3" fill="rgb(var(--brand))"><title>{`${shortDate(d.date)}: ${d.count}`}</title></circle>
          {i % step === 0 && <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="rgb(var(--mute))">{shortDate(d.date)}</text>}
        </g>
      ))}
    </svg>
  );
}

export function BarList({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between text-sm">
            <span dir="auto" className="truncate">{r.label}</span>
            <span className="tabular-nums text-mute">{r.value}</span>
          </div>
          <div className="h-2 rounded-full bg-line">
            <div className="h-2 rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Donut({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 42, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 100 100" role="img" aria-label="Boycott split" className="h-32 w-32 -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="rgb(var(--line))" strokeWidth="14" />
        {total > 0 && parts.map((p) => {
          const len = (p.value / total) * C;
          const el = <circle key={p.label} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </svg>
      <ul className="space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: p.color }} />
            <span>{p.label}</span>
            <span className="tabular-nums text-mute">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
