'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from './ui-icons';

/** Workflows (automation rules) and their execution history. Real data from /api/v1/workflows. Owners/admins only. */
const C = {
  page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890', brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF',
  green: '#1F9D63', greenBg: '#E4F6EC', orange: '#D9822B', orangeBg: '#FFF1DF', red: '#D93B5A', redBg: '#FFE6EC', blue: '#2F7BE0', blueBg: '#E5F0FF', grey: '#8A87A6', greyBg: '#EEEDF6',
};
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)' };
const btn = (primary = false): React.CSSProperties => ({ border: primary ? 'none' : `1px solid ${C.line}`, background: primary ? `linear-gradient(135deg,${C.brand},${C.brandDark})` : '#fff', color: primary ? '#fff' : C.ink, borderRadius: 11, padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 });
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 14, color: C.ink, background: '#fff', outline: 'none' };
const lab: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 5, display: 'block' };
const errMsg = (r: any, f: string) => r?.error?.message || f;

const RUN: Record<string, { label: string; fg: string; bg: string }> = {
  success: { label: 'Succeeded', fg: C.green, bg: C.greenBg }, failed: { label: 'Failed', fg: C.red, bg: C.redBg }, skipped: { label: 'Skipped', fg: C.orange, bg: C.orangeBg },
};
const TRIGGERS: Record<string, string> = { message_keyword: 'A message contains a word', member_joined_channel: 'Someone joins a channel', task_created: 'A task is created' };
const ACTIONS: Record<string, string> = { send_message: 'Post a message', create_task: 'Create a task' };
const when = (d: string) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Chip({ text, fg, bg }: { text: string; fg: string; bg: string }) { return <span style={{ background: bg, color: fg, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap' }}>{text}</span>; }
function Stat({ label, value, fg }: { label: string; value: React.ReactNode; fg: string }) { return <div style={{ ...card, padding: 16, borderTop: `4px solid ${fg}` }}><div style={{ fontSize: 12.5, fontWeight: 700, color: C.soft }}>{label}</div><div style={{ fontSize: 28, fontWeight: 800, color: C.ink, lineHeight: 1.15 }}>{value}</div></div>; }
function Banner({ text, onRetry }: { text: string; onRetry?: () => void }) { return <div style={{ background: C.redBg, color: C.red, borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600, display: 'flex', gap: 12, alignItems: 'center' }}><span style={{ flex: 1 }}>{text}</span>{onRetry && <button onClick={onRetry} style={{ ...btn(), padding: '4px 12px' }}>Retry</button>}</div>; }
function Modal({ title, onClose, children, width = 640 }: { title: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(30,27,58,0.45)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ ...card, width: '100%', maxWidth: width, maxHeight: '92vh', overflow: 'auto', padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}><h3 style={{ margin: 0, flex: 1, fontSize: 18, color: C.ink }}>{title}</h3><button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.soft, display: 'flex' }}><Icon name="x" size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}
const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} style={{ ...input, ...(p.style || {}) }} />;

type Opt = { id: string; name: string };
type Lookups = { channels: Opt[]; boards: Opt[] };
const nameOf = (list: Opt[], id?: string | null, fallback = 'a removed item') => (id ? list.find(x => x.id === id)?.name || fallback : '');

function triggerText(t: any, lk: Lookups) {
  if (t.type === 'message_keyword') return <>A message contains <b>“{t.keyword}”</b> {t.channelId ? <>in <b>#{nameOf(lk.channels, t.channelId, 'a channel you are not in')}</b></> : <>in any channel</>}</>;
  if (t.type === 'member_joined_channel') return <>Someone is added to {t.channelId ? <b>#{nameOf(lk.channels, t.channelId, 'a channel you are not in')}</b> : 'any channel'}</>;
  return <>A task is created {t.boardId ? <>on <b>{nameOf(lk.boards, t.boardId)}</b></> : <>on any board</>}</>;
}
function actionText(a: any, lk: Lookups) {
  if (a.type === 'send_message') return <>Post “{a.text.length > 60 ? a.text.slice(0, 60) + '…' : a.text}” in <b>#{nameOf(lk.channels, a.channelId, 'a channel you are not in')}</b></>;
  return <>Create task “{a.title}” on <b>{nameOf(lk.boards, a.boardId)}</b></>;
}

/* ═══════════════════════ builder ═══════════════════════ */
const blankAction = (type: string) => type === 'send_message' ? { type, channelId: '', text: '' } : { type, boardId: '', listId: '', title: '', priority: 'medium' };

function Builder({ existing, lk, onClose, onSaved }: { existing: any | null; lk: Lookups; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(existing?.name || ''); const [desc, setDesc] = useState(existing?.description || '');
  const [trigger, setTrigger] = useState<any>(existing?.trigger || { type: 'message_keyword', keyword: '', channelId: '' });
  const [actions, setActions] = useState<any[]>(existing?.actions?.length ? existing.actions : [blankAction('send_message')]);
  const [lists, setLists] = useState<Record<string, Opt[]>>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const loadLists = useCallback(async (boardId: string) => { if (!boardId || lists[boardId]) return; const r = await api.lists(boardId); setLists(l => ({ ...l, [boardId]: (r?.data || []).map((x: any) => ({ id: x.id, name: x.name })) })); }, [lists]);
  useEffect(() => { actions.forEach(a => a.type === 'create_task' && a.boardId && loadLists(a.boardId)); /* eslint-disable-next-line */ }, []);
  const setAct = (i: number, patch: any) => setActions(actions.map((a, j) => j === i ? { ...a, ...patch } : a));

  const save = async () => {
    setErr('');
    if (!name.trim()) return setErr('Give the workflow a name.');
    if (trigger.type === 'message_keyword' && !String(trigger.keyword || '').trim()) return setErr('Enter the word or phrase to look for.');
    for (const [i, a] of actions.entries()) {
      if (a.type === 'send_message' && (!a.channelId || !a.text.trim())) return setErr(`Step ${i + 1}: choose a channel and write the message.`);
      if (a.type === 'create_task' && (!a.boardId || !a.listId || !a.title.trim())) return setErr(`Step ${i + 1}: choose a board, a list and a task title.`);
    }
    const clean = (o: any) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));
    const body: any = { name: name.trim(), description: desc.trim() || null, trigger: clean(trigger), actions: actions.map(clean) };
    setBusy(true);
    const r = existing ? await api.wfUpdate(existing.id, body) : await api.wfCreate({ ...body, enabled: true });
    setBusy(false);
    if (r?.data) { onSaved(); onClose(); } else setErr(errMsg(r, 'Could not save the workflow.'));
  };

  return (
    <Modal title={existing ? 'Edit workflow' : 'New workflow'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 16 }}>
        <div><label style={lab}>Name</label><input style={input} value={name} maxLength={120} autoFocus onChange={e => setName(e.target.value)} placeholder="e.g. Flag refund requests" /></div>
        <div><label style={lab}>Description (optional)</label><input style={input} value={desc} maxLength={500} onChange={e => setDesc(e.target.value)} /></div>

        <div style={{ border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, background: '#FAF9FF' }}>
          <div style={{ fontWeight: 800, marginBottom: 8, color: C.brand }}>When this happens</div>
          <Select value={trigger.type} onChange={e => setTrigger(e.target.value === 'message_keyword' ? { type: e.target.value, keyword: '', channelId: '' } : e.target.value === 'task_created' ? { type: e.target.value, boardId: '' } : { type: e.target.value, channelId: '' })}>
            {Object.entries(TRIGGERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          {trigger.type === 'message_keyword' && <div style={{ marginTop: 10 }}><label style={lab}>Word or phrase (not case sensitive)</label><input style={input} value={trigger.keyword} maxLength={100} onChange={e => setTrigger({ ...trigger, keyword: e.target.value })} placeholder="refund" /></div>}
          {trigger.type !== 'task_created' ? (
            <div style={{ marginTop: 10 }}><label style={lab}>In channel</label><Select value={trigger.channelId || ''} onChange={e => setTrigger({ ...trigger, channelId: e.target.value })}><option value="">Any channel</option>{lk.channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select></div>
          ) : (
            <div style={{ marginTop: 10 }}><label style={lab}>On board</label><Select value={trigger.boardId || ''} onChange={e => setTrigger({ ...trigger, boardId: e.target.value })}><option value="">Any board</option>{lk.boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></div>
          )}
        </div>

        <div>
          <div style={{ fontWeight: 800, marginBottom: 8, color: C.brand }}>Then do this ({actions.length}/5)</div>
          <div style={{ display: 'grid', gap: 10 }}>
            {actions.map((a, i) => (
              <div key={i} style={{ border: `1px solid ${C.line}`, borderRadius: 14, padding: 14 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
                  <b style={{ color: C.soft, fontSize: 13 }}>Step {i + 1}</b>
                  <Select style={{ flex: 1 }} value={a.type} onChange={e => setAct(i, blankAction(e.target.value))}>{Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                  {actions.length > 1 && <button style={{ ...btn(), padding: '6px 10px', color: C.red }} onClick={() => setActions(actions.filter((_, j) => j !== i))} aria-label={`Remove step ${i + 1}`}>Remove</button>}
                </div>
                {a.type === 'send_message' ? (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div><label style={lab}>Channel</label><Select value={a.channelId} onChange={e => setAct(i, { channelId: e.target.value })}><option value="">Choose a channel…</option>{lk.channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select></div>
                    <div><label style={lab}>Message</label><textarea style={{ ...input, minHeight: 70, resize: 'vertical' }} maxLength={2000} value={a.text} onChange={e => setAct(i, { text: e.target.value })} placeholder="Hi {{user}}, welcome to #{{channel}}!" /></div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <div style={{ flex: 1 }}><label style={lab}>Board</label><Select value={a.boardId} onChange={e => { setAct(i, { boardId: e.target.value, listId: '' }); loadLists(e.target.value); }}><option value="">Choose a board…</option>{lk.boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></div>
                      <div style={{ flex: 1 }}><label style={lab}>List</label><Select value={a.listId} disabled={!a.boardId} onChange={e => setAct(i, { listId: e.target.value })}><option value="">{a.boardId ? 'Choose a list…' : 'Pick a board first'}</option>{(lists[a.boardId] || []).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></div>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <div style={{ flex: 2 }}><label style={lab}>Task title</label><input style={input} maxLength={255} value={a.title} onChange={e => setAct(i, { title: e.target.value })} placeholder="Onboard {{user}}" /></div>
                      <div style={{ flex: 1 }}><label style={lab}>Priority</label><Select value={a.priority} onChange={e => setAct(i, { priority: e.target.value })}>{['low', 'medium', 'high', 'critical'].map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</Select></div>
                    </div>
                  </div>
                )}
              </div>))}
          </div>
          {actions.length < 5 && <button style={{ ...btn(), marginTop: 10 }} onClick={() => setActions([...actions, blankAction('send_message')])}><Icon name="plus" size={14} />Add a step</button>}
        </div>

        <div style={{ fontSize: 12.5, color: C.soft, lineHeight: 1.5 }}>
          You can use <b>{'{{user}}'}</b> (the person who triggered it), <b>{'{{channel}}'}</b> and <b>{'{{task}}'}</b> in messages and task titles.
          The workflow runs <b>as you</b>: it can only post in channels you are in, and it stops working if you stop being an owner or admin. Messages follow your data protection policies. Workflows never start other workflows, and one workflow runs at most 20 times an hour.
        </div>
        {err && <Banner text={err} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button style={btn()} onClick={onClose}>Cancel</button><button style={{ ...btn(true), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={save}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Create workflow'}</button></div>
      </div>
    </Modal>
  );
}

/* ═══════════════════════ history ═══════════════════════ */
function History({ workflows, initialWorkflow, lk }: { workflows: any[]; initialWorkflow: string; lk: Lookups }) {
  const [rows, setRows] = useState<any[] | null>(null); const [meta, setMeta] = useState<any>(null); const [err, setErr] = useState('');
  const [wf, setWf] = useState(initialWorkflow); const [status, setStatus] = useState('');
  const load = useCallback(async () => {
    setErr('');
    try { const r = await api.wfRuns({ workflowId: wf, status, limit: 100 }); if (r?.data) { setRows(r.data); setMeta(r.meta); } else { setRows([]); setErr(errMsg(r, 'Could not load the history.')); } }
    catch { setRows([]); setErr('Could not reach the server.'); }
  }, [wf, status]);
  useEffect(() => { load(); }, [load]);
  return (
    <div>
      {meta && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 14, marginBottom: 16 }}>
        <Stat label="Succeeded (7 days)" value={meta.last7.success} fg={C.green} /><Stat label="Failed (7 days)" value={meta.last7.failed} fg={C.red} /><Stat label="Skipped (7 days)" value={meta.last7.skipped} fg={C.orange} />
      </div>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <Select style={{ width: 'auto', fontWeight: 600 }} value={wf} onChange={e => setWf(e.target.value)}><option value="">All workflows</option>{workflows.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</Select>
        <Select style={{ width: 'auto', fontWeight: 600 }} value={status} onChange={e => setStatus(e.target.value)}><option value="">Any result</option><option value="success">Succeeded</option><option value="failed">Failed</option><option value="skipped">Skipped</option></Select>
        <button style={btn()} onClick={load}>Refresh</button>
      </div>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      <div style={{ ...card, overflow: 'hidden' }}>
        {!rows ? <div style={{ padding: 30, color: C.soft }}>Loading…</div> : rows.length === 0 && !err ? (
          <div style={{ padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>No runs yet</div><div style={{ color: C.soft }}>{wf || status ? 'No runs match these filters.' : 'When a workflow is triggered, every run shows up here.'}</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead><tr style={{ background: '#FAF9FF', textAlign: 'left', color: C.soft, fontSize: 12.5 }}>{['When', 'Workflow', 'Trigger', 'Result', 'Steps', 'Details'].map(h => <th key={h} style={{ padding: '10px 14px', fontWeight: 700 }}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.id} style={{ borderTop: `1px solid ${C.line}`, verticalAlign: 'top' }}>
                <td style={{ padding: '11px 14px', whiteSpace: 'nowrap', color: C.soft }}>{when(r.startedAt)}</td>
                <td style={{ padding: '11px 14px', fontWeight: 600 }}>{r.workflowName}{!r.workflowId && <span style={{ color: C.soft, fontWeight: 500 }}> (deleted)</span>}</td>
                <td style={{ padding: '11px 14px', color: C.soft }}>{TRIGGERS[r.trigger] || r.trigger}{r.summary?.channelId && nameOf(lk.channels, r.summary.channelId, '') ? ` · #${nameOf(lk.channels, r.summary.channelId, '')}` : ''}</td>
                <td style={{ padding: '11px 14px' }}><Chip text={RUN[r.status].label} fg={RUN[r.status].fg} bg={RUN[r.status].bg} /></td>
                <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>{r.steps.length === 0 ? '—' : r.steps.map((s: any, i: number) => <span key={i} title={s.error || ''} style={{ marginRight: 8, color: s.status === 'ok' ? C.green : s.status === 'failed' ? C.red : C.grey, fontWeight: 600 }}>{s.status === 'ok' ? '✓' : s.status === 'failed' ? '✗' : '–'} {ACTIONS[s.action] || s.action}</span>)}</td>
                <td style={{ padding: '11px 14px', color: r.error ? C.red : C.soft, maxWidth: 340 }}>{r.error || '—'}</td>
              </tr>))}</tbody>
          </table></div>)}
      </div>
    </div>
  );
}

/* ═══════════════════════ screen ═══════════════════════ */
export function WorkflowsScreen() {
  const [tab, setTab] = useState<'list' | 'history'>('list');
  const [items, setItems] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [denied, setDenied] = useState(false);
  const [lk, setLk] = useState<Lookups>({ channels: [], boards: [] });
  const [editing, setEditing] = useState<any | 'new' | null>(null); const [histFor, setHistFor] = useState('');
  const [stats, setStats] = useState<any>(null);

  const load = useCallback(async () => {
    setErr('');
    try {
      const r = await api.wfList();
      if (r?.error?.code === 'FORBIDDEN') { setDenied(true); return; }
      if (r?.data) setItems(r.data); else { setItems([]); setErr(errMsg(r, 'Could not load workflows.')); }
      const h = await api.wfRuns({ limit: 1 }); if (h?.meta) setStats(h.meta.last7);
    } catch { setItems([]); setErr('Could not reach the server.'); }
  }, []);
  useEffect(() => {
    load();
    Promise.all([api.channels(), api.boards()]).then(([c, b]: any[]) => setLk({
      channels: (c?.data || []).filter((x: any) => x.type !== 'direct' && x.type !== 'dm').map((x: any) => ({ id: x.id, name: x.name })),
      boards: (b?.data || []).map((x: any) => ({ id: x.id, name: x.name })),
    })).catch(() => { /* pickers stay empty; saving then reports what is missing */ });
  }, [load]);

  const toggle = async (w: any) => { const r = await api.wfUpdate(w.id, { enabled: !w.enabled }); if (r?.data) load(); else setErr(errMsg(r, 'Could not change the workflow.')); };
  const remove = async (w: any) => { if (!window.confirm(`Delete “${w.name}”? Its past runs stay in the history.`)) return; const r = await api.wfDelete(w.id); if (r?.data) load(); else setErr(errMsg(r, 'Could not delete the workflow.')); };

  if (denied) return <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px' }}><h1 style={{ margin: '0 0 14px', fontSize: 26, color: C.ink }}>Workflows</h1><div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Owners and admins only</div><div style={{ color: C.soft }}>Workflows can be managed by workspace owners and admins.</div></div></div>;

  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 220 }}><h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Workflows</h1><div style={{ fontSize: 14, color: C.soft, marginTop: 2 }}>Automate routine steps. Every run is logged in the execution history.</div></div>
        <button style={btn(true)} onClick={() => setEditing('new')}><Icon name="plus" size={16} color="#fff" />New workflow</button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {([['list', 'Workflows'], ['history', 'Execution history']] as const).map(([k, l]) => <button key={k} onClick={() => { setTab(k); if (k === 'list') setHistFor(''); }} style={{ ...btn(tab === k), borderRadius: 20, padding: '7px 16px' }}>{l}</button>)}
      </div>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}

      {tab === 'history' ? <History key={histFor} workflows={items || []} initialWorkflow={histFor} lk={lk} /> : (<>
        {items && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 14, marginBottom: 16 }}>
          <Stat label="Active" value={items.filter(w => w.enabled).length} fg={C.green} /><Stat label="Paused" value={items.filter(w => !w.enabled).length} fg={C.grey} />
          <Stat label="Runs (7 days)" value={stats ? stats.success + stats.failed + stats.skipped : '—'} fg={C.blue} /><Stat label="Failed (7 days)" value={stats ? stats.failed : '—'} fg={C.red} />
        </div>}
        {!items ? <div style={{ ...card, padding: 30, color: C.soft }}>Loading…</div> : items.length === 0 && !err ? (
          <div style={{ ...card, padding: 44, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>No workflows yet</div><div style={{ color: C.soft, marginBottom: 16 }}>For example: when someone writes “refund”, post a note in #support. Or: when a task is created, post it in #team.</div><button style={btn(true)} onClick={() => setEditing('new')}>Create your first workflow</button></div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>{items.map(w => (
            <div key={w.id} style={{ ...card, padding: 18, opacity: w.enabled ? 1 : 0.75 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 17, fontWeight: 800, flex: 1, minWidth: 180 }}>{w.name}</div>
                {w.lastStatus && <Chip text={`Last run: ${RUN[w.lastStatus].label}`} fg={RUN[w.lastStatus].fg} bg={RUN[w.lastStatus].bg} />}
                <button onClick={() => toggle(w)} role="switch" aria-checked={w.enabled} aria-label={w.enabled ? 'Pause workflow' : 'Turn workflow on'} style={{ width: 44, height: 24, borderRadius: 14, border: 'none', cursor: 'pointer', position: 'relative', background: w.enabled ? C.green : '#CFCCE3' }}><span style={{ position: 'absolute', top: 3, left: w.enabled ? 23 : 3, width: 18, height: 18, borderRadius: 9, background: '#fff', transition: 'left .15s' }} /></button>
                <span style={{ fontSize: 13, fontWeight: 700, color: w.enabled ? C.green : C.grey, width: 52 }}>{w.enabled ? 'On' : 'Paused'}</span>
              </div>
              {w.description && <div style={{ fontSize: 13.5, color: C.soft, marginTop: 4 }}>{w.description}</div>}
              <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.6 }}>
                <div><b style={{ color: C.brand }}>When</b> · {triggerText(w.trigger, lk)}</div>
                {w.actions.map((a: any, i: number) => <div key={i}><b style={{ color: C.brand }}>Then</b> · {actionText(a, lk)}</div>)}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12, fontSize: 13, color: C.soft }}>
                <span style={{ flex: 1 }}>{w.runCount} run{w.runCount === 1 ? '' : 's'}{w.lastRunAt ? ` · last ${when(w.lastRunAt)}` : ''} · runs as {w.createdBy?.name || 'a removed user'}</span>
                <button style={{ ...btn(), padding: '6px 12px' }} onClick={() => { setHistFor(w.id); setTab('history'); }}>History</button>
                <button style={{ ...btn(), padding: '6px 12px' }} onClick={() => setEditing(w)}>Edit</button>
                <button style={{ ...btn(), padding: '6px 12px', color: C.red }} onClick={() => remove(w)}>Delete</button>
              </div>
            </div>))}</div>)}
      </>)}
      {editing && <Builder existing={editing === 'new' ? null : editing} lk={lk} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}
