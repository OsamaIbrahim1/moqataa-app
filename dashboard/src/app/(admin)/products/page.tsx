'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { api, errorText } from '@/lib/api';
import { useAsync } from '@/lib/use-async';
import { isBoycott } from '@/lib/format';
import { Icon } from '@/components/icons';
import { ImportDialog } from '@/components/import-dialog';
import { Avatar, Badge, Confirm, Empty, ErrorBox, Modal, PageHeader, Pager, Skeleton, useToast } from '@/components/ui';

interface Product {
  id: number; name: string; image: string; country: string; category: string; rate: number; Boycott: string; boycottReason: string;
}
const SIZE = 12;

export default function ProductsPage() {
  const { readOnly } = useAuth();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [boycott, setBoycott] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  // wait for the typing to stop before asking the server
  useEffect(() => {
    const t = setTimeout(() => { setSearch(q.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const categories = useAsync(() => api<string[]>('/product/categories').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(
    () => api<Product[]>('/product/getAllProduct', { query: { q: search, category, boycott, page, size: SIZE } }),
    [search, category, boycott, page],
  );

  async function remove() {
    if (!toDelete) return;
    setBusy(true);
    try {
      await api(`/product/deleteProduct/${toDelete.id}`, { method: 'DELETE' });
      toast('Product deleted');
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
      <PageHeader title="Products" subtitle="Everything the app can look up" action={readOnly ? undefined : <div className="flex flex-wrap gap-2"><button className="btn-ghost" onClick={() => setImporting(true)}><Icon name="upload" className="h-4 w-4" />Import file</button><button className="btn-primary" onClick={() => setEditing('new')}><Icon name="plus" className="h-4 w-4" />Add product</button></div>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
          <input aria-label="Search products" placeholder="Search by name…" dir="auto" className="input ps-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select aria-label="Category" className="input" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {(categories.data ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Boycott status" className="input" value={boycott} onChange={(e) => { setBoycott(e.target.value); setPage(1); }}>
          <option value="">Any status</option>
          <option value="نعم">Boycotted</option>
          <option value="لا">Not boycotted</option>
        </select>
      </div>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? (
        <div className="card space-y-3 p-4">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
          {!data?.data.length ? <Empty title="No products found" hint="Try a different search or filter." /> : (
            <table className="w-full">
              <thead><tr className="border-b border-line bg-line/20"><th className="th">Product</th><th className="th">Category</th><th className="th">Country</th><th className="th">Rate</th><th className="th">Status</th><th className="th"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.data.map((p) => (
                  <tr key={p.id} className="row">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <Avatar name={p.name} src={p.image} className="h-10 w-10" />
                        <span dir="auto" className="font-medium">{p.name}</span>
                      </div>
                    </td>
                    <td className="td text-mute" dir="auto">{p.category}</td>
                    <td className="td text-mute" dir="auto">{p.country}</td>
                    <td className="td">
                      <span className="inline-flex items-center gap-1 tabular-nums"><Icon name="star" className="h-3.5 w-3.5 text-warn" />{p.rate}</span>
                    </td>
                    <td className="td">{isBoycott(p.Boycott) ? <Badge tone="danger">Boycotted</Badge> : <Badge tone="ok">Not boycotted</Badge>}</td>
                    <td className="td whitespace-nowrap text-end">
                      <span className="inline-flex gap-2">
                        {!readOnly && <button className="btn-icon" aria-label="Edit" title="Edit" onClick={() => setEditing(p)}><Icon name="pencil" className="h-4 w-4" /></button>}
                        {!readOnly && <button className="btn-icon hover:text-danger" aria-label="Delete" title="Delete" onClick={() => setToDelete(p)}><Icon name="trash" className="h-4 w-4" /></button>}
                      </span>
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
      {importing && <ImportDialog kind="products" onClose={() => setImporting(false)} onDone={() => { categories.reload(); reload(); }} />}
      {editing && <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {toDelete && <Confirm title="Delete product" text={`“${toDelete.name}” and its reports will be removed.`} busy={busy} onYes={remove} onNo={() => setToDelete(null)} />}
    </>
  );
}

function ProductForm({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [image, setImage] = useState(product?.image ?? '');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function upload(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.append('image', file);
    setUploading(true);
    setError('');
    try {
      const { data } = await api<{ url: string }>('/product/uploadImage', { method: 'POST', form });
      setImage(data.url);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: String(f.get('name')).trim(),
      image,
      country: String(f.get('country')).trim(),
      category: String(f.get('category')).trim(),
      rate: Number(f.get('rate')),
      Boycott: String(f.get('Boycott')),
      boycottReason: String(f.get('boycottReason')).trim(),
    };
    setBusy(true);
    setError('');
    try {
      if (product) await api(`/product/updateProduct/${product.id}`, { method: 'PUT', body });
      else await api('/product/createProduct', { method: 'POST', body });
      toast(product ? 'Product updated' : 'Product created');
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={product ? 'Edit product' : 'Add product'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        <div><label htmlFor="p-name" className="label">Name</label><input id="p-name" name="name" required minLength={3} maxLength={30} dir="auto" className="input" defaultValue={product?.name} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="p-category" className="label">Category</label><input id="p-category" name="category" required minLength={3} maxLength={30} dir="auto" className="input" defaultValue={product?.category} /></div>
          <div><label htmlFor="p-country" className="label">Country</label><input id="p-country" name="country" required minLength={3} maxLength={30} dir="auto" className="input" defaultValue={product?.country} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="p-rate" className="label">Rate (1–5)</label><input id="p-rate" name="rate" type="number" step="0.1" min={1} max={5} required className="input" defaultValue={product?.rate ?? 3} /></div>
          <div>
            <label htmlFor="p-boycott" className="label">Boycotted?</label>
            <select id="p-boycott" name="Boycott" className="input" defaultValue={product?.Boycott ?? 'نعم'}><option value="نعم">Yes (نعم)</option><option value="لا">No (لا)</option></select>
          </div>
        </div>
        <div><label htmlFor="p-reason" className="label">Reason</label><textarea id="p-reason" name="boycottReason" required minLength={5} maxLength={1000} dir="auto" rows={2} className="input" defaultValue={product?.boycottReason} /></div>
        <div>
          <label htmlFor="p-image" className="label">Image URL</label>
          <input id="p-image" required type="url" className="input" value={image} onChange={(e) => setImage(e.target.value)} />
          <div className="mt-2 flex items-center gap-3">
            {image && <Avatar name="" src={image} className="h-12 w-12" />}
          <label className="btn-ghost cursor-pointer">
            <Icon name="upload" className="h-4 w-4" />
            {uploading ? 'Uploading…' : 'Upload image'}
            <input type="file" accept="image/*" className="sr-only" aria-label="Upload image" onChange={(e) => upload(e.target.files?.[0])} />
          </label>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || uploading}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
