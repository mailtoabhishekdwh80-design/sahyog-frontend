'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from './ui-icons';

/**
 * AI workplace screens: Assistant, Knowledge search, Action items, Project intelligence, Agents, Usage & cost.
 * Everything is real data from /api/v1/ai. AI is OFF until an owner/admin turns it on and the server has a key;
 * the screens say so plainly instead of failing. Knowledge search and project metrics work without AI.
 */
const C = {
  page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890', brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF',
  green: '#1F9D63', greenBg: '#E4F6EC', orange: '#D9822B', orangeBg: '#FFF1DF', red: '#D93B5A', redBg: '#FFE6EC', blue: '#2F7BE0', blueBg: '#E5F0FF', grey: '#8A87A6', greyBg: '#EEEDF6',
};
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)' };
const btn = (primary = false): React.CSSProperties => ({ border: primary ? 'none' : `1px solid ${C.line}`, background: primary ? `linear-gradient(135deg,${C.brand},${C.brandDark})` : '#fff', color: primary ? '#fff' : C.ink, borderRadius: 11, padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 });
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 14, color: C.ink, background: '#fff', outline: 'none' };
const lab: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 5, display: 'block' };
const errMsg = (r: any, f: string) => r?.error?.message || f;
const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} style={{ ...input, width: 'auto', fontWeight: 600, cursor: 'pointer', ...(p.style || {}) }} />;
const when = (d: string) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const n0 = (n: number) => n.toLocaleString();

function Chip({ text, fg, bg }: { text: string; fg: string; bg: string }) { return <span style={{ background: bg, color: fg, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap' }}>{text}</span>; }
function Stat({ label, value, fg, sub }: { label: string; value: React.ReactNode; fg: string; sub?: string }) { return <div style={{ ...card, padding: 16, borderTop: `4px solid ${fg}` }}><div style={{ fontSize: 12.5, fontWeight: 700, color: C.soft }}>{label}</div><div style={{ fontSize: 26, fontWeight: 800, color: C.ink, lineHeight: 1.15 }}>{value}</div>{sub && <div style={{ fontSize: 12, color: C.soft, marginTop: 2 }}>{sub}</div>}</div>; }
function Banner({ text, onRetry, tone = 'error' }: { text: string; onRetry?: () => void; tone?: 'error' | 'info' }) {
  const t = tone === 'error' ? { fg: C.red, bg: C.redBg } : { fg: C.orange, bg: C.orangeBg };
  return <div style={{ background: t.bg, color: t.fg, borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600, display: 'flex', gap: 12, alignItems: 'center' }}><span style={{ flex: 1 }}>{text}</span>{onRetry && <button onClick={onRetry} style={{ ...btn(), padding: '4px 12px' }}>Retry</button>}</div>;
}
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
function Page({ title, subtitle, children, right }: { title: string; subtitle: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 220 }}><h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{title}</h1><div style={{ fontSize: 14, color: C.soft, marginTop: 2 }}>{subtitle}</div></div>{right}
      </div>
      {children}
    </div>
  );
}
function Denied({ title }: { title: string }) { return <Page title={title} subtitle=""><div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Owners and admins only</div><div style={{ color: C.soft }}>This screen is available to workspace owners and admins.</div></div></Page>; }

/* ───────────── shared data ───────────── */
type Status = { configured: boolean; enabled: boolean; ready: boolean; dailyCap: number; perUserDailyCap: number; usedToday: number; myUsedToday: number; isAdmin: boolean; model?: string | null; inputRate?: number | null; outputRate?: number | null };
function useStatus() {
  const [s, setS] = useState<Status | null>(null); const [err, setErr] = useState('');
  const load = useCallback(async () => { try { const r = await api.aiStatus(); if (r?.data) { setS(r.data); setErr(''); } else setErr(errMsg(r, 'Could not load AI status.')); } catch { setErr('Could not reach the server.'); } }, []);
  useEffect(() => { load(); }, [load]);
  return { s, err, reload: load };
}
function useLookups() {
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]); const [boards, setBoards] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    Promise.all([api.channels(), api.boards()]).then(([c, b]: any[]) => {
      setChannels((c?.data || []).filter((x: any) => x.type !== 'direct' && x.type !== 'dm').map((x: any) => ({ id: x.id, name: x.name })));
      setBoards((b?.data || []).map((x: any) => ({ id: x.id, name: x.name })));
    }).catch(() => undefined);
  }, []);
  return { channels, boards };
}
/** Explains why AI is not usable. `needed` = the screen cannot do anything without AI. */
function AiNotice({ s, needed }: { s: Status | null; needed: boolean }) {
  if (!s || s.ready) return null;
  const text = !s.configured
    ? 'AI is not set up on the server yet. Ask your administrator to add the AI key.'
    : s.isAdmin ? 'AI is turned off for this workspace. Turn it on in “AI usage & cost”.' : 'AI is turned off for this workspace. An owner or admin can turn it on.';
  return <div style={{ marginBottom: 14 }}><Banner tone="info" text={needed ? text : text + ' This screen still works without it.'} /></div>;
}
const PRIVACY = 'AI answers can be wrong. Text you send is processed by Anthropic. Aadhaar, PAN, card, mobile and access-key patterns are removed first. Only content you can already see is used.';

/* ═══════════════════════ 8. AI Assistant ═══════════════════════ */
export function AiAssistantScreen() {
  const { s, reload } = useStatus(); const { channels, boards } = useLookups();
  const [agents, setAgents] = useState<any[]>([]); const [agentId, setAgentId] = useState(''); const [channelId, setChannelId] = useState(''); const [boardId, setBoardId] = useState('');
  const [msgs, setMsgs] = useState<{ role: 'user' | 'assistant'; content: string; error?: boolean }[]>([]); const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { api.aiAgents().then((r: any) => setAgents(r?.data || [])).catch(() => undefined); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);
  const send = async () => {
    const m = text.trim(); if (!m || busy) return;
    const history = msgs.filter(x => !x.error).slice(-10).map(x => ({ role: x.role, content: x.content }));
    setMsgs(x => [...x, { role: 'user', content: m }]); setText(''); setBusy(true);
    const r = await api.aiAssistant({ message: m, history, agentId: agentId || null, channelId: channelId || null, boardId: boardId || null });
    setBusy(false); reload();
    setMsgs(x => [...x, r?.data ? { role: 'assistant', content: r.data.reply } : { role: 'assistant', content: errMsg(r, 'Something went wrong.'), error: true }]);
  };
  const disabled = !!s && !s.ready;
  return (
    <Page title="AI Assistant" subtitle="Ask questions, summarise work and draft ideas, optionally using a channel or board as context." right={s && <Chip text={`${s.myUsedToday} of ${s.perUserDailyCap} AI uses today`} fg={C.brand} bg={C.brandSoft} />}>
      <AiNotice s={s} needed />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <Select value={agentId} onChange={e => setAgentId(e.target.value)} aria-label="Agent"><option value="">Deemona AI (no agent)</option>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
        <Select value={channelId} onChange={e => setChannelId(e.target.value)} aria-label="Channel context"><option value="">No channel context</option>{channels.map(c => <option key={c.id} value={c.id}>Use #{c.name}</option>)}</Select>
        <Select value={boardId} onChange={e => setBoardId(e.target.value)} aria-label="Board context"><option value="">No board context</option>{boards.map(b => <option key={b.id} value={b.id}>Use board {b.name}</option>)}</Select>
        {msgs.length > 0 && <button style={btn()} onClick={() => setMsgs([])}>Clear chat</button>}
      </div>
      <div style={{ ...card, padding: 18, minHeight: 320, maxHeight: '55vh', overflow: 'auto', display: 'grid', gap: 12, alignContent: 'start' }}>
        {msgs.length === 0 && <div style={{ color: C.soft, textAlign: 'center', padding: '50px 10px' }}><div style={{ fontSize: 18, fontWeight: 800, color: C.ink, marginBottom: 6 }}>How can I help?</div>Try: “Summarise this channel”, “What is overdue on this board?”, or “Draft a polite reminder”.</div>}
        {msgs.map((m, i) => (
          <div key={i} style={{ justifySelf: m.role === 'user' ? 'end' : 'start', maxWidth: '80%', background: m.error ? C.redBg : m.role === 'user' ? `linear-gradient(135deg,${C.brand},${C.brandDark})` : '#FAF9FF', color: m.error ? C.red : m.role === 'user' ? '#fff' : C.ink, borderRadius: 14, padding: '10px 14px', whiteSpace: 'pre-wrap', fontSize: 14.5, lineHeight: 1.55 }}>{m.content}</div>))}
        {busy && <div style={{ color: C.soft, fontSize: 14 }}>Thinking…</div>}<div ref={end} />
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
        <textarea style={{ ...input, minHeight: 52, resize: 'vertical' }} value={text} maxLength={4000} disabled={disabled} placeholder={disabled ? 'AI is not available right now' : 'Ask anything…'} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button style={{ ...btn(true), opacity: !text.trim() || busy || disabled ? 0.5 : 1 }} disabled={!text.trim() || busy || disabled} onClick={send}>Send</button>
      </div>
      <div style={{ fontSize: 12.5, color: C.soft, marginTop: 8 }}>{PRIVACY}</div>
    </Page>
  );
}

/* ═══════════════════════ 9. Knowledge Search ═══════════════════════ */
export function KnowledgeSearchScreen() {
  const { s, reload } = useStatus(); const [q, setQ] = useState(''); const [res, setRes] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [ans, setAns] = useState<any>(null); const [ansErr, setAnsErr] = useState(''); const [asking, setAsking] = useState(false);
  const search = async () => {
    if (q.trim().length < 2) return; setBusy(true); setErr(''); setAns(null); setAnsErr('');
    const r = await api.aiKnowledgeSearch(q.trim()); setBusy(false);
    if (r?.data) setRes(r.data); else { setRes(null); setErr(errMsg(r, 'Search failed.')); }
  };
  const ask = async () => { setAsking(true); setAnsErr(''); const r = await api.aiKnowledgeAnswer(q.trim()); setAsking(false); reload(); if (r?.data) setAns(r.data); else setAnsErr(errMsg(r, 'Could not get an answer.')); };
  const total = res ? res.messages.length + res.tasks.length : 0;
  return (
    <Page title="Knowledge Search" subtitle="Find messages and tasks across everything you have access to. Ask AI for an answer drawn from the results.">
      <AiNotice s={s} needed={false} />
      <form onSubmit={e => { e.preventDefault(); search(); }} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <input style={input} value={q} maxLength={200} placeholder="e.g. refund policy, Q3 budget, onboarding checklist" onChange={e => setQ(e.target.value)} aria-label="Search" />
        <button type="submit" style={{ ...btn(true), opacity: q.trim().length < 2 || busy ? 0.5 : 1 }} disabled={q.trim().length < 2 || busy}><Icon name="search" size={16} color="#fff" />{busy ? 'Searching…' : 'Search'}</button>
      </form>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} /></div>}
      {res && <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, color: C.soft, flex: 1 }}>{total} result{total === 1 ? '' : 's'} · searched the latest {n0(res.meta.messagesScanned)} messages in your channels{res.meta.truncated ? ' (older messages are not searched)' : ''} and all tasks you can see. Direct messages are not searched.</span>
          {total > 0 && <button style={{ ...btn(true), opacity: asking || !s?.ready ? 0.5 : 1 }} disabled={asking || !s?.ready} title={s?.ready ? '' : 'AI is not available'} onClick={ask}>{asking ? 'Asking…' : 'Ask AI to answer'}</button>}
        </div>
        {ansErr && <div style={{ marginBottom: 12 }}><Banner text={ansErr} /></div>}
        {ans?.answer && <div style={{ ...card, padding: 18, marginBottom: 14, borderLeft: `5px solid ${C.brand}` }}>
          <div style={{ fontWeight: 800, marginBottom: 6 }}>AI answer</div><div style={{ whiteSpace: 'pre-wrap', fontSize: 14.5, lineHeight: 1.6 }}>{ans.answer}</div>
          <div style={{ fontSize: 13, color: C.soft, marginTop: 10 }}>{ans.sources.map((x: any) => <div key={x.n}>[{x.n}] {x.label}</div>)}</div>
          <div style={{ fontSize: 12.5, color: C.soft, marginTop: 8 }}>{PRIVACY}</div></div>}
        {total === 0 && <div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Nothing found</div><div style={{ color: C.soft }}>Try fewer or different words. All words must appear in the same message or task.</div></div>}
        {res.messages.length > 0 && <div style={{ ...card, padding: 18, marginBottom: 14 }}><div style={{ fontWeight: 800, marginBottom: 8 }}>Messages ({res.messages.length})</div>
          {res.messages.map((m: any) => <div key={m.id} style={{ padding: '10px 0', borderTop: `1px solid ${C.line}` }}><div style={{ fontSize: 13, color: C.soft }}><b style={{ color: C.ink }}>{m.sender}</b> in <b style={{ color: C.brand }}>#{m.channelName}</b> · {when(m.sentAt)}</div><div style={{ fontSize: 14.5, marginTop: 3, whiteSpace: 'pre-wrap' }}>{m.snippet}</div></div>)}</div>}
        {res.tasks.length > 0 && <div style={{ ...card, padding: 18 }}><div style={{ fontWeight: 800, marginBottom: 8 }}>Tasks ({res.tasks.length})</div>
          {res.tasks.map((t: any) => <div key={t.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 0', borderTop: `1px solid ${C.line}`, flexWrap: 'wrap' }}><span style={{ flex: 1, fontWeight: 600 }}>{t.title}</span><span style={{ fontSize: 13, color: C.soft }}>{t.boardName}</span><Chip text={t.status} fg={C.blue} bg={C.blueBg} /><Chip text={t.priority} fg={C.grey} bg={C.greyBg} /></div>)}</div>}
      </>}
    </Page>
  );
}

/* ═══════════════════════ 10. Action Items ═══════════════════════ */
export function ActionItemsScreen() {
  const { s, reload } = useStatus(); const { channels, boards } = useLookups();
  const [channelId, setChannelId] = useState(''); const [days, setDays] = useState(3); const [items, setItems] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  const [boardId, setBoardId] = useState(''); const [lists, setLists] = useState<{ id: string; name: string }[]>([]); const [listId, setListId] = useState(''); const [created, setCreated] = useState(''); const [creating, setCreating] = useState(false);
  const find = async () => {
    if (!channelId) return; setBusy(true); setErr(''); setItems(null); setCreated(''); setNote('');
    const r = await api.aiActionItems(channelId, days); setBusy(false); reload();
    if (r?.data) { setItems(r.data.items.map((x: any) => ({ ...x, on: true }))); setNote(r.data.note || `Read ${r.data.messagesRead} messages.`); } else setErr(errMsg(r, 'Could not find action items.'));
  };
  useEffect(() => { setListId(''); setLists([]); if (boardId) api.lists(boardId).then((r: any) => setLists((r?.data || []).map((l: any) => ({ id: l.id, name: l.name })))); }, [boardId]);
  const picked = (items || []).filter(i => i.on && i.title.trim());
  const create = async () => {
    setCreating(true); setErr(''); let ok = 0; const failed: string[] = [];
    for (const it of picked) {
      const r = await api.aiCreateTask(boardId, { title: it.title.trim(), listId, priority: it.priority, ...(it.assigneeId ? { assigneeIds: [it.assigneeId] } : {}) });
      if (r?.data) ok++; else failed.push(it.title);
    }
    setCreating(false); setCreated(`${ok} task${ok === 1 ? '' : 's'} created.${failed.length ? ` ${failed.length} failed: ${failed.join(', ')}` : ''}`);
    if (ok) setItems((items || []).filter(i => !(i.on && !failed.includes(i.title))));
  };
  return (
    <Page title="Action Items" subtitle="Let AI pull out who-needs-to-do-what from a channel. Nothing is created until you review it and press Create.">
      <AiNotice s={s} needed />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <Select value={channelId} onChange={e => setChannelId(e.target.value)} aria-label="Channel"><option value="">Choose a channel…</option>{channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
        <Select value={days} onChange={e => setDays(Number(e.target.value))} aria-label="Period">{[1, 3, 7, 14].map(d => <option key={d} value={d}>Last {d} day{d > 1 ? 's' : ''}</option>)}</Select>
        <button style={{ ...btn(true), opacity: !channelId || busy || !s?.ready ? 0.5 : 1 }} disabled={!channelId || busy || !s?.ready} onClick={find}>{busy ? 'Reading…' : 'Find action items'}</button>
      </div>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} /></div>}
      {created && <div style={{ marginBottom: 14 }}><Banner tone="info" text={created} /></div>}
      {items && (items.length === 0 ? <div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>No action items found</div><div style={{ color: C.soft }}>{note}</div></div> : (
        <div style={{ ...card, padding: 18 }}>
          <div style={{ fontSize: 13, color: C.soft, marginBottom: 10 }}>{note} Edit anything that looks wrong, untick what you do not want.</div>
          {items.map((it, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 0', borderTop: `1px solid ${C.line}`, flexWrap: 'wrap' }}>
              <input type="checkbox" checked={it.on} aria-label={`Include item ${i + 1}`} onChange={e => setItems(items.map((x, j) => j === i ? { ...x, on: e.target.checked } : x))} />
              <input style={{ ...input, flex: 1, minWidth: 220 }} value={it.title} maxLength={200} onChange={e => setItems(items.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} />
              <Select value={it.priority} onChange={e => setItems(items.map((x, j) => j === i ? { ...x, priority: e.target.value } : x))}>{['low', 'medium', 'high', 'critical'].map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</Select>
              <span style={{ fontSize: 13, color: it.assigneeId ? C.green : C.soft, minWidth: 130 }}>{it.assigneeName ? (it.assigneeId ? `Assign to ${it.assigneeName}` : `${it.assigneeName} (not matched)`) : 'Unassigned'}{it.dueHint ? ` · ${it.dueHint}` : ''}</span>
            </div>))}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 14, borderTop: `1px solid ${C.line}`, paddingTop: 14 }}>
            <b style={{ fontSize: 14 }}>Create as tasks on</b>
            <Select value={boardId} onChange={e => setBoardId(e.target.value)} aria-label="Board"><option value="">Choose a board…</option>{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
            <Select value={listId} disabled={!boardId} onChange={e => setListId(e.target.value)} aria-label="List"><option value="">{boardId ? 'Choose a list…' : 'Pick a board first'}</option>{lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
            <button style={{ ...btn(true), opacity: !boardId || !listId || !picked.length || creating ? 0.5 : 1 }} disabled={!boardId || !listId || !picked.length || creating} onClick={create}>{creating ? 'Creating…' : `Create ${picked.length} task${picked.length === 1 ? '' : 's'}`}</button>
          </div>
        </div>))}
      <div style={{ fontSize: 12.5, color: C.soft, marginTop: 10 }}>{PRIVACY}</div>
    </Page>
  );
}

/* ═══════════════════════ 11. Project Intelligence ═══════════════════════ */
const HEALTH: Record<string, { label: string; fg: string; bg: string }> = { on_track: { label: 'On track', fg: C.green, bg: C.greenBg }, at_risk: { label: 'At risk', fg: C.orange, bg: C.orangeBg }, off_track: { label: 'Off track', fg: C.red, bg: C.redBg } };
export function ProjectIntelScreen() {
  const { s, reload } = useStatus(); const { boards } = useLookups(); const [boardId, setBoardId] = useState(''); const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [writing, setWriting] = useState(false);
  useEffect(() => { if (!boardId && boards.length) setBoardId(boards[0].id); }, [boards, boardId]);
  const load = useCallback(async (narrative = false) => {
    if (!boardId) return; narrative ? setWriting(true) : setBusy(true); setErr('');
    const r = await api.aiProjectIntel(boardId, narrative); narrative ? setWriting(false) : setBusy(false); if (narrative) reload();
    if (r?.data) setD(r.data); else { if (!narrative) setD(null); setErr(errMsg(r, 'Could not load the project.')); }
  }, [boardId, reload]);
  useEffect(() => { setD(null); load(false); }, [load]);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  return (
    <Page title="Project Intelligence" subtitle="Health, risks and progress for a board, calculated from your real tasks. AI can add a written summary."
      right={<Select value={boardId} onChange={e => setBoardId(e.target.value)} aria-label="Board">{boards.length === 0 && <option value="">No boards</option>}{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>}>
      <AiNotice s={s} needed={false} />
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={() => load(false)} /></div>}
      {busy && <div style={{ ...card, padding: 30, color: C.soft }}>Loading…</div>}
      {d && <>
        <div style={{ ...card, padding: 18, marginBottom: 16, display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <Chip text={HEALTH[d.health].label} fg={HEALTH[d.health].fg} bg={HEALTH[d.health].bg} />
          <div style={{ flex: 1, minWidth: 220, fontSize: 14.5 }}>{d.risks.length === 0 ? 'No risks detected from the current tasks.' : d.risks.map((r: string, i: number) => <div key={i}>• {r}</div>)}</div>
          <button style={{ ...btn(true), opacity: writing || !s?.ready ? 0.5 : 1 }} disabled={writing || !s?.ready} onClick={() => load(true)}>{writing ? 'Writing…' : 'Write AI summary'}</button>
        </div>
        {d.narrative && <div style={{ ...card, padding: 18, marginBottom: 16, borderLeft: `5px solid ${C.brand}` }}><div style={{ fontWeight: 800, marginBottom: 6 }}>AI summary</div><div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{d.narrative}</div><div style={{ fontSize: 12.5, color: C.soft, marginTop: 8 }}>Written by AI from the numbers on this page. Check it before sharing.</div></div>}
        {d.narrativeError && <div style={{ marginBottom: 16 }}><Banner tone="info" text={d.narrativeError.message} /></div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 14, marginBottom: 16 }}>
          <Stat label="Tasks" value={d.total} fg={C.grey} /><Stat label="Done" value={d.done} fg={C.green} sub={`${pct(d.done, d.total)}%`} /><Stat label="Open" value={d.open} fg={C.blue} />
          <Stat label="Overdue" value={d.overdue} fg={C.red} /><Stat label="Due in 7 days" value={d.dueSoon} fg={C.orange} /><Stat label="No owner" value={d.unassigned} fg={C.grey} /><Stat label="Done last 7 days" value={d.completedLast7Days} fg={C.green} sub={`${d.createdLast7Days} created`} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 16 }}>
          <div style={{ ...card, padding: 18 }}><div style={{ fontWeight: 800, marginBottom: 10 }}>By list</div>
            {d.byList.map((l: any) => <div key={l.name} style={{ marginBottom: 8 }}><div style={{ display: 'flex', fontSize: 14 }}><span style={{ flex: 1 }}>{l.name}</span><b>{l.n}</b></div><div style={{ height: 8, background: C.greyBg, borderRadius: 6 }}><div style={{ width: `${pct(l.n, Math.max(1, d.total))}%`, height: 8, background: C.brand, borderRadius: 6 }} /></div></div>)}</div>
          <div style={{ ...card, padding: 18 }}><div style={{ fontWeight: 800, marginBottom: 10 }}>Open tasks by person</div>
            {d.byPerson.length === 0 ? <div style={{ color: C.soft }}>No assigned open tasks.</div> : d.byPerson.map((p: any) => <div key={p.id} style={{ display: 'flex', padding: '6px 0', borderTop: `1px solid ${C.line}`, fontSize: 14 }}><span style={{ flex: 1 }}>{p.name}</span><b>{p.open}</b></div>)}</div>
          <div style={{ ...card, padding: 18, gridColumn: '1 / -1' }}><div style={{ fontWeight: 800, marginBottom: 10 }}>Milestones</div>
            {d.milestones.length === 0 ? <div style={{ color: C.soft }}>No milestones on this board.</div> : d.milestones.map((m: any) => <div key={m.id} style={{ padding: '8px 0', borderTop: `1px solid ${C.line}` }}><div style={{ display: 'flex', fontSize: 14, gap: 10 }}><b style={{ flex: 1 }}>{m.title}</b><span style={{ color: C.soft }}>{m.dueDate ? new Date(m.dueDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'No date'} · {m.done}/{m.total} done</span></div><div style={{ height: 8, background: C.greyBg, borderRadius: 6, marginTop: 6 }}><div style={{ width: `${pct(m.done, m.total)}%`, height: 8, background: C.green, borderRadius: 6 }} /></div></div>)}</div>
        </div>
        <div style={{ fontSize: 12.5, color: C.soft, marginTop: 10 }}>Health rule: off track if a milestone is overdue or 30% or more of open tasks are overdue; at risk if anything is overdue, 30% or more have no owner, or nothing was finished in 7 days.</div>
      </>}
    </Page>
  );
}

/* ═══════════════════════ 12. AI Agent Management ═══════════════════════ */
function AgentForm({ existing, channels, boards, onClose, onSaved }: { existing: any | null; channels: any[]; boards: any[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ name: existing?.name || '', description: existing?.description || '', instructions: existing?.instructions || '', enabled: existing?.enabled ?? true, channelIds: existing?.channelIds || [] as string[], boardIds: existing?.boardIds || [] as string[] });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const tog = (k: 'channelIds' | 'boardIds', id: string) => setV(x => ({ ...x, [k]: x[k].includes(id) ? x[k].filter((i: string) => i !== id) : [...x[k], id].slice(0, 20) }));
  const save = async () => {
    if (!v.name.trim() || !v.instructions.trim()) return setErr('Give the agent a name and instructions.'); setBusy(true); setErr('');
    const body = { name: v.name.trim(), description: v.description.trim() || null, instructions: v.instructions.trim(), enabled: v.enabled, channelIds: v.channelIds, boardIds: v.boardIds };
    const r = existing ? await api.aiAgentUpdate(existing.id, body) : await api.aiAgentCreate(body); setBusy(false);
    if (r?.data) { onSaved(); onClose(); } else setErr(errMsg(r, 'Could not save the agent.'));
  };
  const box = (items: any[], k: 'channelIds' | 'boardIds', pre: string) => <div style={{ maxHeight: 130, overflow: 'auto', border: `1px solid ${C.line}`, borderRadius: 10, padding: 8 }}>{items.length === 0 && <span style={{ color: C.soft, fontSize: 13 }}>None available</span>}{items.map(i => <label key={i.id} style={{ display: 'flex', gap: 8, fontSize: 14, padding: '3px 0', cursor: 'pointer' }}><input type="checkbox" checked={v[k].includes(i.id)} onChange={() => tog(k, i.id)} />{pre}{i.name}</label>)}</div>;
  return (
    <Modal title={existing ? 'Edit agent' : 'New agent'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div><label style={lab}>Name</label><input style={input} value={v.name} maxLength={80} autoFocus onChange={e => setV({ ...v, name: e.target.value })} placeholder="e.g. Finance helper" /></div>
        <div><label style={lab}>What it is for (shown to everyone)</label><input style={input} value={v.description} maxLength={300} onChange={e => setV({ ...v, description: e.target.value })} /></div>
        <div><label style={lab}>Instructions</label><textarea style={{ ...input, minHeight: 110, resize: 'vertical' }} value={v.instructions} maxLength={4000} onChange={e => setV({ ...v, instructions: e.target.value })} placeholder="How should this agent behave? e.g. Answer as a careful finance analyst. Keep answers short and cite numbers from the context." /></div>
        <div><label style={lab}>Extra channels it may read</label>{box(channels, 'channelIds', '#')}</div>
        <div><label style={lab}>Extra boards it may read</label>{box(boards, 'boardIds', '')}</div>
        <label style={{ display: 'flex', gap: 8, fontSize: 14, cursor: 'pointer' }}><input type="checkbox" checked={v.enabled} onChange={e => setV({ ...v, enabled: e.target.checked })} />Available to everyone in the workspace</label>
        <div style={{ fontSize: 12.5, color: C.soft, lineHeight: 1.5 }}>An agent never sees more than the person asking can see. If someone is not a member of a channel, the agent will not read it for them. Agents cannot take actions; they only answer.</div>
        {err && <Banner text={err} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button style={btn()} onClick={onClose}>Cancel</button><button style={{ ...btn(true), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save agent'}</button></div>
      </div>
    </Modal>
  );
}
export function AiAgentsScreen() {
  const { s } = useStatus(); const lk = useLookups(); const [items, setItems] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [editing, setEditing] = useState<any | 'new' | null>(null);
  const load = useCallback(async () => { setErr(''); const r = await api.aiAgents(); if (r?.data) setItems(r.data); else { setItems([]); setErr(errMsg(r, 'Could not load agents.')); } }, []);
  useEffect(() => { load(); }, [load]);
  const admin = !!s?.isAdmin;
  const toggle = async (a: any) => { const r = await api.aiAgentUpdate(a.id, { enabled: !a.enabled }); if (r?.data) load(); else setErr(errMsg(r, 'Could not change the agent.')); };
  const remove = async (a: any) => { if (!window.confirm(`Delete the agent “${a.name}”?`)) return; const r = await api.aiAgentDelete(a.id); if (r?.data) load(); else setErr(errMsg(r, 'Could not delete the agent.')); };
  return (
    <Page title="AI Agents" subtitle={admin ? 'Create specialised assistants with their own instructions and extra context. People use them from the AI Assistant.' : 'Specialised assistants set up by your admins. Pick one in the AI Assistant.'} right={admin && <button style={btn(true)} onClick={() => setEditing('new')}><Icon name="plus" size={16} color="#fff" />New agent</button>}>
      <AiNotice s={s} needed={false} />
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {!items ? <div style={{ ...card, padding: 30, color: C.soft }}>Loading…</div> : items.length === 0 && !err ? (
        <div style={{ ...card, padding: 44, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>No agents yet</div><div style={{ color: C.soft, marginBottom: admin ? 16 : 0 }}>{admin ? 'For example: a finance helper that answers from your finance channel, or an onboarding buddy.' : 'Your admins have not set up any agents.'}</div>{admin && <button style={btn(true)} onClick={() => setEditing('new')}>Create your first agent</button>}</div>
      ) : <div style={{ display: 'grid', gap: 14 }}>{items.map(a => (
        <div key={a.id} style={{ ...card, padding: 18, opacity: a.enabled === false ? 0.75 : 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><div style={{ fontSize: 17, fontWeight: 800, flex: 1 }}>{a.name}</div>
            {admin && <><Chip text={a.enabled ? 'Available' : 'Turned off'} fg={a.enabled ? C.green : C.grey} bg={a.enabled ? C.greenBg : C.greyBg} />
              <button style={{ ...btn(), padding: '6px 12px' }} onClick={() => toggle(a)}>{a.enabled ? 'Turn off' : 'Turn on'}</button><button style={{ ...btn(), padding: '6px 12px' }} onClick={() => setEditing(a)}>Edit</button><button style={{ ...btn(), padding: '6px 12px', color: C.red }} onClick={() => remove(a)}>Delete</button></>}</div>
          {a.description && <div style={{ fontSize: 14, color: C.soft, marginTop: 4 }}>{a.description}</div>}
          {admin && <div style={{ fontSize: 13, color: C.soft, marginTop: 8, whiteSpace: 'pre-wrap' }}><b style={{ color: C.ink }}>Instructions:</b> {a.instructions.length > 220 ? a.instructions.slice(0, 220) + '…' : a.instructions}<br /><b style={{ color: C.ink }}>Extra context:</b> {a.channelIds.length} channel{a.channelIds.length === 1 ? '' : 's'}, {a.boardIds.length} board{a.boardIds.length === 1 ? '' : 's'}</div>}
        </div>))}</div>}
      {editing && <AgentForm existing={editing === 'new' ? null : editing} channels={lk.channels} boards={lk.boards} onClose={() => setEditing(null)} onSaved={load} />}
    </Page>
  );
}

/* ═══════════════════════ 13. AI Usage & Cost ═══════════════════════ */
const FEATURE: Record<string, string> = { assistant: 'Assistant', agent: 'Agents', search_answer: 'Knowledge answers', action_items: 'Action items', project_intel: 'Project summaries', summarize: 'Channel summaries', translate: 'Translation', suggest_tasks: 'Task suggestions', meeting_summary: 'Meeting summaries' };
export function AiUsageScreen() {
  const { s, reload } = useStatus(); const [days, setDays] = useState(30); const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [denied, setDenied] = useState(false);
  const [f, setF] = useState<any>(null); const [saving, setSaving] = useState(false); const [saveMsg, setSaveMsg] = useState('');
  const load = useCallback(async () => { setErr(''); const r = await api.aiUsage(days); if (r?.error?.code === 'FORBIDDEN') return setDenied(true); if (r?.data) setD(r.data); else setErr(errMsg(r, 'Could not load usage.')); }, [days]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (s && !f) setF({ enabled: s.enabled, dailyCap: s.dailyCap, perUserDailyCap: s.perUserDailyCap, model: s.model || '', inputRate: s.inputRate ?? '', outputRate: s.outputRate ?? '' }); }, [s, f]);
  if (denied || (s && !s.isAdmin)) return <Denied title="AI Usage & Cost" />;
  const save = async () => {
    setSaving(true); setSaveMsg(''); setErr('');
    const num = (x: any) => (x === '' || x == null ? null : Number(x));
    const r = await api.aiSaveSettings({ enabled: !!f.enabled, dailyCap: Number(f.dailyCap), perUserDailyCap: Number(f.perUserDailyCap), model: f.model.trim() || null, inputRate: num(f.inputRate), outputRate: num(f.outputRate) });
    setSaving(false); if (r?.data) { setSaveMsg('Saved.'); reload(); load(); } else setErr(errMsg(r, 'Could not save settings.'));
  };
  const max = useMemo(() => Math.max(1, ...(d?.byDay || []).map((x: any) => x.calls)), [d]);
  const cost = (v: number | null) => v == null ? '—' : `$${v.toFixed(v < 1 ? 4 : 2)}`;
  return (
    <Page title="AI Usage & Cost" subtitle="Control whether AI is on, set daily limits, and see what it is used for. Prompts and answers are never stored." right={<Select value={days} onChange={e => setDays(Number(e.target.value))}>{[7, 14, 30, 90].map(n => <option key={n} value={n}>Last {n} days</option>)}</Select>}>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {s && !s.configured && <div style={{ marginBottom: 14 }}><Banner tone="info" text="The server has no AI key yet. Add ANTHROPIC_API_KEY in your hosting settings (never in the app or in chat). Until then AI stays unavailable even if you turn it on here." /></div>}
      {f && <div style={{ ...card, padding: 18, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}><div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>Settings</div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700, cursor: 'pointer' }}><input type="checkbox" checked={f.enabled} onChange={e => setF({ ...f, enabled: e.target.checked })} />AI is {f.enabled ? 'on' : 'off'} for this workspace</label></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 12 }}>
          <div><label style={lab}>Daily limit (whole workspace)</label><input type="number" min={1} style={input} value={f.dailyCap} onChange={e => setF({ ...f, dailyCap: e.target.value })} /></div>
          <div><label style={lab}>Daily limit per person</label><input type="number" min={1} style={input} value={f.perUserDailyCap} onChange={e => setF({ ...f, perUserDailyCap: e.target.value })} /></div>
          <div><label style={lab}>Model name (optional)</label><input style={input} value={f.model} placeholder="server default" onChange={e => setF({ ...f, model: e.target.value })} /></div>
          <div><label style={lab}>Price per 1M input tokens (USD)</label><input type="number" min={0} step="0.01" style={input} value={f.inputRate} onChange={e => setF({ ...f, inputRate: e.target.value })} /></div>
          <div><label style={lab}>Price per 1M output tokens (USD)</label><input type="number" min={0} step="0.01" style={input} value={f.outputRate} onChange={e => setF({ ...f, outputRate: e.target.value })} /></div>
        </div>
        <div style={{ fontSize: 12.5, color: C.soft, margin: '10px 0' }}>Limits reset at midnight India time. Enter the prices from your AI provider’s price list to see cost estimates; the app does not guess prices. Turning AI on means workspace text you choose to use with AI is processed by Anthropic.</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><button style={{ ...btn(true), opacity: saving ? 0.6 : 1 }} disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save settings'}</button>{saveMsg && <span style={{ color: C.green, fontWeight: 700 }}>{saveMsg}</span>}</div>
      </div>}
      {d && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 14, marginBottom: 16 }}>
          <Stat label="AI uses" value={n0(d.summary.calls)} fg={C.brand} sub={`${d.summary.errors} failed`} /><Stat label="Input tokens" value={n0(d.summary.inputTokens)} fg={C.blue} /><Stat label="Output tokens" value={n0(d.summary.outputTokens)} fg={C.blue} />
          <Stat label="Estimated cost" value={cost(d.summary.costUsd)} fg={C.green} sub={d.costEstimated ? 'from your prices' : 'enter prices above'} />
          <Stat label="Today" value={`${d.today.calls} / ${d.today.dailyCap}`} fg={d.today.calls >= d.today.dailyCap ? C.red : C.orange} sub="workspace limit" /></div>
        <div style={{ ...card, padding: 18, marginBottom: 16 }}><div style={{ fontWeight: 800, marginBottom: 8 }}>AI uses per day</div>
          <svg viewBox="0 0 760 150" style={{ width: '100%', height: 'auto' }} role="img" aria-label="AI uses per day">
            {d.byDay.map((x: any, i: number) => { const w = 760 / d.byDay.length; const h = (x.calls / max) * 120; return <rect key={x.date} x={i * w + 1} y={130 - h} width={Math.max(2, w - 3)} height={h} fill={C.brand} rx={2}><title>{`${x.date}: ${x.calls} uses, ${n0(x.tokens)} tokens`}</title></rect>; })}
            <line x1="0" x2="760" y1="130" y2="130" stroke={C.line} /><text x="0" y="146" fontSize="11" fill={C.soft}>{d.byDay[0]?.date.slice(5)}</text><text x="760" y="146" fontSize="11" textAnchor="end" fill={C.soft}>{d.byDay[d.byDay.length - 1]?.date.slice(5)}</text></svg></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))', gap: 16 }}>
          <div style={{ ...card, padding: 18 }}><div style={{ fontWeight: 800, marginBottom: 8 }}>By feature</div>{d.byFeature.length === 0 ? <div style={{ color: C.soft }}>No AI use in this period.</div> : d.byFeature.map((x: any) => <div key={x.feature} style={{ display: 'flex', gap: 10, padding: '7px 0', borderTop: `1px solid ${C.line}`, fontSize: 14 }}><span style={{ flex: 1 }}>{FEATURE[x.feature] || x.feature}</span><span style={{ color: C.soft }}>{x.calls} uses</span><b>{cost(x.costUsd)}</b></div>)}</div>
          <div style={{ ...card, padding: 18 }}><div style={{ fontWeight: 800, marginBottom: 8 }}>By person (top 20)</div>{d.byUser.length === 0 ? <div style={{ color: C.soft }}>No AI use in this period.</div> : d.byUser.map((x: any) => <div key={x.userId || 'x'} style={{ display: 'flex', gap: 10, padding: '7px 0', borderTop: `1px solid ${C.line}`, fontSize: 14 }}><span style={{ flex: 1 }}>{x.name || 'Removed user'}</span><span style={{ color: C.soft }}>{x.calls} uses</span><b>{cost(x.costUsd)}</b></div>)}</div>
        </div></>}
    </Page>
  );
}
