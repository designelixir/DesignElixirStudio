'use client';

import { useEffect, useState } from 'react';
import { fetchInvoicesAction } from '@/app/actions/invoiceActions';
import { Invoice } from '@/types/globalTypes';
import { invoiceTotal, invoicePaid, invoiceBalance, isPaidInFull } from './invoiceAmounts';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const round = (n: number) => Math.round(n * 100) / 100;

export interface InvoicesSummaryData {
  paidCount: number;    // invoices dated in the year, paid in full
  paidTotal: number;    // their totals
  receivedTotal: number; // every payment received in the year (partial ones too, any invoice)
  receivedCount: number;
  unpaidCount: number;  // invoices not paid in full, any year
  unpaidBalance: number; // what's still owed on them, after partial payments
  partialCount: number; // of those, how many have a partial payment
  partialPaid: number;  // and how much has come in on them
}

// Year from 'YYYY-MM-DD' (or a timestamp) without a time zone shift
const yearOf = (day: string | null | undefined) => (day ? day.slice(0, 4) : '');

export function summarizeInvoices(invoices: Invoice[], year: number): InvoicesSummaryData {
  const y = String(year);
  const s: InvoicesSummaryData = {
    paidCount: 0, paidTotal: 0, receivedTotal: 0, receivedCount: 0,
    unpaidCount: 0, unpaidBalance: 0, partialCount: 0, partialPaid: 0,
  };
  for (const invoice of invoices) {
    for (const p of Array.isArray(invoice.payments) ? invoice.payments : []) {
      if (yearOf(p.date_received) === y) {
        s.receivedTotal += Number(p.amount) || 0;
        s.receivedCount += 1;
      }
    }
    if (isPaidInFull(invoice)) {
      if (yearOf(invoice.invoice_date) === y) {
        s.paidCount += 1;
        s.paidTotal += invoiceTotal(invoice);
      }
    } else if (invoiceTotal(invoice) > 0) {
      s.unpaidCount += 1;
      s.unpaidBalance += invoiceBalance(invoice);
      const paid = invoicePaid(invoice);
      if (paid > 0) {
        s.partialCount += 1;
        s.partialPaid += paid;
      }
    }
  }
  return {
    ...s,
    paidTotal: round(s.paidTotal),
    receivedTotal: round(s.receivedTotal),
    unpaidBalance: round(s.unpaidBalance),
    partialPaid: round(s.partialPaid),
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Every year with an invoice or payment, newest first (always includes this year)
function yearsWithActivity(invoices: Invoice[]): number[] {
  const thisYear = new Date().getFullYear();
  let earliest = thisYear;
  for (const invoice of invoices) {
    const dates = [invoice.invoice_date, ...(Array.isArray(invoice.payments) ? invoice.payments.map((p) => p.date_received) : [])];
    for (const d of dates) {
      const y = Number(yearOf(d));
      if (y > 1900 && y < earliest) earliest = y;
    }
  }
  return Array.from({ length: thisYear - earliest + 1 }, (_, i) => thisYear - i);
}

// Payments received in a year (pick the year by clicking it) and what's still owed
export default function InvoicesSummary() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [pickingYear, setPickingYear] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchInvoicesAction({})
      .then((list) => {
        if (!cancelled) setInvoices(list);
      })
      .catch((err) => {
        console.error('Error loading invoices summary:', err);
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the summary');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p style={{ color: 'red' }}>{error}</p>;
  if (!invoices) return null;
  const s = summarizeInvoices(invoices, year);

  const years = yearsWithActivity(invoices);

  return (
    <div className='flex-start-start flex-wrap invoices-summary' style={{ gap: '40px', marginBottom: '25px' }}>
      <div className='invoices-summary-paid'>
        <h6 style={{ margin: 0 }}>
          Received in{' '}
          {pickingYear ? (
            <select
              autoFocus
              value={year}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setPickingYear(false);
              }}
              onBlur={() => setPickingYear(false)}
              aria-label='Year'
              style={{ fontSize: 'inherit' }}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          ) : (
            <button
              type='button'
              className='invoices-summary-year'
              onClick={() => setPickingYear(true)}
              title='Change year'
              style={{ font: 'inherit', padding: 0, border: 'none', background: 'none', textDecoration: 'underline dotted', marginLeft: '0px', cursor: 'pointer', color: 'var(--lavendar)' }}
            >
              {year}
            </button>
          )}
        </h6>
        <h2 style={{ margin: '4px 0 0', color: 'green' }}>{currency.format(s.receivedTotal)}</h2>
        <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#666' }}>
          {plural(s.receivedCount, 'payment')}
          <br />
          {plural(s.paidCount, 'invoice')} dated {year} paid in full ({currency.format(s.paidTotal)})
        </p>
      </div>
      <div className='invoices-summary-unpaid'>
        <h6 style={{ margin: 0 }}>Unpaid</h6>
        <h2 style={{ margin: '4px 0 0', color: s.unpaidBalance > 0 ? '#b35c00' : undefined }}>
          {currency.format(s.unpaidBalance)}
        </h2>
        <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#666' }}>
          {plural(s.unpaidCount, 'invoice')} outstanding
          {s.partialCount > 0 && (
            <>
              <br />
              after {currency.format(s.partialPaid)} in partial payments on {s.partialCount}
            </>
          )}
        </p>
      </div>
    </div>
  );
}
