'use client';

import NextLink from 'next/link';
import { useState } from 'react';
import { InvoiceFields, PDFLineItem } from '@/types/globalTypes';
import InvoiceDocument from './InvoiceDocument';

interface Props {
  fields: InvoiceFields;
  items: PDFLineItem[];
  onSave: () => void;
  saving: boolean;
  isEdit: boolean;
}

export default function InvoiceHeader({ fields, items, onSave, saving, isEdit }: Props) {
  const [preparing, setPreparing] = useState(false);
  const fileName = `Invoice-${fields.toName || 'draft'}-${fields.invDate}.pdf`;

  // Builds the PDF from the form as it is right now (address, items, everything),
  // so the download never lags behind the last "Update PDF Preview"
  const download = async () => {
    setPreparing(true);
    try {
      const { pdf } = await import('@react-pdf/renderer');
      const blob = await pdf(<InvoiceDocument fields={fields} items={items} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('Could not build the PDF:', err);
    } finally {
      setPreparing(false);
    }
  };

  return (
    <div className='flex-center-spacebetween no-flex-grow full-width calculated-time-wrapper'>
      <div className='basic-padding'>
        <h2 className='no-text-spacing'>
          <NextLink href="/invoices" className='no-link-styling' style={{ opacity: 0.5 }}>Invoices</NextLink>
          &nbsp;| {isEdit ? 'View / Edit Invoice' : 'Create Invoice'}
        </h2>
        <p className='no-text-spacing' style={{ fontSize: '13px', opacity: 0.6, marginTop: '2px' }}>
          {fields.toName ? `Invoice for ${fields.toName}` : 'No client selected'}
          {fields.invNumber ? ` · #${fields.invNumber}` : ''}
        </p>
      </div>
      <div className='flex-center-end' style={{ gap: '8px' }}>
        <button onClick={onSave} disabled={saving} className='system-button'>
          {saving ? 'Saving…' : 'Save Invoice'}
        </button>
        <button onClick={download} disabled={preparing}>
          {preparing ? 'Preparing…' : '⬇ Download PDF'}
        </button>
      </div>
    </div>
  );
}
