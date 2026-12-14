'use client';

import { useState, useEffect } from 'react';
import { StatementParserProps } from './parserTypes';
import { extractPdfRows, PdfRow } from './pdfText';
import { ParsedTransaction, StatementPeriod, StatementSummary } from './parserUtils';
import ParsedTransactionsPreview from './ParsedTransactionsPreview';
import { saveStatementBalancesAction } from '@/app/actions/statementActions';

interface StatementPdfParserProps extends StatementParserProps {
  title: string; // e.g. "Discover Parser"
  // The bank-specific rules: turns the PDF's rows of text into transactions
  parse: (rows: PdfRow[], fallbackPeriod?: StatementPeriod) => ParsedTransaction[];
  // Reads the previous / new balance printed on the statement, if the format can
  summarize?: (rows: PdfRow[]) => StatementSummary;
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const round = (n: number) => Math.round(n * 100) / 100;

// Reads the statement PDF with a bank's parser, then shows the editable rows.
export default function StatementPdfParser({
  title,
  parse,
  summarize,
  statement,
  pdfUrl,
  existingTransactions,
  onImported,
}: StatementPdfParserProps) {
  const [transactions, setTransactions] = useState<ParsedTransaction[] | null>(null);
  const [summary, setSummary] = useState<StatementSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pdfUrl) return;
    let cancelled = false;

    extractPdfRows(pdfUrl)
      .then((rows) => {
        if (cancelled) return;
        // The statement's dates fill in the year if the PDF doesn't print its period
        setTransactions(parse(rows, { start: statement.period_start, end: statement.period_end }));
        setSummary(summarize ? summarize(rows) : null);
      })
      .catch((err) => {
        console.error('Error reading PDF:', err);
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not read the PDF');
      });

    return () => {
      cancelled = true;
    };
  }, [pdfUrl, parse, summarize, statement.period_start, statement.period_end]);

  // Keep the printed balances on the statement, for the account's balance check
  useEffect(() => {
    if (!summary || (summary.previousBalance === null && summary.newBalance === null)) return;
    const same =
      Number(statement.previous_balance ?? NaN) === summary.previousBalance &&
      Number(statement.new_balance ?? NaN) === summary.newBalance;
    if (same) return;
    saveStatementBalancesAction(statement.id, {
      previous_balance: summary.previousBalance,
      new_balance: summary.newBalance,
    }).catch((err) => console.error(err));
  }, [summary, statement.id, statement.previous_balance, statement.new_balance]);

  // Do the lines read from the PDF get from the previous balance to the new one?
  const check =
    transactions && summary && summary.previousBalance !== null && summary.newBalance !== null
      ? (() => {
          const net = round(transactions.reduce((sum, t) => sum + t.amount, 0));
          const off = round(summary.previousBalance! + net - summary.newBalance!);
          return { net, off };
        })()
      : null;

  return (
    <div className='full-width'>
      <h3>{title}</h3>
      <p style={{ color: '#666', fontSize: '12px', margin: 0 }}>File: {statement.file_name}</p>

      {check && summary && (
        <p style={{ fontSize: '12px', margin: '4px 0 0', color: check.off === 0 ? '#3a9d4f' : '#b35c00' }}>
          Statement: {currency.format(summary.previousBalance!)} → {currency.format(summary.newBalance!)} · these lines
          net {currency.format(check.net)}{' '}
          {check.off === 0
            ? '✓ they add up'
            : `· off by ${currency.format(check.off)}: a line is missing or misread`}
        </p>
      )}

      {error && <div style={{ color: 'red', margin: '10px 0' }}>{error}</div>}
      {!error && !transactions && <p style={{ color: '#666' }}>Reading PDF...</p>}
      {transactions && (
        <ParsedTransactionsPreview
          statement={statement}
          transactions={transactions}
          existingTransactions={existingTransactions}
          onImported={onImported}
        />
      )}
    </div>
  );
}
