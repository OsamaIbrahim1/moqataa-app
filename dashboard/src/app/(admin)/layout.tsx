'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { Shell } from '@/components/shell';
import { Spinner } from '@/components/ui';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { admin, ready } = useAuth();
  const router = useRouter();
  useEffect(() => { if (ready && !admin) router.replace('/login'); }, [ready, admin, router]);
  if (!ready || !admin) return <Spinner />;
  return <Shell>{children}</Shell>;
}
