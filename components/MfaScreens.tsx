'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

/**
 * Account security: two-step sign-in with an authenticator app + recovery codes.
 * Owners/admins also see who has it on and can reset someone who lost their phone.
 * The secret and recovery codes are shown once and never kept in the page after you leave this screen.
 */
const C = {
  page: '#F3F2FD', card: '#FFFFFF', line: '#ECE9F9', ink: '#1E1B3A', soft: '#6B6890', brand: '#6D4AE0', brandDark: '#4B2FB8', brandSoft: '#EFEBFF',
  green: '#1F9D63', greenBg: '#E4F6EC', orange: '#D9822B', orangeBg: '#FFF1DF', red: '#D93B5A', redBg: '#FFE6EC', grey: '#8A87A6', greyBg: '#EEEDF6',
};
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, boxShadow: '0 4px 18px rgba(76,52,160,0.07)', padding: 20 };
const btn = (primary = false, danger = false): React.CSSProperties => ({ border: primary || danger ? 'none' : `1px solid ${C.line}`, background: danger ? C.red : primary ? `linear-gradient(135deg,${C.brand},${C.brandDark})` : '#fff', color: primary || danger ? '#fff' : C.ink, borderRadius: 11, padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer' });
const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 15, color: C.ink, background: '#fff', outline: 'none' };
const lab: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 5, display: 'block' };
const errMsg = (r: any, f: string) => r?.error?.message || f;
function Banner({ text, tone = 'error' }: { text: string; tone?: 'error' | 'ok' | 'info' }) {
  const t = tone === 'error' ? { fg: C.red, bg: C.redBg } : tone === 'ok' ? { fg: C.green, bg: C.greenBg } : { fg: C.orange, bg: C.orangeBg };
  return <div style={{ background: t.bg, color: t.fg, borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600 }}>{text}</div>;
}
function Chip({ text, fg, bg }: { text: string; fg: string; bg: string }) { return <span style={{ background: bg, color: fg, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap' }}>{text}</span>; }

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join('\n');
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <Banner tone="info" text="Save these recovery codes now. They are shown only once. Each works one time if you lose your phone." />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8, background: C.brandSoft, padding: 14, borderRadius: 12, fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 15, fontWeight: 700, color: C.ink }}>
        {codes.map(c => <div key={c}>{c}</div>)}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button style={btn()} onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* copy blocked */ } }}>{copied ? 'Copied' : 'Copy codes'}</button>
        <button style={btn()} onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' })); a.download = 'deemona-recovery-codes.txt'; a.click(); URL.revokeObjectURL(a.href); }}>Download .txt</button>
        <button style={btn(true)} onClick={onDone}>I have saved them</button>
      </div>
    </div>
  );
}

export function AccountSecurityScreen() {
  const [st, setSt] = useState<any>(null);
  const [loadErr, setLoadErr] = useState('');
  const [msg, setMsg] = useState<{ t: string; tone: 'ok' | 'error' } | null>(null);
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [code, setCode] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [mode, setMode] = useState<'none' | 'disable' | 'regen'>('none');
  const [admin, setAdmin] = useState<any>(null);

  const load = useCallback(async () => {
    const r = await api.mfaStatus();
    if (r?.data) { setSt(r.data); setLoadErr(''); } else setLoadErr(errMsg(r, 'Could not load your security settings.'));
    const a = await api.mfaAdminOverview();
    setAdmin(a?.data || null);                                  // 403 for non-admins: the section is simply hidden
  }, []);
  useEffect(() => { load(); }, [load]);
  const say = (t: string, tone: 'ok' | 'error' = 'error') => setMsg({ t, tone });
  const clear = () => { setCode(''); setPassword(''); setMode('none'); };

  async function start() {
    setBusy(true); setMsg(null);
    const r = await api.mfaSetup(); setBusy(false);
    if (r?.data?.secret) setSetup(r.data); else say(errMsg(r, 'Could not start setup.'));
  }
  async function enable() {
    setBusy(true); setMsg(null);
    const r = await api.mfaEnable(code.trim()); setBusy(false);
    if (r?.data?.recoveryCodes) { setCodes(r.data.recoveryCodes); setSetup(null); clear(); load(); } else say(errMsg(r, 'That code did not work. Check the time on your phone and try the next code.'));
  }
  async function disable() {
    setBusy(true); setMsg(null);
    const looksRecovery = code.includes('-') || code.trim().length > 6;
    const r = await api.mfaDisable({ password: password || undefined, ...(looksRecovery ? { recoveryCode: code.trim() } : { code: code.trim() }) }); setBusy(false);
    if (r?.data) { clear(); say('Two-step verification is now off.', 'ok'); load(); } else say(errMsg(r, 'Could not turn it off.'));
  }
  async function regen() {
    setBusy(true); setMsg(null);
    const r = await api.mfaRecoveryCodes({ password: password || undefined, code: code.trim() }); setBusy(false);
    if (r?.data?.recoveryCodes) { setCodes(r.data.recoveryCodes); clear(); load(); } else say(errMsg(r, 'Could not create new codes.'));
  }
  async function reset(u: any) {
    if (!window.confirm(`Turn off two-step verification for ${u.name || u.email} and sign them out everywhere? Do this only after you are sure it is really them.`)) return;
    const r = await api.mfaAdminReset(u.id);
    if (r?.data) { say(`Reset done for ${u.name || u.email}.`, 'ok'); load(); } else say(errMsg(r, 'Could not reset.'));
  }

  return (
    <div style={{ background: C.page, minHeight: '100%', padding: '24px 28px 40px', color: C.ink }}>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Account security</h1>
      <div style={{ fontSize: 14, color: C.soft, margin: '2px 0 16px' }}>Protect your account with a code from an authenticator app.</div>
      <div style={{ display: 'grid', gap: 14, maxWidth: 760 }}>
        {loadErr && <Banner text={loadErr} />}
        {msg && <Banner text={msg.t} tone={msg.tone} />}

        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <div style={{ fontSize: 17, fontWeight: 800, flex: 1 }}>Two-step verification</div>
            {st && (st.enabled ? <Chip text="On" fg={C.green} bg={C.greenBg} /> : <Chip text="Off" fg={C.grey} bg={C.greyBg} />)}
          </div>
          <div style={{ fontSize: 14, color: C.soft, marginBottom: 12 }}>After your password, you enter a 6-digit code from an app such as Google Authenticator, Microsoft Authenticator or Authy. This does not apply to "Continue with Google", which uses Google's own security.</div>

          {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}

          {!codes && st && !st.enabled && !setup && (
            st.available
              ? <button style={btn(true)} disabled={busy} onClick={start}>Set up authenticator app</button>
              : <Banner tone="info" text="Two-step verification is not available on this server yet. Your administrator needs to finish its configuration." />
          )}

          {!codes && setup && (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ fontSize: 14 }}><b>1.</b> In your authenticator app choose "Add account", then "Enter a setup key" and type this key (or open the link on your phone):</div>
              <div style={{ background: C.brandSoft, borderRadius: 12, padding: 14, fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 17, fontWeight: 800, letterSpacing: 1.5, wordBreak: 'break-all' }}>{setup.secret}</div>
              <a href={setup.otpauthUrl} style={{ fontSize: 13.5, color: C.brand, fontWeight: 700 }}>Open in authenticator app</a>
              <div style={{ fontSize: 14 }}><b>2.</b> Enter the 6-digit code the app shows now:</div>
              <input style={{ ...input, maxWidth: 200, letterSpacing: 4, fontSize: 18, textAlign: 'center' }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button style={btn(true)} disabled={busy || code.length !== 6} onClick={enable}>Turn on</button>
                <button style={btn()} onClick={() => { setSetup(null); setCode(''); }}>Cancel</button>
              </div>
            </div>
          )}

          {!codes && st?.enabled && (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ fontSize: 14, color: C.soft }}>Recovery codes left: <b style={{ color: st.recoveryCodesLeft <= 2 ? C.red : C.ink }}>{st.recoveryCodesLeft}</b>{st.recoveryCodesLeft <= 2 ? ' - make new ones soon.' : ''}</div>
              {mode === 'none' && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button style={btn()} onClick={() => { setMode('regen'); setMsg(null); }}>New recovery codes</button>
                  <button style={btn(false, true)} onClick={() => { setMode('disable'); setMsg(null); }}>Turn off</button>
                </div>
              )}
              {mode !== 'none' && (
                <div style={{ display: 'grid', gap: 10, maxWidth: 360 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{mode === 'disable' ? 'Confirm to turn off' : 'Confirm to make new codes (the old ones stop working)'}</div>
                  {st.needsPassword && <div><label style={lab}>Password</label><input style={input} type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></div>}
                  <div><label style={lab}>{mode === 'disable' ? 'Authenticator code or recovery code' : 'Authenticator code'}</label><input style={input} inputMode={mode === 'disable' ? 'text' : 'numeric'} autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} /></div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button style={mode === 'disable' ? btn(false, true) : btn(true)} disabled={busy || !code || (st.needsPassword && !password)} onClick={mode === 'disable' ? disable : regen}>{mode === 'disable' ? 'Turn off' : 'Create new codes'}</button>
                    <button style={btn()} onClick={clear}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {admin && (
          <div style={card}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>People in your workspace</div>
            <div style={{ fontSize: 14, color: C.soft, margin: '2px 0 12px' }}>{admin.enabledCount} of {admin.total} have two-step verification on. If someone loses their phone and recovery codes, reset them here; they will be signed out everywhere.</div>
            <div style={{ display: 'grid', gap: 2 }}>
              {admin.users.map((u: any) => (
                <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: `1px solid ${C.line}`, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 180 }}><div style={{ fontWeight: 700, fontSize: 14.5 }}>{u.name || u.email}</div><div style={{ fontSize: 12.5, color: C.soft }}>{u.email}</div></div>
                  {u.enabled ? <Chip text="On" fg={C.green} bg={C.greenBg} /> : <Chip text="Off" fg={C.grey} bg={C.greyBg} />}
                  {u.enabled && <button style={{ ...btn(), padding: '5px 12px' }} onClick={() => reset(u)}>Reset</button>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
