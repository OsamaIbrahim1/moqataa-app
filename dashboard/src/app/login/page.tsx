'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/api';
import { Icon } from '@/components/icons';

export default function LoginPage() {
  const { admin, ready, signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (ready && admin) router.replace('/'); }, [ready, admin, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
      router.replace('/');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#0b5d44] via-[#107a5a] to-[#14946c] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -end-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -start-16 h-96 w-96 rounded-full bg-black/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/15 text-xl font-bold backdrop-blur">م</span>
          <span className="text-xl font-bold">Moqataa</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight">Know what you buy.</h2>
          <p className="mt-4 text-white/80">
            Manage the products, reports and barcodes that power the Moqataa app, used by more than 50,000 people on Google Play.
          </p>
        </div>
        <p className="relative text-xs text-white/60">Admin access only</p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="animate-slide-up w-full max-w-sm space-y-5">
          <div>
            <span className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-brand text-xl font-bold text-white shadow-soft lg:hidden">م</span>
            <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
            <p className="mt-1 text-sm text-mute">Sign in to manage products and reports</p>
          </div>

          {error && <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 p-3 text-sm text-danger"><Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}

          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" type="email" required autoComplete="username" placeholder="admin@example.com" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          <div>
            <label htmlFor="password" className="label">Password</label>
            <div className="relative">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                required
                autoComplete="current-password"
                className="input pe-11"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
                className="absolute inset-y-0 end-0 grid w-11 place-items-center rounded-e-xl text-mute transition hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <Icon name={show ? 'eyeOff' : 'eye'} className="h-5 w-5" />
              </button>
            </div>
          </div>

          <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </main>
    </div>
  );
}
