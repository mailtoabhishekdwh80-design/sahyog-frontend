'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from './ui-icons';

/**
 * Redesigned Home screen (matches the approved mockup).
 * All colours are explicit, so it renders the same whichever theme the rest of the app is in.
 * Everything shown comes from the real API; empty states are shown when there is no data.
 */
const C = {
  page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890',
  brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF',
};
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)' };

function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export default function HomeDashboard(props: {
  user: any; channels: any[]; boards: any[]; unreadNotifs: number;
  onChannel: (c: any) => void; onBoard: (b: any) => void;
  onSearch: () => void; onNotifs: () => void; onShortcuts: () => void;
  onMeetings: () => void; onNewBoard: () => void; onInvite: () => void; onAnalytics: () => void;
  onSettings: () => void; onLogout: () => void; onTeamDirectory: () => void;
}) {
  const { user, channels, boards } = props;
  const [stats, setStats] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [anchor, setAnchor] = useState(new Date());
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    api.myTasks().then((r: any) => setTasks(Array.isArray(r?.data) ? r.data : [])).catch(() => {});
    api.dashboardStats().then((r: any) => setStats(r?.data)).catch(() => {});
    api.meetings().then((r: any) => setMeetings(Array.isArray(r?.data) ? r.data : [])).catch(() => {});
  }, []);

  const today = new Date();
  const week = useMemo(() => {
    const start = new Date(anchor); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [anchor]);
  const meetingDays = useMemo(() => meetings.filter(m => m.status !== 'cancelled').map(m => new Date(m.starts_at)), [meetings]);
  const upcoming = useMemo(() => meetings
    .filter(m => (m.status === 'scheduled' || m.status === 'live') && new Date(m.starts_at).getTime() + (m.duration_mins || 60) * 60000 > Date.now())
    .sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at)).slice(0, 3), [meetings]);

  const dueToday = stats?.tasks?.due_today ?? tasks.filter(t => t.due_date && sameDay(new Date(t.due_date), today)).length;
  const overdue = stats?.tasks?.overdue || 0;
  const firstName = (user?.display_name || '').split(' ')[0] || 'there';
  const fmtTime = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();

  const statCards = [
    { icon: 'checkSquare', label: 'My Tasks', value: stats?.tasks?.total ?? tasks.length, sub: overdue > 0 ? `${overdue} overdue` : 'All on track', bg: '#E9E4FB', fg: '#6D4AE0' },
    { icon: 'calendar', label: 'Due Today', value: dueToday, sub: dueToday ? `${dueToday} due today` : 'No tasks due today', bg: '#FDEBDD', fg: '#E0761A' },
    { icon: 'mail', label: 'Messages Sent', value: stats?.messages?.sent ?? 0, sub: 'This week', bg: '#DDEBFB', fg: '#2F7DE1' },
    { icon: 'video', label: 'Meetings', value: stats?.meetings?.attended ?? 0, sub: 'Attended (30d)', bg: '#DDF3E4', fg: '#2E9E5B' },
  ];
  const quick = [
    { icon: 'hash', label: channels[0] ? channels[0].name.replace(/^./, (c: string) => c.toUpperCase()) : 'Channels', sub: 'Channel', tint: '#EFEBFF', fg: '#6D4AE0', fn: () => channels[0] && props.onChannel(channels[0]) },
    { icon: 'users', label: 'Team', sub: 'Directory', tint: '#E4F0FD', fg: '#2F7DE1', fn: props.onTeamDirectory },
    { icon: 'calendar', label: 'Schedule', sub: 'Meeting', tint: '#EFEBFF', fg: '#6D4AE0', fn: props.onMeetings },
    { icon: 'fileText', label: 'Create', sub: 'Board', tint: '#E1F5EA', fg: '#2E9E5B', fn: props.onNewBoard },
    { icon: 'chart', label: 'Reports &', sub: 'Analytics', tint: '#FBE7F1', fg: '#C23B84', fn: props.onAnalytics },
  ];
  const shortcuts = [
    { icon: 'video', label: 'New Meeting', tint: '#E4F0FD', fg: '#2F7DE1', fn: props.onMeetings },
    { icon: 'board', label: 'New Board', tint: '#E4ECFB', fg: '#3B63D6', fn: props.onNewBoard },
    { icon: 'cloudUp', label: 'Upload File', tint: '#DDF3F6', fg: '#1F9BB0', fn: () => { if (channels[0]) props.onChannel(channels[0]); else alert('Open a channel to upload a file.'); } },
    { icon: 'userPlus', label: 'Invite Members', tint: '#EFEBFF', fg: '#6D4AE0', fn: props.onInvite },
  ];
  const india = [
    { tag: 'GST', title: 'GST Invoice', desc: 'Generate compliant invoices instantly.', icon: 'fileText' },
    { tag: 'UPI', title: 'UPI Payment', desc: 'Create UPI QR codes and accept payments.', icon: 'bolt' },
    { tag: 'AI', title: 'Hindi Mode', desc: 'Use the platform in 9 Indian languages.', icon: 'type' },
  ];

  return (
    <div style={{ minHeight: '100%', background: `radial-gradient(900px 260px at 62% -40px, #E4DEFB 0%, rgba(243,242,253,0) 70%), ${C.page}`, color: C.ink, fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif', padding: '22px 28px 32px' }}>
      {/* ── Top bar ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: -0.5, color: C.ink }} suppressHydrationWarning>{greeting()}, {firstName} <span role="img" aria-label="wave">👋</span></h1>
          <p style={{ margin: '4px 0 0', fontSize: 14.5, color: C.soft }}>Here&apos;s what&apos;s happening in your workspace today.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button onClick={props.onSearch} style={{ ...card, borderRadius: 14, display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', minWidth: 300, cursor: 'pointer', color: C.soft, fontSize: 14, textAlign: 'left' }}>
            <Icon name="search" size={17} color={C.ink} /><span style={{ flex: 1 }}>Search anything...</span>
            <span style={{ fontSize: 12, background: '#F3F2FD', border: `1px solid ${C.line}`, borderRadius: 7, padding: '2px 8px', color: C.soft }}>Ctrl + K</span>
          </button>
          <button onClick={props.onNotifs} title="Notifications" style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', color: C.ink, padding: 6 }}>
            <Icon name="bell" size={22} />
            {props.unreadNotifs > 0 && <span style={{ position: 'absolute', top: 4, right: 4, width: 9, height: 9, borderRadius: '50%', background: '#EF4444', border: '2px solid #F3F2FD' }} />}
          </button>
          <button onClick={props.onShortcuts} title="Help and keyboard shortcuts" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.ink, padding: 6 }}><Icon name="help" size={22} /></button>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setMenu(m => !m)} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: C.ink }}>
              <span style={{ width: 36, height: 36, borderRadius: '50%', background: '#7CD3A6', color: '#12503A', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{(user?.display_name || '?').charAt(0).toUpperCase()}</span>
              <Icon name="chevDown" size={16} />
            </button>
            {menu && (
              <div onClick={() => setMenu(false)} style={{ ...card, position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 190, padding: 6, zIndex: 50 }}>
                {[{ l: 'Settings', f: props.onSettings }, { l: 'Sign out', f: props.onLogout }].map(i => (
                  <button key={i.l} onClick={i.f} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', border: 'none', background: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 14, color: C.ink }}>{i.l}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 16px', fontSize: 15, fontWeight: 600 }} suppressHydrationWarning>
        <Icon name="calendar" size={18} color={C.brand} />{today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 20, alignItems: 'start' }} className="hd-grid">
        {/* ── Left column ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
          {/* stat cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(168px,1fr))', gap: 14 }}>
            {statCards.map(s => (
              <div key={s.label} style={{ background: s.bg, borderRadius: 18, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14, border: '1px solid rgba(255,255,255,0.7)', boxShadow: '0 4px 14px rgba(76,52,160,0.06)' }}>
                <span style={{ width: 46, height: 46, borderRadius: 13, background: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={s.icon} size={24} color={s.fg} /></span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{s.value}</div>
                  <div style={{ fontSize: 14.5, fontWeight: 700, marginTop: 4 }}>{s.label}</div>
                  <div style={{ fontSize: 12.5, color: C.soft }}>{s.sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* tasks + quick jump */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 18 }}>
            <section style={{ ...card, padding: 20, minHeight: 236 }}>
              <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <Icon name="checkSquare" size={20} color={C.brand} /><h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, flex: 1 }}>My Tasks</h3>
                <button onClick={() => boards[0] ? props.onBoard(boards[0]) : props.onNewBoard()} style={{ background: 'none', border: 'none', color: C.brand, fontWeight: 700, fontSize: 13.5, cursor: 'pointer' }}>View All →</button>
              </header>
              {tasks.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '4px 0 0' }}>
                  <svg width="92" height="70" viewBox="0 0 92 70" fill="none" aria-hidden="true">
                    <rect x="16" y="14" width="52" height="44" rx="9" fill="#E6E0FA" /><rect x="26" y="22" width="34" height="6" rx="3" fill="#B9A9F2" /><rect x="26" y="34" width="26" height="6" rx="3" fill="#D3C8F6" />
                    <circle cx="30" cy="25" r="0" /><path d="M20 30l5 5 9-11" stroke="#6D4AE0" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" transform="translate(30 6)" />
                    <path d="M72 10v8M68 14h8M78 26l5-3M80 34l5 2" stroke="#F2B63E" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                  <div style={{ fontWeight: 800, fontSize: 15.5, marginTop: 4 }}>No tasks assigned to you</div>
                  <div style={{ color: C.soft, fontSize: 13.5, margin: '2px 0 12px' }}>You&apos;re all caught up! 🎉</div>
                  <button onClick={() => boards[0] ? props.onBoard(boards[0]) : props.onNewBoard()} style={{ border: `1.5px solid ${C.brand}`, background: '#fff', color: C.brand, fontWeight: 700, fontSize: 14, borderRadius: 10, padding: '8px 20px', cursor: 'pointer' }}>+ Create Task</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {tasks.slice(0, 5).map((t: any) => {
                    const late = t.due_date && new Date(t.due_date).getTime() < Date.now() && !sameDay(new Date(t.due_date), today);
                    const dot = t.priority === 'critical' ? '#EF4444' : t.priority === 'high' ? '#F97316' : t.priority === 'medium' ? '#3B82F6' : '#9CA3AF';
                    return (
                      <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#F7F6FE', borderRadius: 11, padding: '9px 12px' }}>
                        <span style={{ width: 9, height: 9, borderRadius: '50%', background: dot, flexShrink: 0 }} />
                        <span style={{ flex: 1, fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</span>
                        {t.due_date && <span suppressHydrationWarning style={{ fontSize: 12.5, color: late ? '#DC2626' : C.soft, fontWeight: late ? 700 : 500 }}>{new Date(t.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section style={{ ...card, padding: 20, minHeight: 236 }}>
              <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <Icon name="bolt" size={20} color={C.brand} /><h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, flex: 1 }}>Quick Jump</h3>
              </header>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(74px,1fr))', gap: 6 }}>
                {quick.map(q => (
                  <button key={q.icon + q.label} onClick={q.fn} style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center', padding: '6px 2px', color: C.ink }}>
                    <span style={{ width: 50, height: 50, borderRadius: 15, background: q.tint, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px' }}><Icon name={q.icon} size={25} color={q.fg} /></span>
                    <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.15, whiteSpace: 'nowrap' }}>{q.label}</div>
                    <div style={{ fontSize: 12.5, color: C.soft, whiteSpace: 'nowrap' }}>{q.sub}</div>
                  </button>
                ))}
              </div>
              {boards.length > 0 && (
                <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {boards.slice(0, 3).map((b: any) => (
                    <button key={b.id} onClick={() => props.onBoard(b)} style={{ background: C.brandSoft, color: C.brandDark, border: 'none', borderRadius: 9, padding: '6px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.name}</button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* India features */}
          <section style={{ borderRadius: 20, padding: '18px 20px 20px', background: 'linear-gradient(180deg,#EDE9FD 0%,#F4F2FE 100%)', border: `1px solid ${C.line}`, position: 'relative', overflow: 'hidden' }}>
            <svg width="320" height="90" viewBox="0 0 320 90" style={{ position: 'absolute', right: 0, top: 0, opacity: 0.35 }} aria-hidden="true">
              <path d="M0 90V62h24v-8l8-14 8 14v8h20V48h14V30l10-10 10 10v18h14v14h30V50l12-22 12 22v12h30v28z" fill="#C9BEF2" />
              <path d="M200 90V40l14-22 14 22v50zM236 90V44h12v46z" fill="#BDB0EE" />
            </svg>
            <div style={{ position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <span style={{ width: 34, height: 24, borderRadius: 5, overflow: 'hidden', display: 'inline-flex', flexDirection: 'column', boxShadow: '0 1px 4px rgba(0,0,0,.2)' }} aria-hidden="true">
                  <i style={{ flex: 1, background: '#FF9933' }} /><i style={{ flex: 1, background: '#fff' }} /><i style={{ flex: 1, background: '#138808' }} />
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>India Features</h3>
                  <div style={{ fontSize: 13, color: C.soft }}>Built for India, with compliance and local needs in mind.</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 12 }}>
                {india.map(i => (
                  <a key={i.title} href="/india" style={{ ...card, borderRadius: 14, padding: 14, display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: C.ink }}>
                    <span style={{ width: 46, height: 46, borderRadius: 12, background: C.brandSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={i.icon} size={24} color={C.brand} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: C.brand, background: C.brandSoft, borderRadius: 6, padding: '1px 7px' }}>{i.tag}</span>
                      <div style={{ fontWeight: 800, fontSize: 15, marginTop: 3 }}>{i.title}</div>
                      <div style={{ fontSize: 12.5, color: C.soft, lineHeight: 1.3 }}>{i.desc}</div>
                    </div>
                    <span style={{ width: 30, height: 30, borderRadius: '50%', background: C.brandSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="arrowRight" size={16} color={C.brand} /></span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* ── Right column ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
          <section style={{ ...card, padding: 18 }}>
            <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <Icon name="calendar" size={19} color={C.brand} /><h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>My Calendar</h3>
            </header>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22, marginBottom: 10 }}>
              <button aria-label="Previous week" onClick={() => setAnchor(a => { const d = new Date(a); d.setDate(d.getDate() - 7); return d; })} style={{ width: 28, height: 28, borderRadius: 8, border: `1px solid ${C.line}`, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="chevLeft" size={15} /></button>
              <span style={{ fontWeight: 700, fontSize: 14.5 }} suppressHydrationWarning>{week[3].toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
              <button aria-label="Next week" onClick={() => setAnchor(a => { const d = new Date(a); d.setDate(d.getDate() + 7); return d; })} style={{ width: 28, height: 28, borderRadius: 8, border: `1px solid ${C.line}`, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="chevRight" size={15} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', textAlign: 'center', fontSize: 12, color: C.soft, marginBottom: 6 }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <span key={d}>{d}</span>)}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', textAlign: 'center' }} suppressHydrationWarning>
              {week.map(d => {
                const isToday = sameDay(d, today); const has = meetingDays.some(m => sameDay(m, d));
                return (
                  <div key={d.toISOString()} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    <span style={{ width: 34, height: 34, borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: isToday ? 800 : 600, fontSize: 14.5, background: isToday ? C.brand : 'transparent', color: isToday ? '#fff' : C.ink }}>{d.getDate()}</span>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: has ? C.brand : 'transparent' }} />
                  </div>
                );
              })}
            </div>
          </section>

          <section style={{ ...card, padding: 18 }}>
            <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <Icon name="calendar" size={19} color={C.brand} /><h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, flex: 1 }}>Upcoming Meetings</h3>
              <button onClick={props.onMeetings} style={{ background: 'none', border: 'none', color: C.brand, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>View All →</button>
            </header>
            {upcoming.length === 0 && <div style={{ color: C.soft, fontSize: 13.5, textAlign: 'center', padding: '10px 0 6px' }}>No upcoming meetings</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }} suppressHydrationWarning>
              {upcoming.map((m: any, i: number) => {
                const s = new Date(m.starts_at); const e = new Date(s.getTime() + (m.duration_mins || 60) * 60000);
                const tones = [['#DDF3E4', '#2E9E5B'], ['#DDEBFB', '#2F7DE1'], ['#FDEBDD', '#E0761A']][i % 3];
                const showDay = !sameDay(s, today);
                return (
                  <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 11, background: '#F6F5FB', borderRadius: 13, padding: '10px 12px' }}>
                    <span style={{ width: 34, height: 34, borderRadius: 10, background: tones[0], display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="video" size={18} color={tones[1]} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</div>
                      <div style={{ fontSize: 12.5, color: C.soft }}>{showDay ? s.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' : ''}{fmtTime(s)} – {fmtTime(e)}</div>
                    </div>
                    {i === 0 && <button onClick={props.onMeetings} style={{ background: C.brand, color: '#fff', border: 'none', borderRadius: 9, padding: '7px 15px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>{m.status === 'live' ? 'Join' : 'Open'}</button>}
                  </div>
                );
              })}
            </div>
          </section>

          <section style={{ ...card, padding: 18 }}>
            <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <Icon name="bolt" size={19} color={C.brand} /><h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>Shortcuts</h3>
            </header>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6 }}>
              {shortcuts.map(s => (
                <button key={s.label} onClick={s.fn} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.ink, padding: '4px 0' }}>
                  <span style={{ width: 48, height: 48, borderRadius: 14, background: s.tint, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px' }}><Icon name={s.icon} size={24} color={s.fg} /></span>
                  <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.15 }}>{s.label}</div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
      <style>{`@media (max-width: 1100px){ .hd-grid{ grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </div>
  );
}
