'use client';
import { CrudPage } from '@/components/crud-page';

export default function CompanyCodes() {
  return <CrudPage cfg={{
    title: 'Company codes', subtitle: 'Barcode prefixes that identify a company', singular: 'company code', importKind: 'companyCodes',
    basePath: '/companyCode', list: 'getAllCompanyCode', create: 'addCompanyCode', update: 'updateCompanyCode', remove: 'deleteCompanyCode',
    fields: [{ key: 'name', label: 'Company' }, { key: 'barcodeNumber', label: 'Barcode number', type: 'number' }],
  }} />;
}
