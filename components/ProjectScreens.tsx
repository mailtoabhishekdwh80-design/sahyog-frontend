'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from './ui-icons';

/**
 * Milestone Tracking and Project Analytics. Every figure comes from /api/v1/projects (real data, computed on the server).
 * Colours are explicit so the screens look the same in either app theme.
 */
const C = {
  page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890',
  brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF',
  green: '#1F9D63', greenBg: '#E4F6EC', orange: '#D9822B', orangeBg: '#FFF1DF', red: '#D93B5A', redBg: '#FFE6EC', blue: '#2F7BE0', blueBg: '#E5F0FF', grey: '#8A87A6', greyBg: '#EEEDF6',
};
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)' };
const btn = (primary = false): React.CSSProperties => ({ border: primary ? 'none' : `1px solid ${C.line}`, background: primary ? `linear-gradient(135deg,${C.brand},${C.brandDark})` : '#fff', color: primary ? '#fff' : C.ink, borderRadius: 11, padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 });
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 14, color: C.ink, background: '#fff', outline: 'none' };

const HEALTH: Record<string, { label: string; fg: string; bg: string }> = {
  on_track: { label: 'On track', fg: C.green, bg: C.greenBg },
  at_risk: { label: 'At risk', fg: C.orange, bg: C.orangeBg },
  overdue: { label: 'Overdue', fg: C.red, bg: C.redBg },
  completed: { label: 'Completed', fg: C.brand, bg: C.brandSoft },
  cancelled: { label: 'Cancelled', fg: C.grey, bg: C.greyBg },
};
const fmtDate = (d?: string | null) => d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No due date';
const errMsg = (r: any, fallback: string) => r?.error?.message || fallback;

function Pill({ health }: { health: string }) {
  const h = HEALTH[health] || HEALTH.on_track;
  return <span style={{ background: h.bg, color: h.fg, fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 20, whiteSpace: 'nowrap' }}>{h.label}</span>;
}
function Stat({ label, value, sub, fg, bg }: { label: string; value: React.ReactNode; sub?: string; fg: string; bg: string }) {
  return (
    <div style={{ ...card, padding: 16, display: 'flex', flexDirection: 'column', gap: 4, borderTop: `4px solid ${fg}` }}>
      <span style={{ fontSize: 12.5, fontWeight: 700, color: C.soft }}>{label}</span>
      <span style={{ fontSize: 28, fontWeight: 800, color: C.ink, lineHeight: 1.1 }}>{value}</span>
      {sub && <span style={{ fontSize: 12, color: fg, background: bg, alignSelf: 'flex-start', padding: '2px 8px', borderRadius: 10, fontWeight: 700 }}>{sub}</span>}
    </div>
  );
}
function Bar({ pct, color = C.brand, h = 8 }: { pct: number; color?: string; h?: number }) {
  return <div style={{ height: h, borderRadius: h, background: C.brandSoft, overflow: 'hidden' }}><div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: color, borderRadius: h, transition: 'width .3s' }} /></div>;
}
function Banner({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return <div style={{ background: C.redBg, color: C.red, borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600, display: 'flex', gap: 12, alignItems: 'center' }}><span style={{ flex: 1 }}>{text}</span>{onRetry && <button onClick={onRetry} style={{ ...btn(), padding: '4px 12px' }}>Retry</button>}</div>;
}
function Modal({ title, onClose, children, width = 520 }: { title: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(30,27,58,0.45)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ ...card, width: '100%', maxWidth: width, maxHeight: '88vh', overflow: 'auto', padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, flex: 1, fontSize: 18, color: C.ink }}>{title}</h3>
          <button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.soft, display: 'flex' }}><Icon name="x" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Header({ title, subtitle, children }: { title: string; subtitle: string; children?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: C.ink }}>{title}</h1>
        <div style={{ fontSize: 14, color: C.soft, marginTop: 2 }}>{subtitle}</div>
      </div>
      {children}
    </div>
  );
}
const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} style={{ ...input, width: 'auto', fontWeight: 600, cursor: 'pointer', ...(p.style || {}) }} />;

/* ═══════════════════════ MILESTONES ═══════════════════════ */
function MilestoneForm({ boards, initial, onSave, onClose }: { boards: any[]; initial?: any; onSave: (v: any) => Promise<string | null>; onClose: () => void }) {
  const [v, setV] = useState({ boardId: initial?.boardId || boards[0]?.id || '', title: initial?.title || '', description: initial?.description || '', dueDate: initial?.dueDate || '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!v.title.trim()) { setErr('Give the milestone a title.'); return; }
    if (!v.boardId) { setErr('Choose a board.'); return; }
    setBusy(true); setErr('');
    const e = await onSave(v); setBusy(false);
    if (e) setErr(e);
  };
  const lab: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 5, display: 'block' };
  return (
    <Modal title={initial ? 'Edit milestone' : 'New milestone'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        {!initial && <div><label style={lab}>Board</label><Select value={v.boardId} onChange={e => setV({ ...v, boardId: e.target.value })} style={{ width: '100%' }}>{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></div>}
        <div><label style={lab}>Title</label><input style={input} value={v.title} maxLength={255} autoFocus onChange={e => setV({ ...v, title: e.target.value })} placeholder="e.g. Beta launch" /></div>
        <div><label style={lab}>Description (optional)</label><textarea style={{ ...input, minHeight: 70, resize: 'vertical' }} value={v.description || ''} onChange={e => setV({ ...v, description: e.target.value })} /></div>
        <div><label style={lab}>Due date (optional)</label><input type="date" style={input} value={v.dueDate || ''} onChange={e => setV({ ...v, dueDate: e.target.value })} /></div>
        {err && <Banner text={err} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button style={btn()} onClick={onClose}>Cancel</button>
          <button style={{ ...btn(true), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create milestone'}</button>
        </div>
      </div>
    </Modal>
  );
}

function AttachTasks({ milestone, onClose, onDone }: { milestone: any; onClose: () => void; onDone: () => void }) {
  const [tasks, setTasks] = useState<any[] | null>(null); const [sel, setSel] = useState<Set<string>>(new Set()); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { api.assignableTasks(milestone.boardId).then((r: any) => { if (r?.data) setTasks(r.data); else setErr(errMsg(r, 'Could not load tasks')); }).catch(() => setErr('Could not load tasks')); }, [milestone.boardId]);
  const candidates = (tasks || []).filter(t => t.milestoneId !== milestone.id);
  const save = async () => {
    setBusy(true); const r = await api.setMilestoneTasks(milestone.id, Array.from(sel), 'add'); setBusy(false);
    if (r?.data) { onDone(); onClose(); } else setErr(errMsg(r, 'Could not add tasks'));
  };
  return (
    <Modal title={`Add tasks to “${milestone.title}”`} onClose={onClose} width={560}>
      {err && <Banner text={err} />}
      {!tasks && !err && <div style={{ color: C.soft }}>Loading tasks…</div>}
      {tasks && candidates.length === 0 && <div style={{ color: C.soft, padding: '12px 0' }}>Every task on this board is already in this milestone, or the board has no tasks yet.</div>}
      <div style={{ display: 'grid', gap: 6, margin: '10px 0' }}>
        {candidates.map(t => (
          <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, border: `1px solid ${C.line}`, cursor: 'pointer', background: sel.has(t.id) ? C.brandSoft : '#fff' }}>
            <input type="checkbox" checked={sel.has(t.id)} onChange={() => { const n = new Set(sel); n.has(t.id) ? n.delete(t.id) : n.add(t.id); setSel(n); }} />
            <span style={{ flex: 1, color: C.ink, fontSize: 14, textDecoration: t.isDone ? 'line-through' : 'none' }}>{t.title}</span>
            {t.milestoneId && <span style={{ fontSize: 11, color: C.orange, fontWeight: 700 }}>in another milestone</span>}
          </label>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button style={btn()} onClick={onClose}>Cancel</button>
        <button style={{ ...btn(true), opacity: sel.size && !busy ? 1 : 0.5 }} disabled={!sel.size || busy} onClick={save}>{busy ? 'Adding…' : `Add ${sel.size || ''} task${sel.size === 1 ? '' : 's'}`}</button>
      </div>
    </Modal>
  );
}

export function MilestonesScreen({ boards }: { boards: any[] }) {
  const [boardId, setBoardId] = useState('');
  const [items, setItems] = useState<any[] | null>(null); const [meta, setMeta] = useState<any>(null);
  const [err, setErr] = useState(''); const [form, setForm] = useState<any>(null); const [attach, setAttach] = useState<any>(null);
  const [open, setOpen] = useState<string | null>(null); const [detail, setDetail] = useState<any>(null);

  const load = useCallback(async () => {
    setErr('');
    try {
      const r = await api.milestones(boardId || undefined);
      if (r?.data) { setItems(r.data); setMeta(r.meta); } else { setItems([]); setErr(errMsg(r, 'Could not load milestones.')); }
    } catch { setItems([]); setErr('Could not reach the server.'); }
  }, [boardId]);
  useEffect(() => { setItems(null); load(); }, [load]);
  const loadDetail = useCallback(async (id: string) => { const r = await api.milestone(id); if (r?.data) setDetail(r.data); }, []);
  useEffect(() => { if (open) { setDetail(null); loadDetail(open); } }, [open, loadDetail]);
  const refresh = async () => { await load(); if (open) await loadDetail(open); };

  const save = async (v: any): Promise<string | null> => {
    const body = { title: v.title.trim(), description: v.description?.trim() || null, dueDate: v.dueDate || null };
    const r = form?.id ? await api.updateMilestone(form.id, body) : await api.createMilestone({ ...body, boardId: v.boardId });
    if (r?.data) { setForm(null); await refresh(); return null; }
    return errMsg(r, 'Could not save the milestone.');
  };
  const setStatus = async (m: any, status: string) => { const r = await api.updateMilestone(m.id, { status }); if (r?.data) refresh(); else setErr(errMsg(r, 'Could not update.')); };
  const remove = async (m: any) => {
    if (!window.confirm(`Delete milestone “${m.title}”? Its tasks are kept; only the grouping is removed.`)) return;
    const r = await api.deleteMilestone(m.id); if (r?.data) { if (open === m.id) setOpen(null); refresh(); } else setErr(errMsg(r, 'Could not delete.'));
  };
  const detach = async (m: any, taskId: string) => { const r = await api.setMilestoneTasks(m.id, [taskId], 'remove'); if (r?.data) refresh(); else setErr(errMsg(r, 'Could not remove the task.')); };

  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <Header title="Milestone Tracking" subtitle="Group tasks into milestones and see which ones are on track.">
        <Select value={boardId} onChange={e => setBoardId(e.target.value)}><option value="">All boards</option>{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        <button style={btn(true)} disabled={!boards.length} title={boards.length ? '' : 'Create a board first'} onClick={() => setForm({})}><Icon name="plus" size={16} color="#fff" />New milestone</button>
      </Header>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {meta && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 18 }}>
          <Stat label="Milestones" value={meta.total} fg={C.brand} bg={C.brandSoft} />
          <Stat label="On track" value={meta.onTrack} fg={C.green} bg={C.greenBg} />
          <Stat label="At risk" value={meta.atRisk} fg={C.orange} bg={C.orangeBg} />
          <Stat label="Overdue" value={meta.overdue} fg={C.red} bg={C.redBg} />
          <Stat label="Completed" value={meta.completed} fg={C.blue} bg={C.blueBg} />
        </div>
      )}
      {!items && <div style={{ ...card, padding: 30, color: C.soft }}>Loading milestones…</div>}
      {items && items.length === 0 && !err && (
        <div style={{ ...card, padding: 40, textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>No milestones yet</div>
          <div style={{ color: C.soft, marginBottom: 16 }}>Create a milestone for a board, then add tasks to it. Progress is worked out from the tasks.</div>
          {boards.length > 0 && <button style={btn(true)} onClick={() => setForm({})}>Create the first milestone</button>}
        </div>
      )}
      <div style={{ display: 'grid', gap: 14 }}>
        {(items || []).map(m => {
          const isOpen = open === m.id; const hc = (HEALTH[m.health] || HEALTH.on_track);
          return (
            <div key={m.id} style={{ ...card, padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontSize: 17, fontWeight: 800 }}>{m.title}</div>
                  <div style={{ fontSize: 13, color: C.soft, marginTop: 2 }}>{m.boardName} · Due {fmtDate(m.dueDate)}</div>
                </div>
                <Pill health={m.health} />
              </div>
              {m.description && <div style={{ fontSize: 14, color: C.soft, marginTop: 8 }}>{m.description}</div>}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}>
                <div style={{ flex: 1 }}><Bar pct={m.percent} color={hc.fg} h={10} /></div>
                <span style={{ fontWeight: 800, fontSize: 14, minWidth: 44, textAlign: 'right' }}>{m.percent}%</span>
              </div>
              <div style={{ fontSize: 13, color: C.soft, marginTop: 6 }}>
                {m.doneTasks} of {m.totalTasks} tasks done{m.overdueTasks > 0 && <span style={{ color: C.red, fontWeight: 700 }}> · {m.overdueTasks} overdue</span>}
                {m.totalTasks === 0 && ' — add tasks to start tracking progress'}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                <button style={btn()} onClick={() => setOpen(isOpen ? null : m.id)}>{isOpen ? 'Hide tasks' : 'Show tasks'}</button>
                <button style={btn()} onClick={() => setAttach(m)}>Add tasks</button>
                <button style={btn()} onClick={() => setForm(m)}>Edit</button>
                {m.status === 'open' && <button style={btn()} onClick={() => setStatus(m, 'completed')}>Mark complete</button>}
                {m.status !== 'open' && <button style={btn()} onClick={() => setStatus(m, 'open')}>Reopen</button>}
                {m.status === 'open' && <button style={btn()} onClick={() => setStatus(m, 'cancelled')}>Cancel</button>}
                <button style={{ ...btn(), color: C.red }} onClick={() => remove(m)}>Delete</button>
              </div>
              {isOpen && (
                <div style={{ marginTop: 14, borderTop: `1px solid ${C.line}`, paddingTop: 12 }}>
                  {!detail || detail.id !== m.id ? <div style={{ color: C.soft }}>Loading tasks…</div> : detail.tasks.length === 0 ? <div style={{ color: C.soft }}>No tasks in this milestone yet.</div> : (
                    <div style={{ display: 'grid', gap: 6 }}>
                      {detail.tasks.map((t: any) => (
                        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, background: '#FAF9FF' }}>
                          <span style={{ width: 18, height: 18, borderRadius: 9, border: `2px solid ${t.isDone ? C.green : C.line}`, background: t.isDone ? C.green : '#fff', flexShrink: 0 }} />
                          <span style={{ flex: 1, fontSize: 14, textDecoration: t.isDone ? 'line-through' : 'none', color: t.isDone ? C.soft : C.ink }}>{t.title}</span>
                          {t.assignee && <span style={{ fontSize: 12, color: C.soft }}>{t.assignee}</span>}
                          {t.dueDate && !t.isDone && <span style={{ fontSize: 12, color: new Date(t.dueDate) < new Date() ? C.red : C.soft }}>{new Date(t.dueDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>}
                          <button onClick={() => detach(m, t.id)} title="Remove from milestone" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.soft, display: 'flex' }}><Icon name="x" size={14} /></button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {form && <MilestoneForm boards={boards} initial={form.id ? form : undefined} onSave={save} onClose={() => setForm(null)} />}
      {attach && <AttachTasks milestone={attach} onClose={() => setAttach(null)} onDone={refresh} />}
    </div>
  );
}

/* ═══════════════════════ ANALYTICS ═══════════════════════ */
function FlowChart({ data }: { data: { date: string; created: number; completed: number }[] }) {
  const W = 760, H = 220, L = 34, B = 26, T = 10, R = 8;
  const max = Math.max(1, ...data.flatMap(d => [d.created, d.completed]));
  const top = Math.ceil(max / 2) * 2 || 2;
  const x = (i: number) => L + (data.length <= 1 ? 0 : (i * (W - L - R)) / (data.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const line = (k: 'created' | 'completed') => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(' ');
  const ticks = [0, top / 2, top];
  const every = Math.max(1, Math.ceil(data.length / 8));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Tasks created and completed per day">
      {ticks.map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={C.line} /><text x={L - 6} y={y(t) + 4} fontSize="11" textAnchor="end" fill={C.soft}>{t}</text></g>)}
      {data.map((d, i) => i % every === 0 && <text key={d.date} x={x(i)} y={H - 8} fontSize="11" textAnchor="middle" fill={C.soft}>{d.date.slice(5)}</text>)}
      <path d={line('created')} fill="none" stroke={C.brand} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={line('completed')} fill="none" stroke={C.green} strokeWidth="2.5" strokeLinejoin="round" />
      {data.map((d, i) => <g key={i}><circle cx={x(i)} cy={y(d.created)} r="3" fill={C.brand}><title>{`${d.date}: ${d.created} created`}</title></circle><circle cx={x(i)} cy={y(d.completed)} r="3" fill={C.green}><title>{`${d.date}: ${d.completed} completed`}</title></circle></g>)}
    </svg>
  );
}

export function ProjectAnalyticsScreen({ boards }: { boards: any[] }) {
  const [boardId, setBoardId] = useState(''); const [days, setDays] = useState(30);
  const [d, setD] = useState<any>(null); const [err, setErr] = useState('');
  const tz = useMemo(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } }, []);
  const load = useCallback(async () => {
    setErr('');
    try {
      let r = await api.projectAnalytics({ boardId: boardId || undefined, days, tz });
      if (!r?.data && r?.error?.code === 'VALIDATION_ERROR') r = await api.projectAnalytics({ boardId: boardId || undefined, days, tz: 'UTC' });
      if (r?.data) setD(r.data); else setErr(errMsg(r, 'Could not load analytics.'));
    } catch { setErr('Could not reach the server.'); }
  }, [boardId, days, tz]);
  useEffect(() => { setD(null); load(); }, [load]);
  const s = d?.summary;
  const prio = useMemo(() => { const order = ['critical', 'urgent', 'high', 'medium', 'low']; return (d?.byPriority || []).slice().sort((a: any, b: any) => order.indexOf(a.priority) - order.indexOf(b.priority)); }, [d]);
  const prioMax = Math.max(1, ...prio.map((p: any) => p.open + p.done));
  const asMax = Math.max(1, ...(d?.byAssignee || []).map((a: any) => a.open + a.done));
  const pc: Record<string, string> = { critical: C.red, urgent: C.red, high: C.orange, medium: C.blue, low: C.grey };

  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <Header title="Project Analytics" subtitle={`Live task numbers${boardId ? ' for one board' : ' across all boards'} · times in ${tz}`}>
        <Select value={boardId} onChange={e => setBoardId(e.target.value)}><option value="">All boards</option>{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        <Select value={days} onChange={e => setDays(Number(e.target.value))}>{[7, 14, 30, 90].map(n => <option key={n} value={n}>Last {n} days</option>)}</Select>
      </Header>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {!d && !err && <div style={{ ...card, padding: 30, color: C.soft }}>Loading analytics…</div>}
      {d && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 18 }}>
            <Stat label="Total tasks" value={s.total} fg={C.brand} bg={C.brandSoft} />
            <Stat label="Completed" value={s.done} sub={`${s.completionRate}% complete`} fg={C.green} bg={C.greenBg} />
            <Stat label="Open" value={s.open} fg={C.blue} bg={C.blueBg} />
            <Stat label="Overdue" value={s.overdue} fg={C.red} bg={C.redBg} />
            <Stat label="Due in 7 days" value={s.dueSoon} fg={C.orange} bg={C.orangeBg} />
            <Stat label="Unassigned" value={s.unassigned} fg={C.grey} bg={C.greyBg} />
          </div>
          {s.total === 0 && <div style={{ ...card, padding: 30, textAlign: 'center', color: C.soft, marginBottom: 18 }}>No tasks yet, so there is nothing to chart. Create tasks on a board and the numbers appear here.</div>}
          <div style={{ ...card, padding: 18, marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 16, fontWeight: 800, flex: 1 }}>Created vs completed</div>
              <span style={{ fontSize: 13, color: C.soft }}><span style={{ color: C.brand, fontWeight: 800 }}>●</span> Created &nbsp; <span style={{ color: C.green, fontWeight: 800 }}>●</span> Completed</span>
            </div>
            <FlowChart data={d.flow} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 18, marginBottom: 18 }}>
            <div style={{ ...card, padding: 18 }}>
              <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>By priority</div>
              {prio.length === 0 && <div style={{ color: C.soft }}>No data.</div>}
              {prio.map((p: any) => (
                <div key={p.priority} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', fontSize: 13, marginBottom: 4 }}><span style={{ flex: 1, fontWeight: 700, textTransform: 'capitalize' }}>{p.priority}</span><span style={{ color: C.soft }}>{p.open} open · {p.done} done</span></div>
                  <div style={{ display: 'flex', height: 10, borderRadius: 10, overflow: 'hidden', background: C.brandSoft, width: `${((p.open + p.done) / prioMax) * 100}%`, minWidth: 14 }}>
                    <div style={{ flex: p.open, background: pc[p.priority] || C.blue }} /><div style={{ flex: p.done, background: C.green }} />
                  </div>
                </div>
              ))}
              <div style={{ fontSize: 12, color: C.soft }}>Coloured = open, green = done.</div>
            </div>
            <div style={{ ...card, padding: 18 }}>
              <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Workload by person</div>
              {d.byAssignee.length === 0 && <div style={{ color: C.soft }}>No assigned tasks.</div>}
              {d.byAssignee.map((a: any) => (
                <div key={a.userId} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', fontSize: 13, marginBottom: 4 }}><span style={{ flex: 1, fontWeight: 700 }}>{a.name}</span><span style={{ color: C.soft }}>{a.open} open · {a.done} done{a.overdue > 0 && <span style={{ color: C.red, fontWeight: 700 }}> · {a.overdue} overdue</span>}</span></div>
                  <div style={{ display: 'flex', height: 10, borderRadius: 10, overflow: 'hidden', background: C.brandSoft, width: `${((a.open + a.done) / asMax) * 100}%`, minWidth: 14 }}>
                    <div style={{ flex: a.open, background: C.brand }} /><div style={{ flex: a.done, background: C.green }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 18 }}>
            <div style={{ ...card, padding: 18 }}>
              <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 10 }}>Speed and milestones</div>
              <div style={{ fontSize: 14, color: C.soft, lineHeight: 1.8 }}>
                Average time to finish a task: <b style={{ color: C.ink }}>{d.cycleTime?.avgDays == null ? 'not enough data' : `${d.cycleTime.avgDays} days`}</b>{d.cycleTime?.n ? ` (${d.cycleTime.n} tasks in the last ${d.days} days)` : ''}<br />
                Open milestones: <b style={{ color: C.ink }}>{d.milestones?.open ?? 0}</b> · Overdue: <b style={{ color: d.milestones?.overdue ? C.red : C.ink }}>{d.milestones?.overdue ?? 0}</b> · Completed: <b style={{ color: C.ink }}>{d.milestones?.completed ?? 0}</b>
              </div>
              <div style={{ fontSize: 12, color: C.soft, marginTop: 10 }}>A task counts as done when it has a completion date, is marked done, or sits in a done column. Only tasks with a completion date count toward the average time.</div>
            </div>
            {d.scope === 'organization' && (
              <div style={{ ...card, padding: 18 }}>
                <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Boards</div>
                {d.boards.length === 0 && <div style={{ color: C.soft }}>No boards.</div>}
                {d.boards.map((b: any) => {
                  const pct = b.total ? Math.round((b.done * 100) / b.total) : 0;
                  return (
                    <div key={b.id} style={{ marginBottom: 12 }}>
                      <div style={{ display: 'flex', fontSize: 13, marginBottom: 4 }}><span style={{ flex: 1, fontWeight: 700 }}>{b.name}</span><span style={{ color: C.soft }}>{b.done}/{b.total} done{b.overdue > 0 && <span style={{ color: C.red, fontWeight: 700 }}> · {b.overdue} overdue</span>}</span></div>
                      <Bar pct={pct} color={C.green} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
