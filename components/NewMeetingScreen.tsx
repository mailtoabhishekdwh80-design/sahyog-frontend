'use client';
import React, { useMemo, useRef, useState } from 'react';
import { Icon } from './ui-icons';

/**
 * "New Meeting" page (matches the approved mockup).
 * Self-contained colours. Everything submitted goes to the existing meetings API.
 * Controls that have no backend yet are shown switched off and marked "Soon".
 */
const C = { page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890', brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF' };
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)' };
const field: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid #E0DCF3`, borderRadius: 10, background: '#fff', padding: '11px 12px', fontSize: 14, color: C.ink, outline: 'none', fontFamily: 'inherit' };
const label: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700, color: C.ink, marginBottom: 7 };

export type NewMeetingPayload = {
  kind: 'meeting' | 'recurring' | 'live'; title: string; description: string; startNow: boolean; date: string; time: string; duration: number;
  invitedIds: string[]; waitingRoom: boolean; record: boolean; frequency?: string; until?: string;
};

const pad = (n: number) => String(n).padStart(2, '0');
const fmt12 = (h: number, m: number) => `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
const TIMES = Array.from({ length: 96 }, (_, i) => { const h = Math.floor(i / 4), m = (i % 4) * 15; return { v: `${pad(h)}:${pad(m)}`, l: fmt12(h, m) }; });
const DURATIONS = [[15, '15 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours']] as const;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function Toggle({ on, onChange, disabled }: { on: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange && onChange(!on)}
      style={{ width: 46, height: 26, borderRadius: 13, border: 'none', padding: 3, cursor: disabled ? 'not-allowed' : 'pointer', background: on ? C.brand : '#D9D5EC', opacity: disabled ? 0.55 : 1, display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', transition: 'all .15s', flexShrink: 0 }}>
      <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.25)' }} />
    </button>
  );
}

export default function NewMeetingScreen(props: {
  members: any[]; currentUser: any; meetings: any[]; saving: boolean;
  onSubmit: (p: NewMeetingPayload) => Promise<void>; onCancel: () => void; onCreateWebinar: () => void; onJoin: (m: any) => void; onViewAll: () => void;
}) {
  const { members, currentUser } = props;
  const nextHour = useMemo(() => { const d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0); return d; }, []);
  const [kind, setKind] = useState<'meeting' | 'recurring' | 'live'>('meeting');
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState('');
  const [date, setDate] = useState(todayStr()); const [time, setTime] = useState(`${pad(nextHour.getHours())}:00`);
  const [duration, setDuration] = useState(60);
  const [invited, setInvited] = useState<string[]>([]); const [q, setQ] = useState(''); const [focus, setFocus] = useState(false);
  const [waiting, setWaiting] = useState(true); const [record, setRecord] = useState(false);
  const [freq, setFreq] = useState('weekly'); const [until, setUntil] = useState('');
  const [err, setErr] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const me = currentUser?.id;
  const byId = (id: string) => members.find((m: any) => m.id === id);
  const results = members.filter((m: any) => m.id !== me && !invited.includes(m.id) && (!q || (m.display_name || '').toLowerCase().includes(q.toLowerCase()) || (m.email || '').toLowerCase().includes(q.toLowerCase()))).slice(0, 8);
  const endLabel = useMemo(() => { const [h, m] = time.split(':').map(Number); const t = h * 60 + m + duration; return fmt12(Math.floor(t / 60) % 24, t % 60); }, [time, duration]);

  async function go(startNow: boolean) {
    setErr('');
    if (title.trim().length < 2) { setErr('Please enter a meeting title (at least 2 characters).'); return; }
    if (!startNow) {
      const when = new Date(`${date}T${time}`);
      if (isNaN(+when)) { setErr('Please choose a valid date and start time.'); return; }
      if (+when < Date.now() - 60000) { setErr('The start time is in the past. Choose a later time, or use Start Now.'); return; }
    }
    if (kind === 'recurring' && until && until < date) { setErr('The repeat-until date must be after the start date.'); return; }
    await props.onSubmit({ kind, title: title.trim(), description: desc.trim(), startNow, date, time, duration, invitedIds: invited, waitingRoom: waiting, record, frequency: kind === 'recurring' ? freq : undefined, until: kind === 'recurring' && until ? until : undefined });
  }

  const upcoming = props.meetings
    .filter(m => (m.status === 'scheduled' || m.status === 'live') && +new Date(m.starts_at) + (m.duration_mins || 60) * 60000 > Date.now())
    .sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at)).slice(0, 3);

  const types = [
    { id: 'meeting', icon: 'video', label: 'Meeting' }, { id: 'webinar', icon: 'radio', label: 'Webinar' },
    { id: 'recurring', icon: 'repeat', label: 'Recurring' }, { id: 'live', icon: 'radio', label: 'Live Event' },
  ] as const;
  const opts = [
    { icon: 'shield', label: 'Enable waiting room', note: 'Only invited people can join', on: waiting, set: setWaiting },
    { icon: 'users', label: 'Allow participants to join before host', on: false, soon: true },
    { icon: 'record', label: 'Record meeting', on: record, set: setRecord },
    { icon: 'cc', label: 'Enable live captions (Hindi + English)', on: false, soon: true },
    { icon: 'monitor', label: 'Allow screen sharing', on: false, soon: true },
  ];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 20, alignItems: 'start', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif', color: C.ink }} className="nm-grid">
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* header card */}
        <section style={{ ...card, padding: '16px 22px', position: 'relative', overflow: 'hidden', background: 'linear-gradient(120deg,#fff 0%,#F4F1FF 100%)' }}>
          <div style={{ fontSize: 13.5, color: C.soft, marginBottom: 10 }}>
            <button onClick={props.onCancel} style={{ background: 'none', border: 'none', color: C.soft, cursor: 'pointer', padding: 0, fontSize: 13.5 }}>Meetings</button>
            <span style={{ margin: '0 7px' }}>›</span><b style={{ color: C.ink }}>New meeting</b>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ width: 56, height: 56, borderRadius: 16, background: C.brandSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="calendar" size={30} color={C.brand} /></span>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: -0.5 }}>New Meeting</h1>
              <div style={{ fontSize: 14.5, color: C.soft }}>Create a meeting, webinar or team session and invite participants.</div>
            </div>
          </div>
          <svg width="230" height="120" viewBox="0 0 230 120" style={{ position: 'absolute', right: 14, bottom: 0 }} aria-hidden="true">
            <path d="M16 118c10-30 4-48 20-62 4 20 20 24 20 62z" fill="#D9CFF6" /><path d="M22 118c2-18 12-30 26-40" stroke="#A998EA" strokeWidth="2" fill="none" />
            <rect x="60" y="14" width="150" height="96" rx="10" fill="#E4DEFA" /><rect x="68" y="22" width="134" height="80" rx="6" fill="#F7F5FF" />
            <rect x="76" y="30" width="56" height="30" rx="6" fill="#DAD1F8" /><circle cx="104" cy="41" r="6" fill="#9A87E8" /><path d="M92 58c2-8 20-8 24 0z" fill="#9A87E8" />
            <rect x="138" y="30" width="56" height="30" rx="6" fill="#DAD1F8" /><circle cx="166" cy="41" r="6" fill="#9A87E8" /><path d="M154 58c2-8 20-8 24 0z" fill="#9A87E8" />
            <rect x="76" y="66" width="56" height="30" rx="6" fill="#DAD1F8" /><circle cx="104" cy="77" r="6" fill="#9A87E8" /><path d="M92 94c2-8 20-8 24 0z" fill="#9A87E8" />
            <rect x="138" y="66" width="56" height="30" rx="6" fill="#4B2FB8" /><rect x="156" y="75" width="20" height="12" rx="3" fill="#fff" /><path d="M176 79l8-4v12l-8-4z" fill="#fff" />
            <rect x="52" y="110" width="166" height="6" rx="3" fill="#C9BEF2" />
          </svg>
        </section>

        {/* tabs + form */}
        <section style={{ ...card, padding: 18 }}>
          <div role="tablist" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6, background: '#F5F3FD', border: `1px solid ${C.line}`, borderRadius: 14, padding: 5, marginBottom: 20 }}>
            {types.map(t => {
              const active = t.id === kind;
              return (
                <button key={t.id} role="tab" aria-selected={active} onClick={() => { if (t.id === 'webinar') props.onCreateWebinar(); else setKind(t.id as any); }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, padding: '11px 8px', borderRadius: 10, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 14.5, background: active ? C.brand : 'transparent', color: active ? '#fff' : C.ink, boxShadow: active ? '0 6px 14px rgba(109,74,224,0.35)' : 'none' }}>
                  <Icon name={t.icon} size={18} />{t.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 18 }}>
            <div>
              <label style={label}><Icon name="type" size={17} color={C.soft} />Meeting Title <span style={{ color: '#E11D48' }}>*</span></label>
              <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="Enter meeting title (e.g., Project Sync)" style={field} maxLength={255} />
            </div>
            <div>
              <label style={label}><Icon name="fileText" size={17} color={C.soft} />Description (Optional)</label>
              <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="Add agenda, goals or discussion points…" rows={3} style={{ ...field, resize: 'vertical' }} maxLength={2000} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginTop: 18 }}>
            <div><label style={label}><Icon name="calendar" size={17} color={C.soft} />Date <span style={{ color: '#E11D48' }}>*</span></label>
              <input type="date" value={date} min={todayStr()} onChange={e => setDate(e.target.value)} style={field} /></div>
            <div><label style={label}><Icon name="clock" size={17} color={C.soft} />Start Time <span style={{ color: '#E11D48' }}>*</span></label>
              <select value={time} onChange={e => setTime(e.target.value)} style={field}>{TIMES.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}</select></div>
            <div><label style={label}><Icon name="hourglass" size={17} color={C.soft} />Duration <span style={{ color: '#E11D48' }}>*</span></label>
              <select value={duration} onChange={e => setDuration(Number(e.target.value))} style={field}>{DURATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div><label style={label}><Icon name="clock" size={17} color={C.soft} />End Time</label>
              <input readOnly value={endLabel} style={{ ...field, background: '#F3F2F8', color: C.soft }} /></div>
          </div>

          {kind === 'recurring' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, marginTop: 18, padding: 14, background: '#F7F5FF', border: `1px dashed #CFC5F4`, borderRadius: 12 }}>
              <div><label style={label}><Icon name="repeat" size={17} color={C.soft} />Repeat</label>
                <select value={freq} onChange={e => setFreq(e.target.value)} style={field}><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option></select></div>
              <div><label style={label}><Icon name="calendar" size={17} color={C.soft} />Repeat until (optional)</label>
                <input type="date" value={until} min={date} onChange={e => setUntil(e.target.value)} style={field} />
                <div style={{ fontSize: 12, color: C.soft, marginTop: 4 }}>Blank = 30 days</div></div>
            </div>
          )}

          <div style={{ marginTop: 18 }}>
            <label style={label}><Icon name="users" size={17} color={C.soft} />Invite Members</label>
            <div style={{ position: 'relative' }}>
              <input ref={searchRef} value={q} onChange={e => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} placeholder="Search by name, email or team…" style={field} />
              {focus && results.length > 0 && (
                <div style={{ position: 'absolute', left: 0, right: 0, top: 'calc(100% + 4px)', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 12, boxShadow: '0 12px 28px rgba(30,20,80,0.18)', zIndex: 30, maxHeight: 240, overflowY: 'auto' }}>
                  {results.map((m: any) => (
                    <button key={m.id} onMouseDown={e => e.preventDefault()} onClick={() => { setInvited(v => [...v, m.id]); setQ(''); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', padding: '9px 12px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 14, color: C.ink }}>
                      <span style={{ width: 26, height: 26, borderRadius: '50%', background: '#E4DEFA', color: C.brandDark, fontWeight: 800, fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{(m.display_name || '?').charAt(0).toUpperCase()}</span>
                      <span style={{ flex: 1 }}>{m.display_name}<span style={{ color: C.soft, fontSize: 12.5 }}> {m.email ? `· ${m.email}` : ''}</span></span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              <span style={chip('#DDF3E4', '#12503A')}><b style={avatar('#7CD3A6', '#12503A')}>{(currentUser?.display_name || '?').charAt(0).toUpperCase()}</b>{currentUser?.display_name || 'You'} <i style={{ fontStyle: 'normal', fontSize: 11, opacity: 0.7 }}>(host)</i></span>
              {invited.map(id => { const m = byId(id); return (
                <span key={id} style={chip('#F1EEFF', C.brandDark)}><b style={avatar('#D9CFF6', C.brandDark)}>{(m?.display_name || '?').charAt(0).toUpperCase()}</b>{m?.display_name || 'Member'}
                  <button aria-label="Remove" onClick={() => setInvited(v => v.filter(x => x !== id))} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 0, color: C.soft }}><Icon name="x" size={14} /></button></span>); })}
              <button onClick={() => { searchRef.current?.focus(); setFocus(true); }} style={{ ...chip('#fff', C.brand), border: `1.5px dashed ${C.brand}`, cursor: 'pointer' }}><Icon name="plus" size={14} />Add more</button>
            </div>
          </div>

          <div style={{ marginTop: 18, border: `1px solid ${C.line}`, borderRadius: 14, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 14, background: '#FBFAFF' }}>
            <Icon name="calendar" size={24} color={C.brand} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 14.5 }}>Add to Calendar</div>
              <div style={{ fontSize: 13, color: C.soft }}>The meeting appears in invited members&apos; Deemona calendar and meeting list automatically.</div>
            </div>
            <Toggle on disabled />
          </div>

          {err && <div role="alert" style={{ marginTop: 14, background: '#FEECEC', color: '#B42318', border: '1px solid #F8C4C0', borderRadius: 10, padding: '10px 14px', fontSize: 14 }}>{err}</div>}

          <div style={{ display: 'flex', gap: 12, marginTop: 18, flexWrap: 'wrap' }}>
            <button disabled={props.saving} onClick={() => go(true)} style={{ flex: '1 1 200px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '13px 18px', borderRadius: 12, border: 'none', cursor: props.saving ? 'wait' : 'pointer', background: '#5B3FD0', color: '#fff', fontWeight: 800, fontSize: 15, boxShadow: '0 6px 16px rgba(91,63,208,0.35)', opacity: props.saving ? 0.7 : 1 }}><Icon name="video" size={19} />{props.saving ? 'Creating…' : 'Start Now'}</button>
            <button disabled={props.saving} onClick={() => go(false)} style={{ flex: '1 1 200px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '13px 18px', borderRadius: 12, border: `1.5px solid ${C.brand}`, cursor: props.saving ? 'wait' : 'pointer', background: '#fff', color: C.brandDark, fontWeight: 800, fontSize: 15 }}><Icon name="calendar" size={19} />Schedule</button>
            <button disabled={props.saving} onClick={props.onCancel} style={{ padding: '13px 26px', borderRadius: 12, border: `1px solid ${C.line}`, cursor: 'pointer', background: '#fff', color: C.ink, fontWeight: 700, fontSize: 15 }}>Cancel</button>
          </div>
        </section>
      </div>

      {/* right column */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
        <section style={{ ...card, padding: 18 }}>
          <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}><Icon name="gear" size={20} color={C.brand} /><h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Meeting Options</h3></header>
          {opts.map(o => (
            <div key={o.label} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderTop: `1px solid #F3F1FA` }}>
              <Icon name={o.icon} size={20} color={o.icon === 'record' ? '#E11D48' : C.soft} />
              <div style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, lineHeight: 1.25 }}>
                {o.label}
                {o.note && <div style={{ fontSize: 12, color: C.soft, fontWeight: 500 }}>{o.note}</div>}
                {o.soon && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 800, color: C.brandDark, background: C.brandSoft, borderRadius: 6, padding: '1px 6px', verticalAlign: 'middle' }}>SOON</span>}
              </div>
              <Toggle on={o.on} disabled={!!o.soon} onChange={o.set} />
            </div>
          ))}
        </section>

        <section style={{ ...card, padding: 18 }}>
          <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <Icon name="calendar" size={20} color={C.brand} /><h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, flex: 1 }}>Upcoming Meetings</h3>
            <button onClick={props.onViewAll} style={{ background: 'none', border: 'none', color: C.brand, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>View All →</button>
          </header>
          {upcoming.length === 0 && <div style={{ color: C.soft, fontSize: 13.5, textAlign: 'center', padding: '10px 0' }}>No upcoming meetings</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} suppressHydrationWarning>
            {upcoming.map((m: any) => {
              const s = new Date(m.starts_at), e = new Date(+s + (m.duration_mins || 60) * 60000);
              return (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ width: 46, borderRadius: 11, background: sameDay(s, new Date()) ? '#E7E2FB' : '#E4F3EA', textAlign: 'center', padding: '5px 0', flexShrink: 0 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: C.soft }}>{s.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</div>
                    <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1 }}>{s.getDate()}</div>
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</div>
                    <div style={{ fontSize: 12.5, color: C.soft }}>{fmt12(s.getHours(), s.getMinutes())} – {fmt12(e.getHours(), e.getMinutes())}</div>
                  </div>
                  <button onClick={() => props.onJoin(m)} style={{ background: C.brand, color: '#fff', border: 'none', borderRadius: 9, padding: '7px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Join</button>
                </div>
              );
            })}
          </div>
        </section>

        <section style={{ borderRadius: 18, padding: 18, background: 'linear-gradient(180deg,#EDE9FD 0%,#F4F2FE 100%)', border: `1px solid ${C.line}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}><Icon name="bulb" size={22} color="#E0A21A" /><b style={{ fontSize: 16.5, color: C.brandDark }}>Pro Tip</b></div>
          <div style={{ fontSize: 13.5, color: '#3C3768', lineHeight: 1.45 }}>Use Webinars for larger audiences, Recurring meetings for regular syncs and Live Events for broadcasts.</div>
        </section>
      </div>
      <style>{`@media (max-width: 1100px){ .nm-grid{ grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </div>
  );
}
const chip = (bg: string, fg: string): React.CSSProperties => ({ display: 'inline-flex', alignItems: 'center', gap: 8, background: bg, color: fg, borderRadius: 999, padding: '5px 12px 5px 6px', fontSize: 13.5, fontWeight: 600 });
const avatar = (bg: string, fg: string): React.CSSProperties => ({ width: 24, height: 24, borderRadius: '50%', background: bg, color: fg, fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' });
