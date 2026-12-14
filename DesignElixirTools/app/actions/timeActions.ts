'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/app/utils/supabase/server';
import { TimeEntry } from '@/types/globalTypes';

async function requireAuth() {
  const session = await auth();
  if (!session) throw new Error('Unauthorized');
}

interface FetchTimeEntriesParams {
  projectIds?: string[];
  startDate?: string;
  endDate?: string;
}

export async function fetchTimeEntriesAction(params: FetchTimeEntriesParams): Promise<TimeEntry[]> {
  await requireAuth();
  const supabase = createAdminClient();

  let query = supabase
    .from('time-tracking')
    .select('*')
    .eq('tracking_finished', true)
    .order('start_time', { ascending: false });

  if (params.startDate) query = query.gte('start_time', params.startDate);
  if (params.endDate) query = query.lte('start_time', params.endDate);
  if (params.projectIds && params.projectIds.length > 0) {
    query = query.in('project_id', params.projectIds.map(id => parseInt(id)));
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as TimeEntry[]) ?? [];
}

export async function updateTimeEntryAction(entryId: string, updates: Partial<TimeEntry>): Promise<void> {
  await requireAuth();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('time-tracking')
    .update(updates)
    .eq('id', entryId);

  if (error) throw error;
}

export async function deleteTimeEntryAction(entryId: string): Promise<void> {
  await requireAuth();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('time-tracking')
    .delete()
    .eq('id', entryId);

  if (error) throw error;
}
export interface UninvoicedProject {
  project_id: number | null; // null: entries with no project
  project_name: string;
  client_id: string | null;
  client_name: string;
  color: string | null;
  hourly_rate: number | null;
  active: boolean;
  entries: number;
  seconds: number;          // all uninvoiced time
  billable_seconds: number; // the part marked billable ($)
  earliest: string;         // start_time of the oldest uninvoiced entry
  latest: string;           // start_time of the newest
}

// Finished time entries not on any invoice yet, totalled by project (most hours first)
export async function fetchUninvoicedProjectsAction(): Promise<UninvoicedProject[]> {
  await requireAuth();
  const supabase = createAdminClient();

  type Row = Pick<TimeEntry, 'start_time' | 'time_lapsed' | 'billable' | 'project'> & { project_id: number | null };
  const rows: Row[] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('time-tracking')
      .select('project_id, start_time, time_lapsed, billable, project')
      .eq('tracking_finished', true)
      .is('invoice_id', null)
      .order('id')
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...(data as Row[]));
    if (data.length < pageSize) break;
  }

  const projectIds = [...new Set(rows.map((r) => r.project_id).filter((id): id is number => id != null))];
  const { data: projects, error: projectsError } = projectIds.length
    ? await supabase
        .from('projects')
        .select('id, project_name, client_id, client_first, client_last, hourly_rate, color, active')
        .in('id', projectIds)
    : { data: [], error: null };
  if (projectsError) throw projectsError;
  const projectById = new Map((projects ?? []).map((p) => [Number(p.id), p]));

  const groups = new Map<string, UninvoicedProject>();
  for (const r of rows) {
    const key = r.project_id == null ? 'none' : String(r.project_id);
    let g = groups.get(key);
    if (!g) {
      const p = r.project_id != null ? projectById.get(Number(r.project_id)) : undefined;
      const snap = r.project; // the project as saved on the entry, if the project row is gone
      const first = p?.client_first ?? snap?.client_first ?? '';
      const last = p?.client_last ?? snap?.client_last ?? '';
      g = {
        project_id: r.project_id ?? null,
        project_name: p?.project_name ?? snap?.project_name ?? (r.project_id == null ? 'No project' : `Project ${r.project_id}`),
        client_id: p?.client_id != null ? String(p.client_id) : snap?.client_id ?? null,
        client_name: `${first} ${last}`.trim(),
        color: p?.color ?? snap?.project_color ?? null,
        hourly_rate: p?.hourly_rate != null ? Number(p.hourly_rate) : null,
        active: p?.active !== false,
        entries: 0,
        seconds: 0,
        billable_seconds: 0,
        earliest: r.start_time,
        latest: r.start_time,
      };
      groups.set(key, g);
    }
    const secs = Number(r.time_lapsed) || 0;
    g.entries += 1;
    g.seconds += secs;
    if (r.billable) g.billable_seconds += secs;
    if (r.start_time < g.earliest) g.earliest = r.start_time;
    if (r.start_time > g.latest) g.latest = r.start_time;
  }

  return [...groups.values()].filter((g) => g.seconds > 0).sort((a, b) => b.seconds - a.seconds);
}
