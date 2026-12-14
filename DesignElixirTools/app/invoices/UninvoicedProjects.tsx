'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchUninvoicedProjectsAction, UninvoicedProject } from '@/app/actions/timeActions';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const hours = (seconds: number) => (seconds / 3600).toFixed(2);
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// Projects with finished time entries that aren't on an invoice yet
export default function UninvoicedProjects() {
  const [projects, setProjects] = useState<UninvoicedProject[] | null>(null);
  const [error, setError] = useState('');
  // On by default: inactive projects' hours are left out (rows and totals)
  const [hideInactive, setHideInactive] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchUninvoicedProjectsAction()
      .then((list) => {
        if (!cancelled) setProjects(list);
      })
      .catch((err) => {
        console.error('Error loading uninvoiced hours:', err);
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load uninvoiced hours');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p style={{ color: 'red' }}>{error}</p>;
  if (!projects) return <div>Loading uninvoiced hours...</div>;
  if (projects.length === 0) return <p style={{ opacity: 0.5 }}>Every tracked hour is on an invoice.</p>;

  const inactiveCount = projects.filter((p) => !p.active).length;
  const shown = hideInactive ? projects.filter((p) => p.active) : projects;

  const totalSeconds = shown.reduce((s, p) => s + p.seconds, 0);
  const totalBillable = shown.reduce((s, p) => s + p.billable_seconds, 0);
  const totalEstimate = shown.reduce((s, p) => s + (p.hourly_rate ? (p.seconds / 3600) * p.hourly_rate : 0), 0);

  return (
    <>
    <label className='flex-center-start' style={{ gap: '6px', fontSize: '13px', margin: '0 0 10px', cursor: 'pointer' }}>
      <input type='checkbox' checked={hideInactive} onChange={(e) => setHideInactive(e.target.checked)} />
      Hide inactive projects{inactiveCount > 0 && ` (${inactiveCount})`}
    </label>
    {shown.length === 0 ? (
      <p style={{ opacity: 0.5 }}>Only inactive projects have uninvoiced hours.</p>
    ) : (
    <table className='full-width'>
      <thead>
        <tr>
          <th style={{ textAlign: 'left' }}><label>Project</label></th>
          <th style={{ textAlign: 'left' }}><label>Tracked</label></th>
          <th style={{ textAlign: 'right' }}><label>Entries</label></th>
          <th style={{ textAlign: 'right' }}><label>Hours</label></th>
          <th style={{ textAlign: 'right' }}><label>Billable</label></th>
          <th style={{ textAlign: 'right' }}><label>Rate</label></th>
          <th style={{ textAlign: 'right' }}><label>Est. amount</label></th>
        </tr>
      </thead>
      <tbody>
        {shown.map((p) => {
          const estimate = p.hourly_rate ? (p.seconds / 3600) * p.hourly_rate : null;
          return (
            <tr key={p.project_id ?? 'none'} className='uninvoiced-project-row' style={{ opacity: p.active ? 1 : 0.5 }}>
              <td>
                <div className='client-tag-wrapper' style={{ backgroundColor: 'unset' }}>
                  <div className='circle' style={{ backgroundColor: p.color || '#CCCCCC' }} />
                  <p className='no-text-spacing'>
                    {p.client_id ? (
                      <Link href={`/client-list/${p.client_id}`}>{p.client_name || 'Client'}</Link>
                    ) : (
                      p.client_name || '—'
                    )}
                    {' - '}
                    <strong>
                      {p.project_id != null ? <Link href={`/projects/${p.project_id}`}>{p.project_name}</Link> : p.project_name}
                    </strong>
                    {!p.active && <span style={{ fontSize: '11px', color: '#ff9800' }}> (inactive)</span>}
                  </p>
                </div>
              </td>
              <td style={{ whiteSpace: 'nowrap', fontSize: '13px' }}>
                {day(p.earliest)}
                {day(p.earliest) !== day(p.latest) && ` – ${day(p.latest)}`}
              </td>
              <td style={{ textAlign: 'right' }}>{p.entries}</td>
              <td style={{ textAlign: 'right' }}>
                <p className='teal-text no-text-spacing'><strong>{hours(p.seconds)}</strong></p>
              </td>
              <td style={{ textAlign: 'right', color: p.billable_seconds ? 'green' : undefined, opacity: p.billable_seconds ? 1 : 0.4 }}>
                {hours(p.billable_seconds)}
              </td>
              <td style={{ textAlign: 'right' }}>{p.hourly_rate ? currency.format(p.hourly_rate) : '—'}</td>
              <td style={{ textAlign: 'right' }}>
                {estimate !== null ? <strong style={{ color: 'green' }}>{currency.format(estimate)}</strong> : '—'}
              </td>
            </tr>
          );
        })}
        <tr>
          <td colSpan={3}><strong>Total</strong></td>
          <td style={{ textAlign: 'right' }}><strong>{hours(totalSeconds)}</strong></td>
          <td style={{ textAlign: 'right' }}>{hours(totalBillable)}</td>
          <td />
          <td style={{ textAlign: 'right' }}><strong>{currency.format(totalEstimate)}</strong></td>
        </tr>
      </tbody>
    </table>
    )}
    </>
  );
}
