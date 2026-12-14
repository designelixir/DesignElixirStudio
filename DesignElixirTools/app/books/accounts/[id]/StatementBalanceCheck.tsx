'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Account, Statement, Transaction } from '@/types/globalTypes';
import { getStatementFileUrlAction, saveStatementBalancesAction } from '@/app/actions/statementActions';
import { extractPdfRows } from '@/app/books/statements/[id]/pdfText';
import { STATEMENT_FORMATS, formatKeyForAccount } from '@/app/books/statements/[id]/statementFormats';
import { formatDay } from '@/app/books/statements/formatDay';
import { isOwedBalance, localDay } from '../accountBalance';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const round = (n: number) => Math.round(n * 100) / 100;
const GREEN = '#3a9d4f';
const ORANGE = '#b35c00';

interface Props {
  account: Account;
  statements: Statement[];     // this account's
  transactions: Transaction[]; // this account's
  onBalancesRead: () => void;
}

interface Row {
  statement: Statement;
  printedPrevious: number | null;
  printedNew: number | null;
  linesNet: number;        // what this statement's own transactions add up to
  linesOff: number | null; // linesNet − (printed new − printed previous)
  app: number | null;      // the app's balance at the statement's close (null: before the opening date)
  off: number | null;      // app − printed new
  jump: number | null;     // how much `off` changed since the previous checked statement
  notes: string[];
}

// The day after a YYYY-MM-DD day
const nextDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d + 1).toISOString());
};

/*
  Checks the account against the balances printed on its statements.

  For each statement: the app's balance at its close (opening balance + every
  transaction up to then) next to the "New Balance" the bank printed. A
  transaction imported from a statement counts at that statement's close, not on
  its own date, because banks often list a purchase from the day before the
  period on the next statement. Transactions added by hand count on their date.

  The first row where the difference changes is where the problem is: a
  duplicate import, a missing statement, a deleted or edited line, or a wrong
  opening balance (if it's off from the very first row).
*/
export default function StatementBalanceCheck({ account, statements, transactions, onBalancesRead }: Props) {
  const [reading, setReading] = useState<string | null>(null);
  const [error, setError] = useState('');

  const format = STATEMENT_FORMATS[formatKeyForAccount(account) ?? ''];
  const canRead = !!format?.summary;
  const unread = statements.filter((s) => s.new_balance == null);

  const direction = isOwedBalance(account) ? 1 : -1;
  const signed = (t: Transaction) => (t.purchase ? Number(t.cost) : -Number(t.cost));
  const opening = account.opening_balance_date;
  const counted = transactions.filter((t) => !opening || localDay(t.date) > opening);
  const endOf = new Map(statements.map((s) => [s.id, s.period_end]));

  const dated = [...statements]
    .filter((s) => s.period_end)
    .sort((a, b) => (a.period_end! < b.period_end! ? -1 : a.period_end! > b.period_end! ? 1 : 0));

  const rows: Row[] = [];
  let lastOff: number | null = null;
  dated.forEach((s, i) => {
    const end = s.period_end!;
    const printedPrevious = s.previous_balance == null ? null : Number(s.previous_balance);
    const printedNew = s.new_balance == null ? null : Number(s.new_balance);
    const linesNet = round(transactions.filter((t) => t.statement_id === s.id).reduce((sum, t) => sum + signed(t), 0));
    const linesOff =
      printedPrevious !== null && printedNew !== null ? round(linesNet - (printedNew - printedPrevious)) : null;

    let app: number | null = null;
    if (!opening || end >= opening) {
      const total = counted.reduce((sum, t) => {
        const statementEnd = t.statement_id ? endOf.get(t.statement_id) : undefined;
        const countsAt = statementEnd ?? localDay(t.date);
        return countsAt <= end ? sum + signed(t) : sum;
      }, 0);
      app = round(Number(account.opening_balance ?? 0) + direction * total);
    }
    const off = app !== null && printedNew !== null ? round(app - printedNew) : null;
    const jump = off !== null ? round(off - (lastOff ?? 0)) : null;
    if (off !== null) lastOff = off;

    const notes: string[] = [];
    const overlaps = dated.filter(
      (o) => o.id !== s.id && o.period_start && s.period_start && o.period_start <= end && s.period_start <= o.period_end!
    );
    if (overlaps.length) notes.push(`Overlaps ${overlaps.map((o) => o.name || o.file_name).join(', ')}`);
    const prev = dated[i - 1];
    if (prev && s.period_start && s.period_start > nextDay(prev.period_end!)) {
      notes.push(`Gap: nothing for ${formatDay(nextDay(prev.period_end!))} – ${formatDay(s.period_start)}`);
    }
    if (prev?.new_balance != null && printedPrevious !== null && Number(prev.new_balance) !== printedPrevious) {
      notes.push(`Starts at ${currency.format(printedPrevious)}, but the statement before ended at ${currency.format(Number(prev.new_balance))}: one is missing`);
    }
    if (linesOff) notes.push(`Its lines are off by ${currency.format(linesOff)}`);
    if (s.status !== 'imported') notes.push('Not imported yet');
    rows.push({ statement: s, printedPrevious, printedNew, linesNet, linesOff, app, off, jump, notes });
  });

  const firstBad = rows.find((r) => r.off !== null && r.off !== 0);

  // Reads the printed balances from every statement PDF that doesn't have them yet
  const readBalances = async () => {
    if (!format?.summary) return;
    setError('');
    try {
      for (const s of unread) {
        setReading(s.name || s.file_name);
        const url = await getStatementFileUrlAction(s.file_path);
        const summary = format.summary(await extractPdfRows(url));
        await saveStatementBalancesAction(s.id, {
          previous_balance: summary.previousBalance,
          new_balance: summary.newBalance,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the balances');
    } finally {
      setReading(null);
      onBalancesRead();
    }
  };

  if (!canRead && rows.every((r) => r.printedNew === null)) return null;

  return (
    <div className='card' style={{ background: 'white', marginBottom: '25px' }}>
      <div className='flex-center-spacebetween'>
        <div>
          <h6 style={{ margin: 0 }}>Balance check</h6>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#666' }}>
            What the app says you owed at each statement’s close, next to what the bank printed.{' '}
            {firstBad ? (
              <span style={{ color: ORANGE }}>
                First off at {firstBad.statement.name || firstBad.statement.file_name} ({currency.format(firstBad.off!)}).
              </span>
            ) : rows.some((r) => r.off !== null) ? (
              <span style={{ color: GREEN }}>Every checked statement matches.</span>
            ) : null}
          </p>
        </div>
        {canRead && unread.length > 0 && (
          <button type='button' onClick={readBalances} disabled={!!reading}>
            {reading ? `Reading ${reading}...` : `Read balances from ${unread.length} PDF${unread.length === 1 ? '' : 's'}`}
          </button>
        )}
      </div>
      {error && <p style={{ color: 'red', fontSize: '12px' }}>{error}</p>}

      <table style={{ marginTop: '10px', fontSize: '12px' }}>
        <thead>
          <tr>
            <th>Statement</th>
            <th>Closed</th>
            <th style={{ textAlign: 'right' }}>Bank says</th>
            <th style={{ textAlign: 'right' }}>App says</th>
            <th style={{ textAlign: 'right' }}>Off by</th>
            <th style={{ textAlign: 'right' }}>Changed by</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const jumped = r.jump !== null && r.jump !== 0;
            return (
              <tr key={r.statement.id} style={jumped ? { background: '#fff4e5' } : undefined}>
                <td>
                  <Link href={`/books/statements/${r.statement.id}`}>{r.statement.name || r.statement.file_name}</Link>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{formatDay(r.statement.period_end)}</td>
                <td style={{ textAlign: 'right' }}>{r.printedNew === null ? '—' : currency.format(r.printedNew)}</td>
                <td style={{ textAlign: 'right' }}>{r.app === null ? 'before opening' : currency.format(r.app)}</td>
                <td style={{ textAlign: 'right', color: r.off === null ? undefined : r.off === 0 ? GREEN : ORANGE }}>
                  {r.off === null ? '—' : r.off === 0 ? '✓' : currency.format(r.off)}
                </td>
                <td style={{ textAlign: 'right', color: jumped ? ORANGE : '#999' }}>
                  {r.jump === null ? '—' : jumped ? currency.format(r.jump) : '·'}
                </td>
                <td style={{ color: ORANGE }}>{r.notes.join(' · ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p style={{ margin: '8px 0 0', fontSize: '11px', color: '#666' }}>
        Highlighted rows are where the difference changed: look at that statement’s transactions first. If the very
        first row is off, check the opening balance.
      </p>
    </div>
  );
}
