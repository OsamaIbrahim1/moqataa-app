'use client';
import { CrudPage } from '@/components/crud-page';

export default function Donations() {
  return <CrudPage cfg={{
    title: 'Donations', subtitle: 'Donation links shown in the app', singular: 'donation',
    basePath: '/denotion', list: 'getAllDenotion', create: 'createDenotion', update: 'updateDenotion', remove: 'deleteDenotion',
    fields: [{ key: 'name', label: 'Name' }, { key: 'image', label: 'Image URL', type: 'url' }, { key: 'link', label: 'Link', type: 'url' }],
  }} />;
}
