'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { Icon, type IconName } from './icons';

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Overview', icon: 'home' },
  { href: '/products', label: 'Products', icon: 'box' },
  { href: '/reports', label: 'Reports', icon: 'flag' },
  { href: '/company-codes', label: 'Company codes', icon: 'hash' },
  { href: '/country-codes', label: 'Country codes', icon: 'globe' },
  { href: '/donations', label: 'Donations', icon: 'heart' },
];

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);
  return (
    <button
      className="btn-ghost w-full justify-start"
      onClick={() => {
        const next = !dark;
        document.documentElement.classList.toggle('dark', next);
        try { localStorage.setItem('moqataa.theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
        setDark(next);
      }}
    >
      <Icon name={dark ? 'sun' : 'moon'} className="h-4 w-4" />
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  );
}

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand/70 text-lg font-bold text-white shadow-sm">م</span>
      <span className="leading-tight">
        <span className="block text-base font-bold">Moqataa</span>
        <span className="block text-[11px] text-mute">Admin dashboard</span>
      </span>
    </span>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { admin, signOut, readOnly } = useAuth();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  return (
    <div className="min-h-screen lg:flex">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-card/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button className="btn-icon" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'x' : 'menu'} />
        </button>
      </header>

      <aside className={`${open ? 'flex' : 'hidden'} w-full shrink-0 flex-col border-line bg-card p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:border-e`}>
        <div className="mb-8 hidden px-1 lg:block"><Logo /></div>
        <nav className="space-y-1">
          {NAV.map((n) => {
            const active = n.href === '/' ? path === '/' : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? 'bg-brand/10 font-semibold text-brand' : 'text-mute hover:bg-line/50 hover:text-ink'}`}>
                {active && <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-brand" />}
                <Icon name={n.icon} className="h-[18px] w-[18px]" />
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 space-y-2 border-t border-line pt-4 lg:mt-auto">
          <div className="flex items-center gap-3 px-1 pb-1">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-sm font-semibold text-brand">
              {(admin?.name || admin?.email || '?').charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 leading-tight">
              <span dir="auto" className="block truncate text-sm font-medium">{admin?.name || 'Admin'}</span>
              <span className="block truncate text-xs text-mute">{readOnly ? 'Demo · read-only' : admin?.email}</span>
            </span>
          </div>
          <ThemeToggle />
          <button className="btn-ghost w-full justify-start" onClick={signOut}>
            <Icon name="logout" className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">
        <div className="mx-auto max-w-7xl animate-fade-in">{children}</div>
      </main>
    </div>
  );
}
