'use client';
import React, { useEffect, useState } from 'react';
import { Icon, BrandMark } from './ui-icons';

/**
 * Redesigned sidebar (matches the approved mockup). All behaviour is passed in from WorkspaceShell,
 * so nothing that the old sidebar could do is lost: DMs, channels, boards, canvas, workflows, etc.
 */
type H = Record<string, (...a: any[]) => void>;

const WHITE = 'rgba(255,255,255,0.90)';
const MUTED = 'rgba(255,255,255,0.62)';

function Item(p: { icon: string; label: string; active?: boolean; badge?: number; chevron?: 'right' | 'down'; onClick: () => void; title?: string }) {
  return (
    <button onClick={p.onClick} title={p.title}
      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '9px 12px', border: 'none', cursor: 'pointer', textAlign: 'left', borderRadius: 11, fontSize: 14.5, fontWeight: p.active ? 700 : 500,
        background: p.active ? '#7B5CFA' : 'transparent', color: p.active ? '#fff' : WHITE, boxShadow: p.active ? '0 6px 16px rgba(123,92,250,0.45)' : 'none' }}
      onMouseEnter={e => { if (!p.active) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.09)'; }}
      onMouseLeave={e => { if (!p.active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
      <Icon name={p.icon} size={19} />
      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.label}</span>
      {!!p.badge && p.badge > 0 && <span style={{ background: '#F0476B', color: '#fff', fontSize: 11, fontWeight: 800, minWidth: 20, height: 20, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 6px' }}>{p.badge > 99 ? '99+' : p.badge}</span>}
      {p.chevron && <Icon name={p.chevron === 'down' ? 'chevDown' : 'chevRight'} size={14} color={MUTED} />}
    </button>
  );
}
const Divider = () => <div style={{ height: 1, background: 'rgba(255,255,255,0.12)', margin: '10px 6px' }} />;
function SubRow(p: { children: React.ReactNode; active?: boolean; onClick: () => void; right?: React.ReactNode }) {
  return (
    <button onClick={p.onClick} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px 6px 42px', border: 'none', cursor: 'pointer', textAlign: 'left', borderRadius: 9, fontSize: 13.5, background: p.active ? 'rgba(255,255,255,0.16)' : 'transparent', color: p.active ? '#fff' : WHITE }}>
      {p.children}{p.right}
    </button>
  );
}

export default function AppSidebar(props: {
  isMobile: boolean; showMobileSidebar: boolean; user: any; theme: string;
  activeWs: any; workspaces: any[]; channels: any[]; boards: any[]; dmList: any[]; onlineUsers: Set<string>;
  activeChannel: any; activeDM: any; activeBoard: any; activeView: string;
  showWsMenu: boolean; setShowWsMenu: (v: boolean | ((p: boolean) => boolean)) => void;
  h: H;
}) {
  const { user, activeWs, workspaces, channels, boards, dmList, h } = props;
  const inChat = !!(props.activeChannel || props.activeBoard || props.activeDM);
  const [open, setOpen] = useState<Record<string, boolean>>({ channels: true });
  const [apps, setApps] = useState(false);
  const [uMenu, setUMenu] = useState(false);
  useEffect(() => { if (props.activeDM) setOpen(o => ({ ...o, messages: true })); if (props.activeBoard) setOpen(o => ({ ...o, boards: true })); }, [props.activeDM, props.activeBoard]);
  const tog = (k: string) => setOpen(o => ({ ...o, [k]: !o[k] }));

  const chList = channels.filter((c: any) => c.type !== 'direct');
  const unreadCh = chList.reduce((n: number, c: any) => n + (c.unread_count || 0), 0);
  const unreadDm = dmList.reduce((n: number, d: any) => n + (d.unread_count || 0), 0);
  const mobile = props.isMobile;

  return (
    <div style={{ width: 248, flexShrink: 0, background: 'linear-gradient(180deg,#2D1B69 0%,#3A2A8C 55%,#33247A 100%)', display: 'flex', flexDirection: 'column',
      position: mobile ? 'fixed' : 'relative', top: 0, bottom: 0, left: 0, zIndex: mobile ? 500 : 1,
      transform: mobile && !props.showMobileSidebar ? 'translateX(-100%)' : 'translateX(0)', transition: 'transform 0.25s ease',
      boxShadow: mobile && props.showMobileSidebar ? '4px 0 24px rgba(0,0,0,0.6)' : 'none', color: WHITE, fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif' }}>
      {/* brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '20px 18px 14px' }}>
        <BrandMark size={38} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', lineHeight: 1.1 }}>Deemona</div>
          <div style={{ fontSize: 14, color: MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeWs?.name && activeWs.name !== 'General' ? activeWs.name : 'Workspace'}</div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 12px 8px' }}>
        <Item icon="home" label="Home" active={props.activeView === 'home' && !inChat} onClick={h.home} />

        <Item icon="mail" label="Messages" badge={unreadDm} chevron={open.messages ? 'down' : 'right'} active={!!props.activeDM} onClick={() => tog('messages')} />
        {open.messages && (
          <div style={{ marginBottom: 4 }}>
            {dmList.map((dm: any) => (
              <SubRow key={dm.id} active={props.activeDM?.id === dm.id} onClick={() => h.openDM(dm)}
                right={(dm.unread_count || 0) > 0 ? <span style={{ marginLeft: 'auto', background: '#F0476B', color: '#fff', fontSize: 10, fontWeight: 800, borderRadius: 9, padding: '1px 6px' }}>{dm.unread_count}</span> : undefined}>
                <span style={{ position: 'relative', width: 20, height: 20, borderRadius: '50%', background: '#8B6CF6', color: '#fff', fontSize: 10, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {(dm.other_name || dm.name || '?').charAt(0).toUpperCase()}
                  <i style={{ position: 'absolute', right: -2, bottom: -2, width: 8, height: 8, borderRadius: '50%', border: '2px solid #33247A', background: props.onlineUsers.has(dm.other_id) ? '#4ADE80' : '#8A83B0' }} />
                </span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{dm.other_name || dm.name}</span>
              </SubRow>
            ))}
            <SubRow onClick={h.newDM}><span style={{ color: MUTED }}>+ New message</span></SubRow>
            <SubRow onClick={h.newGroupDM}><span style={{ color: MUTED }}>+ New group message</span></SubRow>
          </div>
        )}

        <Item icon="hash" label="Channels" badge={unreadCh} chevron={open.channels ? 'down' : 'right'} active={!!props.activeChannel} onClick={() => tog('channels')} />
        {open.channels && (
          <div style={{ marginBottom: 4 }}>
            {chList.slice(0, 20).map((ch: any) => (
              <SubRow key={ch.id} active={props.activeChannel?.id === ch.id} onClick={() => h.openChannel(ch)}
                right={(ch.unread_count || 0) > 0 ? <span style={{ marginLeft: 'auto', background: '#F0476B', color: '#fff', fontSize: 10, fontWeight: 800, borderRadius: 9, padding: '1px 6px' }}>{ch.unread_count > 99 ? '99+' : ch.unread_count}</span> : undefined}>
                <span style={{ opacity: 0.7 }}>#</span><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ch.name}</span>
              </SubRow>
            ))}
            <SubRow onClick={h.newChannel}><span style={{ color: MUTED }}>+ New channel</span></SubRow>
          </div>
        )}

        <Item icon="board" label="Boards" chevron={open.boards ? 'down' : 'right'} active={!!props.activeBoard} onClick={() => tog('boards')} />
        {open.boards && (
          <div style={{ marginBottom: 4 }}>
            {boards.map((b: any) => (
              <SubRow key={b.id} active={props.activeBoard?.id === b.id} onClick={() => h.openBoard(b)}>
                <span style={{ width: 16, height: 16, borderRadius: 4, background: 'rgba(255,255,255,0.2)', fontSize: 10, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>B</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.name}</span>
              </SubRow>
            ))}
            <SubRow onClick={h.newBoard}><span style={{ color: MUTED }}>+ New board</span></SubRow>
          </div>
        )}
        <Item icon="checkSquare" label="Milestones" active={props.activeView === 'milestones' && !inChat} onClick={h.milestones} />
        <Item icon="chart" label="Project analytics" active={props.activeView === 'analytics' && !inChat} onClick={h.projectAnalytics} />

        <Divider />
        <Item icon="video" label="Meetings" chevron={open.meetings2 ? 'down' : 'right'} active={props.activeView === 'meetings' && !inChat} onClick={() => { tog('meetings2'); h.meetings(); }} />
        {(open.meetings2 || (props.activeView === 'meetings' && !inChat)) && (
          <div style={{ marginBottom: 4 }}>
            <SubRow active={false} onClick={h.newMeeting}><span style={{ opacity: 0.7 }}>•</span>New meeting</SubRow>
            <SubRow active={false} onClick={h.meetings}><span style={{ opacity: 0.7 }}>•</span>My meetings</SubRow>
          </div>
        )}
        <Item icon="file" label="Files" onClick={h.files} title="File library is not built yet" />
        <Item icon="gear" label="Settings" onClick={h.settings} />

        <Divider />
        <Item icon="grid" label="Apps & Integrations" chevron={apps ? 'down' : 'right'} onClick={() => setApps(a => !a)} />
        {apps && (
          <div style={{ marginBottom: 4 }}>
            <SubRow onClick={h.canvas}>Canvas</SubRow>
            <SubRow onClick={h.workflows}>Workflows</SubRow>
            <SubRow onClick={h.whatsapp}>WhatsApp setup</SubRow>
            <SubRow onClick={h.security}>Security center</SubRow>
          </div>
        )}
        <Item icon="bookmark" label="Saved Messages" onClick={h.saved} />
        <Item icon="rss" label="Browse Channels" onClick={h.browse} />
        <Item icon="gear" label="Admin" onClick={h.admin} />

        <Divider />
        <div style={{ display: 'flex', alignItems: 'center', padding: '0 12px 6px' }}>
          <span style={{ flex: 1, fontSize: 12, fontWeight: 800, letterSpacing: 0.8, color: MUTED }}>WORKSPACES</span>
          <div style={{ position: 'relative' }}>
            <button onClick={() => props.setShowWsMenu(m => !m)} title="Create channel, invite people" style={{ background: 'none', border: 'none', cursor: 'pointer', color: WHITE, padding: 2, display: 'flex' }}><Icon name="plus" size={17} /></button>
            {props.showWsMenu && (
              <div onClick={() => props.setShowWsMenu(false)} style={{ position: 'absolute', top: '100%', right: 0, width: 220, background: '#fff', borderRadius: 12, boxShadow: '0 12px 32px rgba(30,20,80,0.35)', zIndex: 300, overflow: 'hidden' }}>
                {[{ l: 'New channel', f: h.newChannel }, { l: 'Invite people', f: h.invite }, { l: 'Browse channels', f: h.browse }, { l: 'Admin panel', f: h.admin }].map(i => (
                  <button key={i.l} onClick={i.f} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 14, color: '#1E1B3A' }}>{i.l}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        {workspaces.map((ws: any) => (
          <Item key={ws.id} icon="hash" label={ws.name} active={false} onClick={() => h.openWorkspace(ws)} />
        ))}
        <Item icon="shield" label="India Features" onClick={h.india} />
        <Item icon="shield" label="Compliance" onClick={h.compliance} />
        <Item icon="grid" label="Enterprise" onClick={h.enterprise} />
        <Item icon="board" label="Enterprise console" onClick={h.enterpriseConsole} />
        <Item icon="shield" label="DLP policies" active={props.activeView === 'dlp' && !inChat} onClick={h.dlp} />
        <Item icon="tag" label="Data classification" active={props.activeView === 'classification' && !inChat} onClick={h.classification} />
        <Item icon="bolt" label="Incidents" active={props.activeView === 'incidents' && !inChat} onClick={h.incidents} />
        <Item icon="checkSquare" label="Service requests" active={props.activeView === 'requests' && !inChat} onClick={h.requests} />
        <Item icon="chart" label="SLA dashboard" active={props.activeView === 'sla' && !inChat} onClick={h.sla} />
        <Item icon="bulb" label="AI assistant" active={props.activeView === 'ai_assistant' && !inChat} onClick={h.ai_assistant} />
        <Item icon="search" label="Knowledge search" active={props.activeView === 'ai_search' && !inChat} onClick={h.ai_search} />
        <Item icon="list" label="Action items" active={props.activeView === 'ai_actions' && !inChat} onClick={h.ai_actions} />
        <Item icon="grid" label="Project intelligence" active={props.activeView === 'ai_project' && !inChat} onClick={h.ai_project} />
        <Item icon="users" label="AI agents" active={props.activeView === 'ai_agents' && !inChat} onClick={h.ai_agents} />
        <Item icon="clock" label="AI usage & cost" active={props.activeView === 'ai_usage' && !inChat} onClick={h.ai_usage} />
        <Item icon="bookmark" label="Subscription plans" active={props.activeView === 'bill_plans' && !inChat} onClick={h.bill_plans} />
        <Item icon="fileText" label="Billing & invoices" active={props.activeView === 'bill_invoices' && !inChat} onClick={h.bill_invoices} />
        <Item icon="chart" label="Usage analytics" active={props.activeView === 'bill_usage' && !inChat} onClick={h.bill_usage} />
      </div>

      {/* user card */}
      <div style={{ padding: 12, borderTop: '1px solid rgba(255,255,255,0.12)', position: 'relative' }}>
        {uMenu && (
          <div onClick={() => setUMenu(false)} style={{ position: 'absolute', left: 12, right: 12, bottom: 'calc(100% - 4px)', background: '#fff', borderRadius: 12, boxShadow: '0 12px 32px rgba(30,20,80,0.4)', overflow: 'hidden', zIndex: 300 }}>
            {[{ l: 'Set a status', f: h.status }, { l: props.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme', f: h.toggleTheme }, { l: 'Keyboard shortcuts', f: h.shortcuts }, { l: 'Sign out', f: h.logout }].map(i => (
              <button key={i.l} onClick={i.f} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 14, color: i.l === 'Sign out' ? '#DC2626' : '#1E1B3A' }}>{i.l}</button>
            ))}
          </div>
        )}
        <button onClick={() => setUMenu(m => !m)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 11, border: 'none', cursor: 'pointer', textAlign: 'left', background: 'rgba(255,255,255,0.10)', borderRadius: 14, padding: '10px 12px', color: '#fff' }}>
          <span style={{ position: 'relative', width: 36, height: 36, borderRadius: '50%', background: '#7CD3A6', color: '#12503A', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {(user?.display_name || user?.email || '?').charAt(0).toUpperCase()}
            <i style={{ position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: '50%', background: '#22C55E', border: '2px solid #3A2A8C' }} />
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 700, fontSize: 14.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.display_name || user?.email?.split('@')[0]}</span>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.status_text || 'Set a status'}</span>
          </span>
          <Icon name="chevRight" size={16} color={MUTED} />
        </button>
      </div>
    </div>
  );
}
