'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from './ui-icons';

/**
 * DLP policies and Data classification. Real data from /api/v1/admin/dlp and /api/v1/admin/classification (owners and admins only).
 * Incidents never contain message text or the matched value, so none is shown here.
 */
const C = {
  page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890', brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF',
  green: '#1F9D63', greenBg: '#E4F6EC', orange: '#D9822B', orangeBg: '#FFF1DF', red: '#D93B5A', redBg: '#FFE6EC', blue: '#2F7BE0', blueBg: '#E5F0FF', grey: '#8A87A6', greyBg: '#EEEDF6',
};
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)' };
const btn = (primary = false): React.CSSProperties => ({ border: primary ? 'none' : `1px solid ${C.line}`, background: primary ? `linear-gradient(135deg,${C.brand},${C.brandDark})` : '#fff', color: primary ? '#fff' : C.ink, borderRadius: 11, padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 });
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 14, color: C.ink, background: '#fff', outline: 'none' };
const errMsg = (r: any, f: string) => r?.error?.message || f;
const isForbidden = (r: any) => r?.error?.code === 'FORBIDDEN' || r?.error?.code === 'INSUFFICIENT_PERMISSIONS' || r?.status === 403;

const ACTIONS: Record<string, { label: string; fg: string; bg: string; help: string }> = {
  block: { label: 'Block', fg: C.red, bg: C.redBg, help: 'The message is not sent and the person is told why.' },
  redact: { label: 'Redact', fg: C.orange, bg: C.orangeBg, help: 'The sensitive part is replaced with [REDACTED] and the message is sent.' },
  log_only: { label: 'Log only', fg: C.blue, bg: C.blueBg, help: 'The message is sent as written; an incident is recorded.' },
};
const SCOPE: Record<string, string> = { all: 'Channels and DMs', channels: 'Channels only', dm: 'DMs only' };
const TAKEN: Record<string, string> = { blocked: 'block', redacted: 'redact', logged: 'log_only' };

function Chip({ text, fg = C.brand, bg = C.brandSoft }: { text: string; fg?: string; bg?: string }) {
  return <span style={{ background: bg, color: fg, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap' }}>{text}</span>;
}
function Stat({ label, value, fg }: { label: string; value: React.ReactNode; fg: string }) {
  return <div style={{ ...card, padding: 16, borderTop: `4px solid ${fg}` }}><div style={{ fontSize: 12.5, fontWeight: 700, color: C.soft }}>{label}</div><div style={{ fontSize: 28, fontWeight: 800, color: C.ink, lineHeight: 1.15 }}>{value}</div></div>;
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
function Tabs({ tabs, value, onChange }: { tabs: [string, string][]; value: string; onChange: (v: string) => void }) {
  return <div style={{ display: 'flex', gap: 6, marginBottom: 16, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 13, padding: 4, width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
    {tabs.map(([k, l]) => <button key={k} onClick={() => onChange(k)} style={{ border: 'none', cursor: 'pointer', borderRadius: 10, padding: '8px 16px', fontSize: 14, fontWeight: 700, background: value === k ? C.brand : 'transparent', color: value === k ? '#fff' : C.soft }}>{l}</button>)}
  </div>;
}
const lab: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 5, display: 'block' };
function NoAccess() {
  return <div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Owners and admins only</div><div style={{ color: C.soft }}>Data protection settings can be viewed and changed by workspace owners and admins.</div></div>;
}

/* ═══════════════════════ DLP ═══════════════════════ */
function PolicyForm({ detectors, initial, onSave, onClose }: { detectors: any[]; initial?: any; onSave: (b: any) => Promise<string | null>; onClose: () => void }) {
  const [v, setV] = useState({
    name: initial?.name || '', description: initial?.description || '', detectors: new Set<string>(initial?.detectors || []),
    terms: (initial?.customTerms || []).join('\n'), action: initial?.action || 'block', appliesTo: initial?.appliesTo || 'all',
  });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async () => {
    const customTerms = v.terms.split(/[\n,]/).map((s: string) => s.trim()).filter(Boolean);
    if (!v.name.trim()) return setErr('Give the policy a name.');
    if (!v.detectors.size && !customTerms.length) return setErr('Choose at least one thing to look for, or add a custom word.');
    if (customTerms.some((t: string) => t.length < 2)) return setErr('Custom words must be at least 2 characters.');
    setBusy(true); setErr('');
    const e = await onSave({ name: v.name.trim(), description: v.description.trim() || null, detectors: Array.from(v.detectors), customTerms, action: v.action, appliesTo: v.appliesTo });
    setBusy(false); if (e) setErr(e);
  };
  return (
    <Modal title={initial ? 'Edit policy' : 'New DLP policy'} onClose={onClose} width={620}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div><label style={lab}>Name</label><input style={input} value={v.name} maxLength={200} autoFocus onChange={e => setV({ ...v, name: e.target.value })} placeholder="e.g. Government IDs" /></div>
        <div><label style={lab}>What to look for</label>
          <div style={{ display: 'grid', gap: 6 }}>
            {detectors.map(d => (
              <label key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 10px', borderRadius: 10, border: `1px solid ${C.line}`, background: v.detectors.has(d.id) ? C.brandSoft : '#fff', cursor: 'pointer' }}>
                <input type="checkbox" checked={v.detectors.has(d.id)} style={{ marginTop: 3 }} onChange={() => { const n = new Set(v.detectors); n.has(d.id) ? n.delete(d.id) : n.add(d.id); setV({ ...v, detectors: n }); }} />
                <span><b style={{ fontSize: 14 }}>{d.label}</b><br /><span style={{ fontSize: 12.5, color: C.soft }}>{d.description}</span></span>
              </label>
            ))}
          </div>
        </div>
        <div><label style={lab}>Custom words (optional, one per line)</label><textarea style={{ ...input, minHeight: 64, resize: 'vertical' }} value={v.terms} onChange={e => setV({ ...v, terms: e.target.value })} placeholder={'project falcon\nsalary sheet'} /><div style={{ fontSize: 12, color: C.soft, marginTop: 4 }}>Matched regardless of capital letters. Patterns are not supported, only plain words.</div></div>
        <div><label style={lab}>When it matches</label>
          <div style={{ display: 'grid', gap: 6 }}>
            {Object.entries(ACTIONS).map(([k, a]) => (
              <label key={k} style={{ display: 'flex', gap: 10, padding: '8px 10px', borderRadius: 10, border: `1px solid ${v.action === k ? a.fg : C.line}`, background: v.action === k ? a.bg : '#fff', cursor: 'pointer' }}>
                <input type="radio" name="act" checked={v.action === k} onChange={() => setV({ ...v, action: k })} /><span><b style={{ color: a.fg }}>{a.label}</b> <span style={{ fontSize: 13, color: C.soft }}>— {a.help}</span></span>
              </label>
            ))}
          </div>
        </div>
        <div><label style={lab}>Applies to</label><select style={input} value={v.appliesTo} onChange={e => setV({ ...v, appliesTo: e.target.value })}>{Object.entries(SCOPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div><label style={lab}>Note (optional)</label><input style={input} value={v.description} maxLength={1000} onChange={e => setV({ ...v, description: e.target.value })} /></div>
        {err && <Banner text={err} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button style={btn()} onClick={onClose}>Cancel</button><button style={{ ...btn(true), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create policy'}</button></div>
      </div>
    </Modal>
  );
}

export function DlpScreen() {
  const [tab, setTab] = useState('policies');
  const [detectors, setDetectors] = useState<any[]>([]); const [policies, setPolicies] = useState<any[] | null>(null);
  const [inc, setInc] = useState<any>(null); const [err, setErr] = useState(''); const [denied, setDenied] = useState(false); const [form, setForm] = useState<any>(null);
  const [text, setText] = useState(''); const [res, setRes] = useState<any>(null); const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    setErr('');
    try {
      const [d, p, i] = await Promise.all([api.dlpDetectors(), api.dlpPolicies(), api.dlpIncidents(50)]);
      if (isForbidden(p)) { setDenied(true); setPolicies([]); return; }
      setDetectors(d?.data || []);
      if (p?.data) setPolicies(p.data); else { setPolicies([]); setErr(errMsg(p, 'Could not load policies.')); }
      if (i?.data) setInc(i);
    } catch { setPolicies([]); setErr('Could not reach the server.'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (b: any): Promise<string | null> => {
    const r = form?.id ? await api.updateDlpPolicy(form.id, b) : await api.createDlpPolicy(b);
    if (r?.data) { setForm(null); load(); return null; } return errMsg(r, 'Could not save the policy.');
  };
  const toggle = async (p: any) => { const r = await api.updateDlpPolicy(p.id, { enabled: !p.enabled }); if (r?.data) load(); else setErr(errMsg(r, 'Could not update.')); };
  const remove = async (p: any) => {
    if (!window.confirm(`Delete the policy “${p.name}”? Messages will no longer be checked against it. Past incidents are kept.`)) return;
    const r = await api.deleteDlpPolicy(p.id); if (r?.data) load(); else setErr(errMsg(r, 'Could not delete.'));
  };
  const runTest = async () => { setTesting(true); setRes(null); const r = await api.dlpTest(text); setTesting(false); if (r?.data) setRes(r.data); else setErr(errMsg(r, 'Test failed.')); };
  const labelOf = useMemo(() => Object.fromEntries(detectors.map(d => [d.id, d.label])), [detectors]);
  const m = inc?.meta;

  if (denied) return <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px' }}><Header title="DLP Policies" subtitle="Stop sensitive data from leaving through messages." /><NoAccess /></div>;
  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <Header title="DLP Policies" subtitle="Detect Aadhaar, PAN, card numbers, secrets and your own words in messages, and block, mask or log them.">
        <button style={btn(true)} onClick={() => setForm({})}><Icon name="plus" size={16} color="#fff" />New policy</button>
      </Header>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {m && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 18 }}>
        <Stat label="Incidents, last 30 days" value={m.total} fg={C.brand} /><Stat label="Blocked" value={m.blocked} fg={C.red} /><Stat label="Redacted" value={m.redacted} fg={C.orange} /><Stat label="Logged only" value={m.logged} fg={C.blue} />
      </div>}
      <Tabs tabs={[['policies', 'Policies'], ['incidents', 'Incidents'], ['test', 'Test a message']]} value={tab} onChange={setTab} />

      {tab === 'policies' && (!policies ? <div style={{ ...card, padding: 30, color: C.soft }}>Loading policies…</div> : policies.length === 0 && !err ? (
        <div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>No policies yet</div><div style={{ color: C.soft, marginBottom: 16 }}>Nothing is being checked. Create a policy to start protecting messages.</div><button style={btn(true)} onClick={() => setForm({})}>Create the first policy</button></div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {policies.map(p => { const a = ACTIONS[p.action]; return (
            <div key={p.id} style={{ ...card, padding: 18, opacity: p.enabled ? 1 : 0.65 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}><div style={{ fontSize: 17, fontWeight: 800 }}>{p.name}</div>{p.description && <div style={{ fontSize: 13, color: C.soft }}>{p.description}</div>}</div>
                <Chip text={a.label} fg={a.fg} bg={a.bg} /><Chip text={SCOPE[p.appliesTo]} fg={C.soft} bg={C.greyBg} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><input type="checkbox" checked={p.enabled} onChange={() => toggle(p)} />{p.enabled ? 'On' : 'Off'}</label>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '12px 0' }}>
                {p.detectors.map((d: string) => <Chip key={d} text={labelOf[d] || d} />)}
                {p.customTerms.length > 0 && <Chip text={`${p.customTerms.length} custom word${p.customTerms.length === 1 ? '' : 's'}`} fg={C.green} bg={C.greenBg} />}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ flex: 1, fontSize: 13, color: C.soft }}>{p.incidents30d} incident{p.incidents30d === 1 ? '' : 's'} in the last 30 days</span>
                <button style={btn()} onClick={() => setForm(p)}>Edit</button><button style={{ ...btn(), color: C.red }} onClick={() => remove(p)}>Delete</button>
              </div>
            </div>); })}
        </div>
      ))}

      {tab === 'incidents' && (
        <div style={{ ...card, overflow: 'hidden' }}>
          {!inc ? <div style={{ padding: 30, color: C.soft }}>Loading incidents…</div> : inc.data.length === 0 ? <div style={{ padding: 40, textAlign: 'center', color: C.soft }}>No incidents yet. That is what you want to see.</div> : (
            <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead><tr style={{ background: '#FAF9FF', textAlign: 'left', color: C.soft, fontSize: 12.5 }}>{['When', 'Person', 'Where', 'Policy', 'Found', 'Action'].map(h => <th key={h} style={{ padding: '10px 14px', fontWeight: 700 }}>{h}</th>)}</tr></thead>
              <tbody>{inc.data.map((i: any) => { const a = ACTIONS[TAKEN[i.action]]; return (
                <tr key={i.id} style={{ borderTop: `1px solid ${C.line}` }}>
                  <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>{new Date(i.createdAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td style={{ padding: '10px 14px' }}>{i.userName || 'Removed user'}</td>
                  <td style={{ padding: '10px 14px' }}>{i.channelName || '—'}{i.source !== 'message' && <span style={{ color: C.soft }}> ({i.source})</span>}</td>
                  <td style={{ padding: '10px 14px' }}>{i.policyName}</td>
                  <td style={{ padding: '10px 14px' }}>{(i.detectors || []).join(', ')}</td>
                  <td style={{ padding: '10px 14px' }}><Chip text={a.label} fg={a.fg} bg={a.bg} /></td>
                </tr>); })}</tbody>
            </table></div>)}
          <div style={{ padding: '10px 14px', fontSize: 12.5, color: C.soft, borderTop: `1px solid ${C.line}` }}>Incidents record what kind of data was found, never the message or the value itself. Direct messages do not show the other person.</div>
        </div>
      )}

      {tab === 'test' && (
        <div style={{ ...card, padding: 20, maxWidth: 720 }}>
          <div style={{ fontSize: 15, color: C.soft, marginBottom: 10 }}>Type a message to see what your active policies would do. Nothing is sent or recorded. Use made-up numbers, not real ones.</div>
          <textarea style={{ ...input, minHeight: 100, resize: 'vertical' }} value={text} maxLength={5000} onChange={e => { setText(e.target.value); setRes(null); }} placeholder="e.g. my PAN is ABCPE1234F" />
          <div style={{ marginTop: 12 }}><button style={{ ...btn(true), opacity: text.trim() && !testing ? 1 : 0.5 }} disabled={!text.trim() || testing} onClick={runTest}>{testing ? 'Checking…' : 'Check message'}</button></div>
          {res && (
            <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
              <div><Chip text={res.outcome === 'allowed' ? 'Would be sent as is' : res.outcome === 'blocked' ? 'Would be blocked' : res.outcome === 'redacted' ? 'Would be sent with parts masked' : 'Would be sent and logged'} fg={res.outcome === 'blocked' ? C.red : res.outcome === 'allowed' ? C.green : C.orange} bg={res.outcome === 'blocked' ? C.redBg : res.outcome === 'allowed' ? C.greenBg : C.orangeBg} /></div>
              {res.matches.map((x: any, i: number) => <div key={i} style={{ fontSize: 14 }}><b>{x.policy}</b> ({ACTIONS[x.action].label}): found {x.found.join(', ')} ×{x.count}</div>)}
              {res.preview && res.outcome === 'redacted' && <div style={{ background: '#FAF9FF', borderRadius: 10, padding: 12, fontSize: 14 }}>{res.preview}</div>}
              {res.matches.length === 0 && <div style={{ fontSize: 14, color: C.soft }}>No active policy matched this text.</div>}
            </div>)}
        </div>
      )}
      {form && <PolicyForm detectors={detectors} initial={form.id ? form : undefined} onSave={save} onClose={() => setForm(null)} />}
    </div>
  );
}

/* ═══════════════════════ CLASSIFICATION ═══════════════════════ */
function LabelForm({ initial, onSave, onClose }: { initial?: any; onSave: (b: any) => Promise<string | null>; onClose: () => void }) {
  const [v, setV] = useState({ name: initial?.name || '', color: initial?.color || '#6D4AE0', level: initial?.level ?? 1, description: initial?.description || '', block: !!initial?.blocksExternalSharing });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!v.name.trim()) return setErr('Give the label a name.');
    setBusy(true); setErr(''); const e = await onSave({ name: v.name.trim(), color: v.color, level: Number(v.level), description: v.description.trim() || null, blocksExternalSharing: v.block }); setBusy(false); if (e) setErr(e);
  };
  return (
    <Modal title={initial ? 'Edit label' : 'New label'} onClose={onClose} width={480}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div><label style={lab}>Name</label><input style={input} value={v.name} maxLength={60} autoFocus onChange={e => setV({ ...v, name: e.target.value })} /></div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}><label style={lab}>Colour</label><input type="color" value={v.color} onChange={e => setV({ ...v, color: e.target.value })} style={{ ...input, padding: 4, height: 42 }} /></div>
          <div style={{ flex: 1 }}><label style={lab}>Sensitivity level (0 lowest)</label><input type="number" min={0} max={100} style={input} value={v.level} onChange={e => setV({ ...v, level: Number(e.target.value) })} /></div>
        </div>
        <div><label style={lab}>Description</label><input style={input} value={v.description} maxLength={500} onChange={e => setV({ ...v, description: e.target.value })} /></div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}><input type="checkbox" checked={v.block} style={{ marginTop: 3 }} onChange={e => setV({ ...v, block: e.target.checked })} /><span><b>Block external sharing</b><br /><span style={{ fontSize: 13, color: C.soft }}>Channels with this label cannot be shared with guests or partner organizations.</span></span></label>
        {err && <Banner text={err} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button style={btn()} onClick={onClose}>Cancel</button><button style={{ ...btn(true), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</button></div>
      </div>
    </Modal>
  );
}

export function ClassificationScreen() {
  const [labels, setLabels] = useState<any[] | null>(null); const [un, setUn] = useState<any>(null); const [err, setErr] = useState(''); const [denied, setDenied] = useState(false); const [form, setForm] = useState<any>(null);
  const [type, setType] = useState<'channel' | 'board'>('channel'); const [q, setQ] = useState(''); const [onlyUn, setOnlyUn] = useState(false);
  const [items, setItems] = useState<any[] | null>(null); const [sel, setSel] = useState<Set<string>>(new Set()); const [target, setTarget] = useState(''); const [msg, setMsg] = useState('');

  const loadLabels = useCallback(async () => {
    setErr('');
    try { const r = await api.classLabels(); if (isForbidden(r)) { setDenied(true); setLabels([]); return; } if (r?.data) { setLabels(r.data); setUn(r.meta?.unclassified); } else { setLabels([]); setErr(errMsg(r, 'Could not load labels.')); } }
    catch { setLabels([]); setErr('Could not reach the server.'); }
  }, []);
  const loadItems = useCallback(async () => { setItems(null); const r = await api.classItems(type, q, onlyUn); setItems(r?.data || []); setSel(new Set()); }, [type, q, onlyUn]);
  useEffect(() => { loadLabels(); }, [loadLabels]);
  useEffect(() => { const t = setTimeout(() => { if (!denied) loadItems(); }, 250); return () => clearTimeout(t); }, [loadItems, denied]);
  const byId = useMemo(() => Object.fromEntries((labels || []).map(l => [l.id, l])), [labels]);

  const save = async (b: any): Promise<string | null> => {
    const r = form?.id ? await api.updateClassLabel(form.id, b) : await api.createClassLabel(b);
    if (r?.data) { setForm(null); loadLabels(); loadItems(); return null; } return errMsg(r, 'Could not save the label.');
  };
  const remove = async (l: any) => {
    const n = l.channels + l.boards;
    if (!window.confirm(`Delete the label “${l.name}”? ${n ? `${n} item${n === 1 ? '' : 's'} will become unclassified.` : ''}${l.blocksExternalSharing ? ' It currently blocks external sharing, so those channels could then be shared.' : ''}`)) return;
    const r = await api.deleteClassLabel(l.id); if (r?.data) { loadLabels(); loadItems(); } else setErr(errMsg(r, 'Could not delete.'));
  };
  const apply = async () => {
    setMsg(''); const r = await api.classAssign({ resourceType: type, ids: Array.from(sel), labelId: target || null });
    if (r?.data) { setMsg(`Updated ${r.data.updated} ${type}${r.data.updated === 1 ? '' : 's'}.`); loadLabels(); loadItems(); } else setErr(errMsg(r, 'Could not apply the label.'));
  };

  if (denied) return <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px' }}><Header title="Data Classification" subtitle="Label channels and boards by sensitivity." /><NoAccess /></div>;
  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <Header title="Data Classification" subtitle="Label channels and boards by sensitivity. Sensitive labels can stop a channel being shared outside the company.">
        <button style={btn(true)} onClick={() => setForm({})}><Icon name="plus" size={16} color="#fff" />New label</button>
      </Header>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={loadLabels} /></div>}
      {!labels ? <div style={{ ...card, padding: 30, color: C.soft }}>Loading labels…</div> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 14, marginBottom: 20 }}>
          {labels.map(l => (
            <div key={l.id} style={{ ...card, padding: 16, borderTop: `4px solid ${l.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 12, height: 12, borderRadius: 6, background: l.color }} /><b style={{ flex: 1, fontSize: 16 }}>{l.name}</b></div>
              <div style={{ fontSize: 13, color: C.soft, margin: '6px 0 10px', minHeight: 34 }}>{l.description || 'No description.'}</div>
              <div style={{ fontSize: 14 }}><b>{l.channels}</b> channel{l.channels === 1 ? '' : 's'} · <b>{l.boards}</b> board{l.boards === 1 ? '' : 's'}</div>
              {l.blocksExternalSharing && <div style={{ marginTop: 8 }}><Chip text="Blocks external sharing" fg={C.red} bg={C.redBg} /></div>}
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><button style={btn()} onClick={() => setForm(l)}>Edit</button><button style={{ ...btn(), color: C.red }} onClick={() => remove(l)}>Delete</button></div>
            </div>))}
          <div style={{ ...card, padding: 16, borderTop: `4px solid ${C.grey}` }}><b style={{ fontSize: 16 }}>Unclassified</b><div style={{ fontSize: 13, color: C.soft, margin: '6px 0 10px' }}>Not labelled yet.</div><div style={{ fontSize: 14 }}><b>{un?.channels ?? 0}</b> channels · <b>{un?.boards ?? 0}</b> boards</div></div>
        </div>)}

      <div style={{ ...card, padding: 18 }}>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Apply labels</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <Tabs tabs={[['channel', 'Channels'], ['board', 'Boards']]} value={type} onChange={v => setType(v as any)} />
          <input style={{ ...input, width: 220, marginBottom: 16 }} placeholder="Search by name" value={q} onChange={e => setQ(e.target.value)} />
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14, fontWeight: 600, marginBottom: 16 }}><input type="checkbox" checked={onlyUn} onChange={e => setOnlyUn(e.target.checked)} />Unclassified only</label>
        </div>
        {!items ? <div style={{ color: C.soft }}>Loading…</div> : items.length === 0 ? <div style={{ color: C.soft, padding: '10px 0' }}>Nothing to show.</div> : (
          <div style={{ display: 'grid', gap: 6, maxHeight: 360, overflow: 'auto', marginBottom: 14 }}>
            <label style={{ fontSize: 13, color: C.soft, fontWeight: 700 }}><input type="checkbox" checked={sel.size === items.length} onChange={e => setSel(e.target.checked ? new Set(items.map(i => i.id)) : new Set())} /> Select all {items.length}{items.length === 300 ? ' (first 300)' : ''}</label>
            {items.map(i => { const l = i.labelId ? byId[i.labelId] : null; return (
              <label key={i.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, border: `1px solid ${C.line}`, background: sel.has(i.id) ? C.brandSoft : '#fff', cursor: 'pointer' }}>
                <input type="checkbox" checked={sel.has(i.id)} onChange={() => { const n = new Set(sel); n.has(i.id) ? n.delete(i.id) : n.add(i.id); setSel(n); }} />
                <span style={{ flex: 1, fontSize: 14 }}>{type === 'channel' ? '# ' : ''}{i.name}</span>
                {l ? <Chip text={l.name} fg={l.color} bg={l.color + '1A'} /> : <Chip text="Unclassified" fg={C.grey} bg={C.greyBg} />}
              </label>); })}
          </div>)}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <select style={{ ...input, width: 'auto', minWidth: 190 }} value={target} onChange={e => setTarget(e.target.value)}><option value="">Remove label</option>{(labels || []).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <button style={{ ...btn(true), opacity: sel.size ? 1 : 0.5 }} disabled={!sel.size} onClick={apply}>Apply to {sel.size} selected</button>
          {msg && <span style={{ color: C.green, fontWeight: 700, fontSize: 14 }}>{msg}</span>}
        </div>
      </div>
      {form && <LabelForm initial={form.id ? form : undefined} onSave={save} onClose={() => setForm(null)} />}
    </div>
  );
}
