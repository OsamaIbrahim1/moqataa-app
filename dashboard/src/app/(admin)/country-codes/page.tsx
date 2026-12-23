'use client';
import { CrudPage } from '@/components/crud-page';

export default function CountryCodes() {
  return <CrudPage cfg={{
    title: 'Country codes', subtitle: 'Barcode ranges that identify the country of origin', singular: 'country code', importKind: 'countryCodes',
    basePath: '/countryCode', list: 'getAllCountryCode', create: 'addCountryCode', update: 'updateCountryCode', remove: 'deleteCountryCode',
    fields: [{ key: 'name', label: 'Country' }, { key: 'firstCode', label: 'First code' }, { key: 'lastCode', label: 'Last code' }],
  }} />;
}
