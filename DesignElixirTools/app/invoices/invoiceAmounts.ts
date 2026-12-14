import { Invoice } from '@/types/globalTypes';

// Shared by the invoice list and the invoices summary, so "paid" means the same in both.
// Number(): amounts can come back from the database as text.

const cents = (n: number) => Math.round(n * 100);

// Line items minus adjustments
export function invoiceTotal(invoice: Pick<Invoice, 'line_items_total' | 'adjustments'>): number {
  return (Number(invoice.line_items_total) || 0) - (Number(invoice.adjustments) || 0);
}

// Everything paid so far, across all payments
export function invoicePaid(invoice: Pick<Invoice, 'payments'>): number {
  const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
  return payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
}

// What's still owed (never below zero)
export function invoiceBalance(invoice: Pick<Invoice, 'line_items_total' | 'adjustments' | 'payments'>): number {
  return Math.max(cents(invoiceTotal(invoice)) - cents(invoicePaid(invoice)), 0) / 100;
}

// Paid in full: has a payment and the payments cover the total (compared in cents,
// so rounding like 99.999999 doesn't leave it "Partial")
export function isPaidInFull(invoice: Pick<Invoice, 'line_items_total' | 'adjustments' | 'payments'>): boolean {
  const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
  return payments.length > 0 && cents(invoicePaid(invoice)) >= cents(invoiceTotal(invoice));
}
