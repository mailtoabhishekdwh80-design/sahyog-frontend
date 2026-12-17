'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from './ui-icons';

/** Incident management, Service requests and the SLA dashboard. Everything comes from /api/v1/itsm (real data, 24x7 SLA clock). */
const C = {
  page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890', brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF',
  green: '#1F9D63', greenBg: '#E4F6EC', orange: '#D9822B', orangeBg: '#FFF1DF', red: '#D93B5A', redBg: '#FFE6EC', blue: '#2F7BE0', blueBg: '#E5F0FF', grey: '#8A87A6', greyBg: '#EEEDF6',
};
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)' };
const btn = (primary = false): React.CSSProperties => ({ border: primary ? 'none' : `1px solid ${C.line}`, background: primary ? `linear-gradient(135deg,${C.brand},${C.brandDark})` : '#fff', color: primary ? '#fff' : C.ink, borderRadius: 11, padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 });
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 14, color: C.ink, background: '#fff', outline: 'none' };
const lab: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 5, display: 'block' };
const errMsg = (r: any, f: string) => r?.error?.message || f;
const forbidden = (r: any) => r?.error?.code === 'FORBIDDEN';

const PRIO: Record<string, { fg: string; bg: string }> = { critical: { fg: C.red, bg: C.redBg }, high: { fg: C.orange, bg: C.orangeBg }, medium: { fg: C.blue, bg: C.blueBg }, low: { fg: C.grey, bg: C.greyBg } };
const STATUS: Record<string, { label: string; fg: string; bg: string }> = {
  new: { label: 'New', fg: C.blue, bg: C.blueBg }, in_progress: { label: 'In progress', fg: C.orange, bg: C.orangeBg },
  resolved: { label: 'Resolved', fg: C.green, bg: C.greenBg }, closed: { label: 'Closed', fg: C.grey, bg: C.greyBg }, cancelled: { label: 'Cancelled', fg: C.grey, bg: C.greyBg },
};
const NEXT: Record<string, string[]> = { new: ['in_progress', 'resolved', 'cancelled'], in_progress: ['new', 'resolved', 'cancelled'], resolved: ['in_progress', 'closed'], closed: [], cancelled: [] };
const SLA_LABEL: Record<string, { label: string; fg: string; bg: string }> = {
  breached: { label: 'SLA breached', fg: C.red, bg: C.redBg }, at_risk: { label: 'At risk', fg: C.orange, bg: C.orangeBg },
  on_track: { label: 'On track', fg: C.green, bg: C.greenBg }, met: { label: 'Met', fg: C.green, bg: C.greenBg }, none: { label: 'No SLA', fg: C.grey, bg: C.greyBg },
};
const worst = (s: { response: string; resolution: string }) => (['breached', 'at_risk', 'on_track', 'met', 'none'].find(k => s.response === k || s.resolution === k) || 'none');

function Chip({ text, fg, bg }: { text: string; fg: string; bg: string }) { return <span style={{ background: bg, color: fg, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap' }}>{text}</span>; }
function Stat({ label, value, fg, sub }: { label: string; value: React.ReactNode; fg: string; sub?: string }) {
  return <div style={{ ...card, padding: 16, borderTop: `4px solid ${fg}` }}><div style={{ fontSize: 12.5, fontWeight: 700, color: C.soft }}>{label}</div><div style={{ fontSize: 28, fontWeight: 800, color: C.ink, lineHeight: 1.15 }}>{value}</div>{sub && <div style={{ fontSize: 12, color: C.soft, marginTop: 2 }}>{sub}</div>}</div>;
}
function Banner({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return <div style={{ background: C.redBg, color: C.red, borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600, display: 'flex', gap: 12, alignItems: 'center' }}><span style={{ flex: 1 }}>{text}</span>{onRetry && <button onClick={onRetry} style={{ ...btn(), padding: '4px 12px' }}>Retry</button>}</div>;
}
function Modal({ title, onClose, children, width = 560 }: { title: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(30,27,58,0.45)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ ...card, width: '100%', maxWidth: width, maxHeight: '90vh', overflow: 'auto', padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}><h3 style={{ margin: 0, flex: 1, fontSize: 18, color: C.ink }}>{title}</h3><button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.soft, display: 'flex' }}><Icon name="x" size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}
function Header({ title, subtitle, children }: { title: string; subtitle: string; children?: React.ReactNode }) {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}><div style={{ flex: 1, minWidth: 220 }}><h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: C.ink }}>{title}</h1><div style={{ fontSize: 14, color: C.soft, marginTop: 2 }}>{subtitle}</div></div>{children}</div>;
}
const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} style={{ ...input, width: 'auto', fontWeight: 600, cursor: 'pointer', ...(p.style || {}) }} />;
const fmtMins = (m: number | null | undefined) => { if (m == null) return '—'; const t = Math.round(m); if (t < 60) return `${t}m`; if (t < 1440) return `${Math.floor(t / 60)}h${t % 60 ? ` ${t % 60}m` : ''}`; const d = Math.floor(t / 1440), h = Math.floor((t % 1440) / 60); return `${d}d${h ? ` ${h}h` : ''}`; };
const when = (d: string) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function dueText(due: string, done?: string | null) {
  if (done) return `${new Date(done) <= new Date(due) ? 'Met' : 'Late'} · ${when(done)}`;
  const m = (new Date(due).getTime() - Date.now()) / 60000;
  return m >= 0 ? `Due in ${fmtMins(m)}` : `Overdue by ${fmtMins(-m)}`;
}

/* ═══════════════════════ new ticket ═══════════════════════ */
function NewTicket({ type, onClose, onCreated }: { type: 'incident' | 'request'; onClose: () => void; onCreated: (t: any) => void }) {
  const [v, setV] = useState({ title: '', description: '', category: '', priority: 'medium' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const noun = type === 'incident' ? 'incident' : 'service request';
  const submit = async () => {
    if (v.title.trim().length < 3) return setErr('Please give it a short title (at least 3 characters).');
    setBusy(true); setErr('');
    const r = await api.itsmCreate({ type, title: v.title.trim(), description: v.description.trim() || null, category: v.category.trim() || null, priority: v.priority });
    setBusy(false); if (r?.data) onCreated(r.data); else setErr(errMsg(r, `Could not create the ${noun}.`));
  };
  return (
    <Modal title={type === 'incident' ? 'Report an incident' : 'New service request'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div><label style={lab}>Title</label><input style={input} value={v.title} maxLength={255} autoFocus onChange={e => setV({ ...v, title: e.target.value })} placeholder={type === 'incident' ? 'e.g. Email is not sending' : 'e.g. Access to the finance folder'} /></div>
        <div><label style={lab}>What happened / what do you need?</label><textarea style={{ ...input, minHeight: 90, resize: 'vertical' }} value={v.description} maxLength={5000} onChange={e => setV({ ...v, description: e.target.value })} /></div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}><label style={lab}>Priority</label><select style={input} value={v.priority} onChange={e => setV({ ...v, priority: e.target.value })}>{['critical', 'high', 'medium', 'low'].map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</select></div>
          <div style={{ flex: 1 }}><label style={lab}>Category (optional)</label><input style={input} value={v.category} maxLength={80} onChange={e => setV({ ...v, category: e.target.value })} placeholder="e.g. Email, Access, Hardware" /></div>
        </div>
        <div style={{ fontSize: 12.5, color: C.soft }}>Priority sets the response and resolution targets. An admin can change it after review.</div>
        {err && <Banner text={err} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button style={btn()} onClick={onClose}>Cancel</button><button style={{ ...btn(true), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>{busy ? 'Submitting…' : 'Submit'}</button></div>
      </div>
    </Modal>
  );
}

/* ═══════════════════════ ticket detail ═══════════════════════ */
function TicketDetail({ id, agent, onClose, onChanged }: { id: string; agent: boolean; onClose: () => void; onChanged: () => void }) {
  const [t, setT] = useState<any>(null); const [agents, setAgents] = useState<any[]>([]); const [err, setErr] = useState('');
  const [text, setText] = useState(''); const [internal, setInternal] = useState(false); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const r = await api.itsmTicket(id); if (r?.data) setT(r.data); else setErr(errMsg(r, 'Could not load the ticket.')); }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (agent) api.itsmAgents().then((r: any) => setAgents(r?.data || [])); }, [agent]);
  const update = async (body: any) => { setErr(''); const r = await api.itsmUpdate(id, body); if (r?.data) { await load(); onChanged(); } else setErr(errMsg(r, 'Could not update the ticket.')); };
  const comment = async () => {
    if (!text.trim()) return; setBusy(true); setErr('');
    const r = await api.itsmComment(id, { body: text.trim(), internal: agent && internal }); setBusy(false);
    if (r?.data) { setText(''); setInternal(false); await load(); onChanged(); } else setErr(errMsg(r, 'Could not add the comment.'));
  };
  const timeline = useMemo(() => !t ? [] : [...t.comments.map((c: any) => ({ at: c.createdAt, kind: 'comment', c })), ...t.events.filter((e: any) => !['comment', 'internal_note'].includes(e.kind)).map((e: any) => ({ at: e.createdAt, kind: 'event', e }))].sort((a, b) => +new Date(a.at) - +new Date(b.at)), [t]);
  const open = t && ['new', 'in_progress', 'resolved'].includes(t.status);
  return (
    <Modal title={t ? `${t.number} · ${t.title}` : 'Loading…'} onClose={onClose} width={760}>
      {err && <div style={{ marginBottom: 12 }}><Banner text={err} /></div>}
      {!t ? <div style={{ color: C.soft }}>Loading…</div> : (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip text={t.priority[0].toUpperCase() + t.priority.slice(1)} {...PRIO[t.priority]} /><Chip text={STATUS[t.status].label} fg={STATUS[t.status].fg} bg={STATUS[t.status].bg} />
            {t.category && <Chip text={t.category} fg={C.brand} bg={C.brandSoft} />}
            <span style={{ fontSize: 13, color: C.soft }}>Raised by {t.requester?.name || 'a removed user'} · {when(t.createdAt)}</span>
          </div>
          {t.description && <div style={{ fontSize: 14.5, whiteSpace: 'pre-wrap', background: '#FAF9FF', borderRadius: 12, padding: 12 }}>{t.description}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
            {[['First response', t.sla.response, t.responseDueAt, t.firstResponseAt], ['Resolution', t.sla.resolution, t.resolveDueAt, t.resolvedAt]].map(([l, s, d, done]: any) => (
              <div key={l} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 12 }}><div style={{ fontSize: 12.5, color: C.soft, fontWeight: 700 }}>{l}</div><div style={{ margin: '4px 0' }}><Chip {...SLA_LABEL[s]} text={SLA_LABEL[s].label} /></div><div style={{ fontSize: 13, color: C.soft }}>{t.status === 'cancelled' ? 'Cancelled' : dueText(d, done)}</div></div>
            ))}
          </div>
          {agent && open && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', border: `1px solid ${C.line}`, borderRadius: 12, padding: 12 }}>
              <div><label style={lab}>Status</label><Select value={t.status} onChange={e => update({ status: e.target.value })}><option value={t.status}>{STATUS[t.status].label}</option>{NEXT[t.status].map(s => <option key={s} value={s}>{STATUS[s].label}</option>)}</Select></div>
              <div><label style={lab}>Priority</label><Select value={t.priority} onChange={e => update({ priority: e.target.value })}>{['critical', 'high', 'medium', 'low'].map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</Select></div>
              <div><label style={lab}>Assigned to</label><Select value={t.assignee?.id || ''} onChange={e => update({ assigneeId: e.target.value || null })}><option value="">Unassigned</option>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
            </div>)}
          {!agent && open && (
            <div style={{ display: 'flex', gap: 10 }}>
              {['new', 'in_progress'].includes(t.status) && <button style={{ ...btn(), color: C.red }} onClick={() => window.confirm('Cancel this ticket?') && update({ status: 'cancelled' })}>Cancel ticket</button>}
              {t.status === 'resolved' && <button style={btn(true)} onClick={() => update({ status: 'closed' })}>Confirm it is fixed (close)</button>}
            </div>)}
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>Activity</div>
            {timeline.length === 0 && <div style={{ color: C.soft, fontSize: 14 }}>No activity yet.</div>}
            <div style={{ display: 'grid', gap: 8 }}>
              {timeline.map((x: any, i: number) => x.kind === 'comment' ? (
                <div key={i} style={{ background: x.c.internal ? C.orangeBg : '#FAF9FF', borderRadius: 12, padding: '10px 12px' }}>
                  <div style={{ fontSize: 12.5, color: C.soft, marginBottom: 3 }}><b style={{ color: C.ink }}>{x.c.author || 'Removed user'}</b> · {when(x.at)}{x.c.internal && <b style={{ color: C.orange }}> · Internal note</b>}</div>
                  <div style={{ fontSize: 14.5, whiteSpace: 'pre-wrap' }}>{x.c.body}</div>
                </div>) : (
                <div key={i} style={{ fontSize: 13, color: C.soft, padding: '0 4px' }}>• {x.e.actor || 'Someone'} {x.e.kind === 'created' ? 'raised this ticket' : x.e.kind === 'status' ? `changed status: ${STATUS[x.e.from]?.label || x.e.from} → ${STATUS[x.e.to]?.label || x.e.to}` : x.e.kind === 'priority' ? `changed priority: ${x.e.from} → ${x.e.to}` : x.e.kind === 'assignee' ? (x.e.to ? 'assigned the ticket' : 'unassigned the ticket') : x.e.kind} · {when(x.at)}</div>))}
            </div>
          </div>
          {['new', 'in_progress', 'resolved'].includes(t.status) && (
            <div>
              <textarea style={{ ...input, minHeight: 70, resize: 'vertical' }} value={text} maxLength={5000} placeholder={agent ? 'Reply to the requester, or tick “Internal note”…' : 'Add a comment…'} onChange={e => setText(e.target.value)} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
                {agent && <label style={{ fontSize: 14, display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={internal} onChange={e => setInternal(e.target.checked)} />Internal note (hidden from the requester)</label>}
                <span style={{ flex: 1 }} /><button style={{ ...btn(true), opacity: text.trim() && !busy ? 1 : 0.5 }} disabled={!text.trim() || busy} onClick={comment}>{busy ? 'Sending…' : internal ? 'Add note' : 'Send'}</button>
              </div>
            </div>)}
        </div>)}
    </Modal>
  );
}

/* ═══════════════════════ list screen (incidents + requests) ═══════════════════════ */
export function TicketsScreen({ type }: { type: 'incident' | 'request' }) {
  const [rows, setRows] = useState<any[] | null>(null); const [meta, setMeta] = useState<any>(null); const [err, setErr] = useState('');
  const [status, setStatus] = useState('open'); const [priority, setPriority] = useState(''); const [assignee, setAssignee] = useState(''); const [sla, setSla] = useState(''); const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false); const [openId, setOpenId] = useState<string | null>(null);
  const isInc = type === 'incident';
  const load = useCallback(async () => {
    setErr('');
    try {
      const r = await api.itsmTickets({ type, status, priority, assignee, sla, q });
      if (r?.data) { setRows(r.data); setMeta(r.meta); } else { setRows([]); setErr(errMsg(r, 'Could not load tickets.')); }
    } catch { setRows([]); setErr('Could not reach the server.'); }
  }, [type, status, priority, assignee, sla, q]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  const agent = !!meta?.agent;
  const stats = useMemo(() => { const r = rows || []; return { open: r.filter(x => ['new', 'in_progress'].includes(x.status)).length, breached: r.filter(x => worst(x.sla) === 'breached').length, risk: r.filter(x => worst(x.sla) === 'at_risk').length, unassigned: r.filter(x => !x.assignee && ['new', 'in_progress'].includes(x.status)).length }; }, [rows]);
  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <Header title={isInc ? 'Incident Management' : 'Service Requests'} subtitle={agent ? (isInc ? 'Track, assign and resolve incidents against their SLA targets.' : 'Handle requests from your people against their SLA targets.') : (isInc ? 'Report something that is broken and follow its progress.' : 'Ask for access, equipment or help and follow its progress.')}>
        <button style={btn(true)} onClick={() => setCreating(true)}><Icon name="plus" size={16} color="#fff" />{isInc ? 'Report incident' : 'New request'}</button>
      </Header>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {rows && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 18 }}>
        <Stat label="Open" value={stats.open} fg={C.blue} /><Stat label="SLA breached" value={stats.breached} fg={C.red} />
        <Stat label="At risk" value={stats.risk} fg={C.orange} />{agent && <Stat label="Unassigned" value={stats.unassigned} fg={C.grey} />}
      </div>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <input style={{ ...input, width: 220 }} placeholder="Search title" value={q} onChange={e => setQ(e.target.value)} />
        <Select value={status} onChange={e => setStatus(e.target.value)}><option value="open">Open</option><option value="">All</option>{Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</Select>
        <Select value={priority} onChange={e => setPriority(e.target.value)}><option value="">Any priority</option>{['critical', 'high', 'medium', 'low'].map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</Select>
        <Select value={sla} onChange={e => setSla(e.target.value)}><option value="">Any SLA state</option><option value="breached">Breached</option><option value="at_risk">At risk</option></Select>
        {agent && <Select value={assignee} onChange={e => setAssignee(e.target.value)}><option value="">Anyone</option><option value="me">Assigned to me</option><option value="none">Unassigned</option></Select>}
      </div>
      <div style={{ ...card, overflow: 'hidden' }}>
        {!rows ? <div style={{ padding: 30, color: C.soft }}>Loading…</div> : rows.length === 0 && !err ? (
          <div style={{ padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Nothing here</div><div style={{ color: C.soft }}>{status === 'open' && !priority && !sla && !q && !assignee ? (isInc ? 'No open incidents. That is good news.' : 'No open requests.') : 'No tickets match these filters.'}</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead><tr style={{ background: '#FAF9FF', textAlign: 'left', color: C.soft, fontSize: 12.5 }}>{['Ticket', 'Title', 'Priority', 'Status', 'Assigned to', 'SLA', 'Raised'].map(h => <th key={h} style={{ padding: '10px 14px', fontWeight: 700 }}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(t => { const w = worst(t.sla); return (
              <tr key={t.id} onClick={() => setOpenId(t.id)} style={{ borderTop: `1px solid ${C.line}`, cursor: 'pointer' }} onMouseEnter={e => (e.currentTarget.style.background = '#FAF9FF')} onMouseLeave={e => (e.currentTarget.style.background = '')}>
                <td style={{ padding: '11px 14px', fontWeight: 700, whiteSpace: 'nowrap', color: C.brand }}>{t.number}</td>
                <td style={{ padding: '11px 14px', maxWidth: 360 }}><div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</div>{agent && t.requester && <div style={{ fontSize: 12, color: C.soft }}>{t.requester.name}</div>}</td>
                <td style={{ padding: '11px 14px' }}><Chip text={t.priority[0].toUpperCase() + t.priority.slice(1)} {...PRIO[t.priority]} /></td>
                <td style={{ padding: '11px 14px' }}><Chip text={STATUS[t.status].label} fg={STATUS[t.status].fg} bg={STATUS[t.status].bg} /></td>
                <td style={{ padding: '11px 14px', color: t.assignee ? C.ink : C.soft }}>{t.assignee?.name || 'Unassigned'}</td>
                <td style={{ padding: '11px 14px' }}><Chip text={SLA_LABEL[w].label} fg={SLA_LABEL[w].fg} bg={SLA_LABEL[w].bg} /></td>
                <td style={{ padding: '11px 14px', color: C.soft, whiteSpace: 'nowrap' }}>{when(t.createdAt)}</td>
              </tr>); })}</tbody>
          </table></div>)}
      </div>
      {creating && <NewTicket type={type} onClose={() => setCreating(false)} onCreated={t => { setCreating(false); setOpenId(t.id); load(); }} />}
      {openId && <TicketDetail id={openId} agent={agent} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}

/* ═══════════════════════ SLA dashboard ═══════════════════════ */
function PolicyEditor({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { api.itsmPolicies().then((r: any) => r?.data ? setRows(r.data) : setErr(errMsg(r, 'Could not load targets.'))); }, []);
  const set = (i: number, k: string, v: number) => setRows(rows!.map((r, j) => j === i ? { ...r, [k]: v } : r));
  const save = async () => {
    setBusy(true); setErr(''); const r = await api.itsmSavePolicies(rows!.map(x => ({ priority: x.priority, responseMins: Number(x.responseMins), resolveMins: Number(x.resolveMins) }))); setBusy(false);
    if (r?.data) { onSaved(); onClose(); } else setErr(errMsg(r, 'Could not save.'));
  };
  return (
    <Modal title="SLA targets" onClose={onClose} width={560}>
      <div style={{ fontSize: 13.5, color: C.soft, marginBottom: 12 }}>Targets are in minutes and count every hour (24x7). Changes apply to tickets raised from now on; existing tickets keep the targets they were raised with.</div>
      {err && <div style={{ marginBottom: 12 }}><Banner text={err} /></div>}
      {!rows ? <div style={{ color: C.soft }}>Loading…</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr 1fr', gap: 10, fontSize: 12.5, fontWeight: 700, color: C.soft }}><span>Priority</span><span>First response (min)</span><span>Resolution (min)</span></div>
          {rows.map((r, i) => (
            <div key={r.priority} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 1fr', gap: 10, alignItems: 'center' }}>
              <Chip text={r.priority[0].toUpperCase() + r.priority.slice(1)} {...PRIO[r.priority]} />
              <input type="number" min={1} style={input} value={r.responseMins} onChange={e => set(i, 'responseMins', Number(e.target.value))} />
              <input type="number" min={1} style={input} value={r.resolveMins} onChange={e => set(i, 'resolveMins', Number(e.target.value))} />
            </div>))}
        </div>)}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}><button style={btn()} onClick={onClose}>Cancel</button><button style={{ ...btn(true), opacity: busy || !rows ? 0.6 : 1 }} disabled={busy || !rows} onClick={save}>{busy ? 'Saving…' : 'Save targets'}</button></div>
    </Modal>
  );
}

export function SlaDashboardScreen() {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [denied, setDenied] = useState(false);
  const [days, setDays] = useState(30); const [type, setType] = useState(''); const [editing, setEditing] = useState(false); const [openId, setOpenId] = useState<string | null>(null);
  const tz = useMemo(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } }, []);
  const load = useCallback(async () => {
    setErr('');
    try {
      let r = await api.itsmDashboard({ days, type: type || undefined, tz });
      if (!r?.data && r?.error?.code === 'VALIDATION_ERROR') r = await api.itsmDashboard({ days, type: type || undefined, tz: 'UTC' });
      if (forbidden(r)) { setDenied(true); return; }
      if (r?.data) setD(r.data); else setErr(errMsg(r, 'Could not load the dashboard.'));
    } catch { setErr('Could not reach the server.'); }
  }, [days, type, tz]);
  useEffect(() => { setD(null); load(); }, [load]);
  if (denied) return <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px' }}><Header title="SLA Dashboard" subtitle="How well tickets meet their response and resolution targets." /><div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Owners and admins only</div><div style={{ color: C.soft }}>The SLA dashboard is available to workspace owners and admins.</div></div></div>;
  const s = d?.summary;
  const comp = (v: number | null) => v == null ? '—' : `${v}%`; const compColor = (v: number | null) => v == null ? C.grey : v >= 90 ? C.green : v >= 70 ? C.orange : C.red;
  const max = Math.max(1, ...(d?.flow || []).flatMap((x: any) => [x.created, x.resolved]));
  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <Header title="SLA Dashboard" subtitle={`Targets count every hour (24x7) · times in ${tz}`}>
        <Select value={type} onChange={e => setType(e.target.value)}><option value="">Incidents and requests</option><option value="incident">Incidents</option><option value="request">Service requests</option></Select>
        <Select value={days} onChange={e => setDays(Number(e.target.value))}>{[7, 14, 30, 90].map(n => <option key={n} value={n}>Last {n} days</option>)}</Select>
        <button style={btn()} onClick={() => setEditing(true)}>Edit SLA targets</button>
      </Header>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {!d && !err && <div style={{ ...card, padding: 30, color: C.soft }}>Loading…</div>}
      {d && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 14, marginBottom: 18 }}>
          <Stat label="Response SLA met" value={comp(s.responseCompliance)} fg={compColor(s.responseCompliance)} sub={`${s.responseBreached} breached`} />
          <Stat label="Resolution SLA met" value={comp(s.resolutionCompliance)} fg={compColor(s.resolutionCompliance)} sub={`${s.resolutionBreached} breached`} />
          <Stat label="Avg first response" value={fmtMins(s.avgResponseMins)} fg={C.blue} />
          <Stat label="Avg time to resolve" value={fmtMins(s.avgResolveMins)} fg={C.brand} />
          <Stat label="Tickets raised" value={s.total} fg={C.grey} sub={`${s.open} open · ${s.resolved} resolved`} />
        </div>
        {s.total === 0 && <div style={{ ...card, padding: 24, textAlign: 'center', color: C.soft, marginBottom: 18 }}>No tickets were raised in this period, so there is nothing to measure yet.</div>}
        <div style={{ ...card, padding: 18, marginBottom: 18 }}>
          <div style={{ display: 'flex', marginBottom: 8 }}><div style={{ flex: 1, fontSize: 16, fontWeight: 800 }}>Raised vs resolved per day</div><span style={{ fontSize: 13, color: C.soft }}><b style={{ color: C.brand }}>■</b> Raised &nbsp;<b style={{ color: C.green }}>■</b> Resolved</span></div>
          <svg viewBox={`0 0 760 170`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Tickets raised and resolved per day">
            {d.flow.map((x: any, i: number) => { const w = 760 / d.flow.length; const bw = Math.max(2, w / 2 - 2); return (
              <g key={x.date}><rect x={i * w + 1} y={150 - (x.created / max) * 130} width={bw} height={(x.created / max) * 130} fill={C.brand} rx={2}><title>{`${x.date}: ${x.created} raised`}</title></rect>
                <rect x={i * w + 1 + bw + 1} y={150 - (x.resolved / max) * 130} width={bw} height={(x.resolved / max) * 130} fill={C.green} rx={2}><title>{`${x.date}: ${x.resolved} resolved`}</title></rect></g>); })}
            <line x1="0" x2="760" y1="150" y2="150" stroke={C.line} /><text x="0" y="166" fontSize="11" fill={C.soft}>{d.flow[0]?.date.slice(5)}</text><text x="760" y="166" fontSize="11" textAnchor="end" fill={C.soft}>{d.flow[d.flow.length - 1]?.date.slice(5)}</text>
          </svg>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 18, marginBottom: 18 }}>
          <div style={{ ...card, padding: 18 }}>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>By priority</div>
            {d.byPriority.map((p: any) => (<div key={p.priority} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: `1px solid ${C.line}` }}><span style={{ width: 90 }}><Chip text={p.priority[0].toUpperCase() + p.priority.slice(1)} {...PRIO[p.priority]} /></span><span style={{ flex: 1, fontSize: 14, color: C.soft }}>{p.total} raised · {p.open} open</span><span style={{ fontSize: 14, fontWeight: 700, color: p.breached ? C.red : C.green }}>{p.breached} breached</span></div>))}
          </div>
          <div style={{ ...card, padding: 18 }}>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>By assignee</div>
            {d.byAssignee.length === 0 && <div style={{ color: C.soft }}>No assigned tickets in this period.</div>}
            {d.byAssignee.map((a: any) => (<div key={a.userId} style={{ display: 'flex', gap: 10, padding: '7px 0', borderTop: `1px solid ${C.line}`, fontSize: 14 }}><b style={{ flex: 1 }}>{a.name}</b><span style={{ color: C.soft }}>{a.open} open · {a.resolved} resolved</span><span style={{ fontWeight: 700, color: a.breached ? C.red : C.green }}>{a.breached} breached</span></div>))}
          </div>
        </div>
        <div style={{ ...card, padding: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>Needs attention</div>
          <div style={{ fontSize: 13, color: C.soft, marginBottom: 10 }}>Open tickets that have breached or are close to breaching, whatever their age.</div>
          {d.attention.length === 0 ? <div style={{ color: C.green, fontWeight: 700, padding: '8px 0' }}>Nothing is breached or at risk right now.</div> : d.attention.map((t: any) => { const w = worst(t.sla); return (
            <div key={t.id} onClick={() => setOpenId(t.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: `1px solid ${C.line}`, cursor: 'pointer', flexWrap: 'wrap' }}>
              <b style={{ color: C.brand, minWidth: 80 }}>{t.number}</b><span style={{ flex: 1, minWidth: 160, fontWeight: 600 }}>{t.title}</span><Chip text={t.priority[0].toUpperCase() + t.priority.slice(1)} {...PRIO[t.priority]} />
              <span style={{ fontSize: 13, color: C.soft }}>{t.assignee?.name || 'Unassigned'}</span><span style={{ fontSize: 13, color: C.soft }}>{dueText(t.resolveDueAt)}</span><Chip text={SLA_LABEL[w].label} fg={SLA_LABEL[w].fg} bg={SLA_LABEL[w].bg} />
            </div>); })}
        </div>
      </>}
      {editing && <PolicyEditor onClose={() => setEditing(false)} onSaved={load} />}
      {openId && <TicketDetail id={openId} agent onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}
