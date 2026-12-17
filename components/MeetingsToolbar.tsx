'use client';
import React, { useState } from 'react';
import { Icon } from './ui-icons';

/** Top bar of the Meetings screens (matches the mockup). */
export default function MeetingsToolbar(props: {
  view: 'list' | 'calendar'; creating: boolean; user: any; unreadNotifs: number;
  onWebinar: () => void; onRegistrants: () => void; onAnalytics: () => void; onList: () => void; onCalendar: () => void; onNew: () => void;
  onNotifs: () => void; onShortcuts: () => void; onSettings: () => void; onLogout: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const pill = (bg: string, fg: string, border = 'transparent'): React.CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', borderRadius: 12, border: `1px solid ${border}`, background: bg, color: fg, fontWeight: 700, fontSize: 14, cursor: 'pointer', boxShadow: '0 2px 8px rgba(76,52,160,0.07)' });
  const activeList = !props.creating && props.view === 'list', activeCal = !props.creating && props.view === 'calendar';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif' }}>
      <button onClick={props.onWebinar} style={pill('#6D4AE0', '#fff')}><Icon name="play" size={17} />Webinar</button>
      <button onClick={props.onRegistrants} style={pill('#DDF3E4', '#1F7A4D')}><Icon name="users" size={17} />Registrants</button>
      <button onClick={props.onAnalytics} style={pill('#E1ECFB', '#2358B8')}><Icon name="chart" size={17} />Analytics</button>
      <button onClick={props.onList} style={pill(activeList ? '#EFEBFF' : '#fff', activeList ? '#4B2FB8' : '#1E1B3A', activeList ? '#C9BEF2' : '#ECE9F9')}><Icon name="list" size={17} />List</button>
      <button onClick={props.onCalendar} style={pill(activeCal ? '#EFEBFF' : '#fff', activeCal ? '#4B2FB8' : '#1E1B3A', activeCal ? '#C9BEF2' : '#ECE9F9')}><Icon name="calendar" size={17} />Calendar</button>
      <span style={{ flex: 1 }} />
      <button onClick={props.onNew} style={{ ...pill('#5B3FD0', '#fff'), padding: '10px 20px', boxShadow: '0 6px 16px rgba(91,63,208,0.35)' }}><Icon name="plus" size={18} stroke={2.4} />New Meeting</button>
      <button onClick={props.onNotifs} title="Notifications" style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', color: '#1E1B3A', padding: 6 }}>
        <Icon name="bell" size={22} />
        {props.unreadNotifs > 0 && <span style={{ position: 'absolute', top: 4, right: 4, width: 9, height: 9, borderRadius: '50%', background: '#EF4444', border: '2px solid #F3F2FD' }} />}
      </button>
      <button onClick={props.onShortcuts} title="Help and keyboard shortcuts" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#1E1B3A', padding: 6 }}><Icon name="help" size={22} /></button>
      <div style={{ position: 'relative' }}>
        <button onClick={() => setMenu(m => !m)} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: '#1E1B3A' }}>
          <span style={{ width: 36, height: 36, borderRadius: '50%', background: '#7CD3A6', color: '#12503A', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{(props.user?.display_name || '?').charAt(0).toUpperCase()}</span>
          <Icon name="chevDown" size={16} />
        </button>
        {menu && (
          <div onClick={() => setMenu(false)} style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 190, background: '#fff', border: '1px solid #ECE9F9', borderRadius: 14, boxShadow: '0 12px 32px rgba(30,20,80,0.2)', padding: 6, zIndex: 60 }}>
            {[{ l: 'Settings', f: props.onSettings }, { l: 'Sign out', f: props.onLogout }].map(i => (
              <button key={i.l} onClick={i.f} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', border: 'none', background: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 14, color: '#1E1B3A' }}>{i.l}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
