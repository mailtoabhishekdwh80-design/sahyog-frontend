'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Icon } from './ui-icons';

/**
 * Billing: Subscription Plans, Billing & Invoices, Usage Analytics (+ platform setup for the platform admin).
 * Real data only. Money arrives from the server in paise. Card/UPI details are entered in Razorpay's window, never here.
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
const inr = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 });
const date = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const n0 = (n: number) => n.toLocaleString('en-IN');

const STATES: [string, string][] = [['01', 'Jammu & Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'], ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'], ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'], ['24', 'Gujarat'], ['26', 'Dadra & Nagar Haveli and Daman & Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'], ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman & Nicobar Islands'], ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other Territory']];

function Chip({ text, fg, bg }: { text: string; fg: string; bg: string }) { return <span style={{ background: bg, color: fg, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap' }}>{text}</span>; }
function Stat({ label, value, fg, sub }: { label: string; value: React.ReactNode; fg: string; sub?: string }) { return <div style={{ ...card, padding: 16, borderTop: `4px solid ${fg}` }}><div style={{ fontSize: 12.5, fontWeight: 700, color: C.soft }}>{label}</div><div style={{ fontSize: 26, fontWeight: 800, color: C.ink, lineHeight: 1.15 }}>{value}</div>{sub && <div style={{ fontSize: 12, color: C.soft, marginTop: 2 }}>{sub}</div>}</div>; }
function Banner({ text, onRetry, tone = 'error' }: { text: string; onRetry?: () => void; tone?: 'error' | 'info' | 'ok' }) {
  const t = tone === 'error' ? { fg: C.red, bg: C.redBg } : tone === 'ok' ? { fg: C.green, bg: C.greenBg } : { fg: C.orange, bg: C.orangeBg };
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
function Denied({ title }: { title: string }) { return <Page title={title} subtitle=""><div style={{ ...card, padding: 40, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Owners and admins only</div><div style={{ color: C.soft }}>Billing is available to workspace owners and admins.</div></div></Page>;
}
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <div><label style={lab}>{label}</label>{children}</div>;

/* ── Razorpay Checkout (card/UPI entry happens inside Razorpay's window) ── */
function loadRazorpay(): Promise<boolean> {
  return new Promise(res => {
    if ((window as any).Razorpay) return res(true);
    const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.async = true;
    s.onload = () => res(true); s.onerror = () => res(false); document.body.appendChild(s);
  });
}
async function payWithRazorpay(rz: any, email: string): Promise<'paid' | 'closed' | 'failed' | 'verify_failed'> {
  if (!(await loadRazorpay())) return 'failed';
  return new Promise(resolve => {
    const o = new (window as any).Razorpay({
      key: rz.keyId, order_id: rz.orderId, amount: rz.amount, currency: rz.currency, name: rz.name, description: rz.description, prefill: { email }, theme: { color: '#6D4AE0' },
      handler: async (r: any) => {
        const v = await api.billVerify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature });
        resolve(v?.data ? 'paid' : 'verify_failed');
      },
      modal: { ondismiss: () => resolve('closed') },
    });
    o.on('payment.failed', () => resolve('failed'));
    o.open();
  });
}

/* ═══════════════════════ 20. Subscription Plans ═══════════════════════ */
type Plan = { id: string; code: string; name: string; description: string | null; seatPriceMonthPaise: number; seatPriceYearPaise: number; minSeats: number; maxSeats: number | null; storageGb: number | null; aiDailyCap: number | null; features: string[]; isActive: boolean; sortOrder: number };

export function SubscriptionPlansScreen() {
  const [plans, setPlans] = useState<Plan[] | null>(null); const [sub, setSub] = useState<any>(null); const [denied, setDenied] = useState(false); const [err, setErr] = useState('');
  const [interval, setIntervalV] = useState<'month' | 'year'>('month'); const [chosen, setChosen] = useState<Plan | null>(null); const [seats, setSeats] = useState(1);
  const [quote, setQuote] = useState<any>(null); const [qErr, setQErr] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ tone: 'ok' | 'info' | 'error'; text: string } | null>(null);
  const [isPlatform, setIsPlatform] = useState(false); const [setup, setSetup] = useState(false); const [email, setEmail] = useState('');
  const load = useCallback(async () => {
    setErr('');
    const [p, s, pf, ps] = await Promise.all([api.billPlans(), api.billSubscription(), api.billProfile(), api.billPlatSupplier()]);
    if (p?.data) setPlans(p.data); else { setPlans([]); setErr(errMsg(p, 'Could not load plans.')); }
    if (s?.error?.code === 'FORBIDDEN') setDenied(true); else if (s?.data) { setSub(s.data); setDenied(false); }
    setEmail(pf?.data?.billingEmail || ''); setIsPlatform(!!ps?.data);
  }, []);
  useEffect(() => { load(); }, [load]);
  const price = (p: Plan) => interval === 'year' ? p.seatPriceYearPaise : p.seatPriceMonthPaise;
  const choose = (p: Plan) => { setChosen(p); setMsg(null); setSeats(Math.max(p.minSeats, sub?.seatsUsed || 1, sub?.subscription?.planId === p.id ? sub.subscription.seats : 1)); };
  useEffect(() => {
    setQuote(null); setQErr(''); if (!chosen || denied) return;
    const t = setTimeout(async () => {
      const r = await api.billQuote({ planId: chosen.id, interval, seats });
      if (r?.data) setQuote(r.data); else setQErr(errMsg(r, 'Could not calculate the price.'));
    }, 350);
    return () => clearTimeout(t);
  }, [chosen, interval, seats, denied]);
  const pay = async () => {
    if (!chosen) return; setBusy(true); setMsg(null);
    const r = await api.billCheckout({ planId: chosen.id, interval, seats });
    if (!r?.data) { setBusy(false); return setMsg({ tone: 'error', text: errMsg(r, 'Could not start the payment.') }); }
    const out = await payWithRazorpay(r.data.razorpay, email); setBusy(false);
    if (out === 'paid') { setMsg({ tone: 'ok', text: `Payment received. Invoice ${r.data.invoice.number} is paid and your plan is active.` }); setChosen(null); load(); }
    else if (out === 'verify_failed') setMsg({ tone: 'info', text: 'We could not confirm the payment yet. If money was deducted it will be matched automatically within a few minutes. Check Billing & invoices.' });
    else if (out === 'closed') setMsg({ tone: 'info', text: `Payment window closed. Invoice ${r.data.invoice.number} is unpaid; you can cancel it in Billing & invoices.` });
    else setMsg({ tone: 'error', text: 'The payment did not go through. You have not been charged for a completed payment. Please try again.' });
  };
  const yearSaving = (p: Plan) => { const full = p.seatPriceMonthPaise * 12; return full > 0 && p.seatPriceYearPaise < full ? Math.round((1 - p.seatPriceYearPaise / full) * 100) : 0; };
  const s = sub?.subscription;

  if (setup) return <PlatformSetup onBack={() => { setSetup(false); load(); }} />;
  return (
    <Page title="Subscription Plans" subtitle="Per-seat pricing. Prices are shown before GST; GST is added at checkout." right={isPlatform && <button style={btn()} onClick={() => setSetup(true)}>Platform setup</button>}>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {msg && <div style={{ marginBottom: 14 }}><Banner tone={msg.tone} text={msg.text} /></div>}
      {sub && !sub.supplierConfigured && <div style={{ marginBottom: 14 }}><Banner tone="info" text="Billing is not set up yet: the seller's GST details are missing. Your platform administrator needs to add them." /></div>}
      {sub && sub.supplierConfigured && !sub.paymentsConfigured && <div style={{ marginBottom: 14 }}><Banner tone="info" text="Online payment is not switched on yet. You can see prices, but paying is disabled." /></div>}
      {sub && sub.supplierConfigured && !sub.profileComplete && <div style={{ marginBottom: 14 }}><Banner tone="info" text="Add your billing details (company name, address, state) in “Billing & invoices” before buying." /></div>}
      {denied && <div style={{ marginBottom: 14 }}><Banner tone="info" text="Only owners and admins can buy or change a plan." /></div>}
      {s && <div style={{ ...card, padding: 18, marginBottom: 16, display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}><div style={{ fontSize: 13, fontWeight: 700, color: C.soft }}>Current plan</div><div style={{ fontSize: 22, fontWeight: 800 }}>{s.planName}</div>
          <div style={{ fontSize: 14, color: C.soft }}>{s.seats} seats, billed {s.interval === 'year' ? 'yearly' : 'monthly'} · {sub.seatsUsed} in use</div></div>
        <div style={{ textAlign: 'right' }}><Chip text={s.status === 'active' ? 'Active' : 'Expired'} fg={s.status === 'active' ? C.green : C.red} bg={s.status === 'active' ? C.greenBg : C.redBg} /><div style={{ fontSize: 14, marginTop: 6 }}>{s.status === 'active' ? 'Paid until' : 'Ended on'} <b>{date(s.periodEnd)}</b></div></div>
      </div>}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, alignItems: 'center' }}>
        {(['month', 'year'] as const).map(i => <button key={i} onClick={() => setIntervalV(i)} style={{ ...btn(interval === i), padding: '7px 16px' }}>{i === 'month' ? 'Monthly' : 'Yearly'}</button>)}
      </div>
      {!plans ? <div style={{ ...card, padding: 30, color: C.soft }}>Loading…</div> : plans.length === 0 && !err ? (
        <div style={{ ...card, padding: 44, textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>No plans available yet</div><div style={{ color: C.soft }}>{isPlatform ? 'Create your first plan in Platform setup.' : 'Plans have not been published yet.'}</div></div>
      ) : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: 16, marginBottom: 16 }}>
        {plans.map(p => (
          <div key={p.id} style={{ ...card, padding: 20, borderTop: `4px solid ${chosen?.id === p.id ? C.brand : C.line}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{p.name}</div>
            {p.description && <div style={{ fontSize: 13.5, color: C.soft }}>{p.description}</div>}
            <div><span style={{ fontSize: 28, fontWeight: 800 }}>{inr(price(p))}</span><span style={{ color: C.soft }}> / seat / {interval === 'year' ? 'year' : 'month'}</span></div>
            {interval === 'year' && yearSaving(p) > 0 && <Chip text={`Save ${yearSaving(p)}% vs monthly`} fg={C.green} bg={C.greenBg} />}
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7, flex: 1 }}>
              <li>{p.maxSeats ? `${p.minSeats} to ${p.maxSeats} seats` : `From ${p.minSeats} seat${p.minSeats > 1 ? 's' : ''}`}</li>
              {p.storageGb && <li>{n0(p.storageGb)} GB storage</li>}{p.aiDailyCap && <li>{n0(p.aiDailyCap)} AI uses per day</li>}
              {p.features.map(f => <li key={f}>{f}</li>)}
            </ul>
            <button style={{ ...btn(chosen?.id !== p.id), justifyContent: 'center', opacity: denied ? 0.5 : 1 }} disabled={denied} onClick={() => choose(p)}>{s?.planId === p.id ? 'Renew or change seats' : chosen?.id === p.id ? 'Selected' : 'Choose'}</button>
          </div>))}
      </div>}
      {chosen && !denied && <div style={{ ...card, padding: 20 }}>
        <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 12 }}>Order: {chosen.name}, {interval === 'year' ? 'yearly' : 'monthly'}</div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ width: 180 }}><Field label="Seats"><input type="number" min={chosen.minSeats} max={chosen.maxSeats || undefined} style={input} value={seats} onChange={e => setSeats(Math.max(1, Math.floor(Number(e.target.value) || 1)))} /></Field>
            <div style={{ fontSize: 12.5, color: C.soft, marginTop: 6 }}>{sub ? `${sub.seatsUsed} active users now. You cannot buy fewer seats than that.` : ''}</div></div>
          <div style={{ flex: 1, minWidth: 260 }}>
            {qErr ? <Banner text={qErr} /> : !quote ? <div style={{ color: C.soft }}>Calculating…</div> : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14.5 }}><tbody>
                <tr><td style={{ padding: '4px 0' }}>{quote.seats} seats × {inr(quote.unitPricePaise)}</td><td style={{ textAlign: 'right' }}>{inr(quote.subtotal)}</td></tr>
                {quote.cgst > 0 && <tr><td style={{ padding: '4px 0' }}>CGST @ {quote.gstRate / 2}%</td><td style={{ textAlign: 'right' }}>{inr(quote.cgst)}</td></tr>}
                {quote.sgst > 0 && <tr><td style={{ padding: '4px 0' }}>SGST @ {quote.gstRate / 2}%</td><td style={{ textAlign: 'right' }}>{inr(quote.sgst)}</td></tr>}
                {quote.igst > 0 && <tr><td style={{ padding: '4px 0' }}>IGST @ {quote.gstRate}%</td><td style={{ textAlign: 'right' }}>{inr(quote.igst)}</td></tr>}
                <tr style={{ borderTop: `1px solid ${C.line}`, fontWeight: 800, fontSize: 17 }}><td style={{ padding: '8px 0' }}>Total</td><td style={{ textAlign: 'right' }}>{inr(quote.total)}</td></tr></tbody></table>)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <button style={{ ...btn(true), opacity: !quote || busy || (sub && !sub.paymentsConfigured) ? 0.5 : 1 }} disabled={!quote || busy || (sub && !sub.paymentsConfigured)} onClick={pay}>{busy ? 'Opening payment…' : quote ? `Pay ${inr(quote.total)}` : 'Pay'}</button>
          <button style={btn()} onClick={() => setChosen(null)}>Cancel</button>
          <span style={{ fontSize: 12.5, color: C.soft }}>This buys one {interval === 'year' ? 'year' : 'month'}. It does not renew automatically, and unused time on an earlier plan is not credited. Payment is handled by Razorpay.</span>
        </div>
      </div>}
    </Page>
  );
}

/* ── platform admin: seller GST details + plan catalogue ── */
function PlanForm({ existing, onClose, onSaved }: { existing: Plan | null; onClose: () => void; onSaved: () => void }) {
  const rs = (p?: number) => p == null ? '' : String(p / 100);
  const [v, setV] = useState({ code: existing?.code || '', name: existing?.name || '', description: existing?.description || '', month: rs(existing?.seatPriceMonthPaise), year: rs(existing?.seatPriceYearPaise),
    minSeats: String(existing?.minSeats ?? 1), maxSeats: existing?.maxSeats ? String(existing.maxSeats) : '', storageGb: existing?.storageGb ? String(existing.storageGb) : '', aiDailyCap: existing?.aiDailyCap ? String(existing.aiDailyCap) : '',
    features: (existing?.features || []).join('\n'), isActive: existing?.isActive ?? true, sortOrder: String(existing?.sortOrder ?? 0) });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  const save = async () => {
    const month = Math.round(parseFloat(v.month) * 100), year = Math.round(parseFloat(v.year) * 100);
    if (!v.code.trim() || !v.name.trim() || isNaN(month) || isNaN(year) || month < 0 || year < 0) return setErr('Fill in the code, name and both prices (in rupees).');
    setBusy(true); setErr('');
    const num = (x: string) => x.trim() ? Math.floor(Number(x)) : null;
    const body = { code: v.code.trim(), name: v.name.trim(), description: v.description.trim() || null, seatPriceMonthPaise: month, seatPriceYearPaise: year, minSeats: num(v.minSeats) || 1, maxSeats: num(v.maxSeats), storageGb: num(v.storageGb), aiDailyCap: num(v.aiDailyCap),
      features: v.features.split('\n').map(x => x.trim()).filter(Boolean), isActive: v.isActive, sortOrder: Math.floor(Number(v.sortOrder) || 0) };
    const r = existing ? await api.billPlatPlanUpdate(existing.id, body) : await api.billPlatPlanCreate(body); setBusy(false);
    if (r?.data) { onSaved(); onClose(); } else setErr(errMsg(r, 'Could not save the plan.'));
  };
  const g2: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12 };
  return (
    <Modal title={existing ? 'Edit plan' : 'New plan'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div style={g2}><Field label="Name"><input style={input} value={v.name} maxLength={80} onChange={set('name')} /></Field><Field label="Code (letters, numbers, - _)"><input style={input} value={v.code} maxLength={40} onChange={set('code')} /></Field></div>
        <Field label="Description"><input style={input} value={v.description} maxLength={300} onChange={set('description')} /></Field>
        <div style={g2}><Field label="Price per seat per month (₹, before GST)"><input type="number" min={0} step="0.01" style={input} value={v.month} onChange={set('month')} /></Field><Field label="Price per seat per year (₹, before GST)"><input type="number" min={0} step="0.01" style={input} value={v.year} onChange={set('year')} /></Field></div>
        <div style={g2}><Field label="Minimum seats"><input type="number" min={1} style={input} value={v.minSeats} onChange={set('minSeats')} /></Field><Field label="Maximum seats (optional)"><input type="number" min={1} style={input} value={v.maxSeats} onChange={set('maxSeats')} /></Field>
          <Field label="Storage GB (optional)"><input type="number" min={1} style={input} value={v.storageGb} onChange={set('storageGb')} /></Field><Field label="AI uses per day (optional)"><input type="number" min={1} style={input} value={v.aiDailyCap} onChange={set('aiDailyCap')} /></Field></div>
        <Field label="Features (one per line)"><textarea style={{ ...input, minHeight: 80, resize: 'vertical' }} value={v.features} onChange={set('features')} /></Field>
        <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}><label style={{ display: 'flex', gap: 8, fontSize: 14, cursor: 'pointer' }}><input type="checkbox" checked={v.isActive} onChange={e => setV({ ...v, isActive: e.target.checked })} />Visible to customers</label>
          <label style={{ fontSize: 14, display: 'flex', gap: 8, alignItems: 'center' }}>Order <input type="number" style={{ ...input, width: 80 }} value={v.sortOrder} onChange={set('sortOrder')} /></label></div>
        <div style={{ fontSize: 12.5, color: C.soft }}>Storage and AI limits are shown to customers. They are not enforced automatically yet.</div>
        {err && <Banner text={err} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button style={btn()} onClick={onClose}>Cancel</button><button style={{ ...btn(true), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save plan'}</button></div>
      </div>
    </Modal>
  );
}
function PlatformSetup({ onBack }: { onBack: () => void }) {
  const [f, setF] = useState<any>(null); const [plans, setPlans] = useState<Plan[] | null>(null); const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [saving, setSaving] = useState(false); const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  const load = useCallback(async () => {
    const [s, p] = await Promise.all([api.billPlatSupplier(), api.billPlatPlans()]);
    if (s?.data) setF({ legalName: s.data.legalName || '', gstin: s.data.gstin || '', address: s.data.address || '', stateCode: s.data.stateCode || '', sacCode: s.data.sacCode || '', gstRate: String(s.data.gstRate ?? 18), invoicePrefix: s.data.invoicePrefix || 'INV', email: s.data.email || '', pay: s.data.paymentsConfigured }); else setErr(errMsg(s, 'Could not load.'));
    setPlans(p?.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const save = async () => {
    setSaving(true); setErr(''); setOk('');
    const r = await api.billPlatSupplierSave({ legalName: f.legalName.trim(), gstin: f.gstin.trim().toUpperCase(), address: f.address.trim(), stateCode: f.stateCode, sacCode: f.sacCode.trim(), gstRate: Number(f.gstRate), invoicePrefix: f.invoicePrefix.trim().toUpperCase() || 'INV', email: f.email.trim() || null });
    setSaving(false); if (r?.data) setOk('Saved.'); else setErr(errMsg(r, 'Could not save.'));
  };
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Page title="Platform billing setup" subtitle="Seller details printed on every invoice, and the plan catalogue. Visible to the platform administrator only." right={<button style={btn()} onClick={onBack}>Back to plans</button>}>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} /></div>}
      {f && <div style={{ ...card, padding: 20, marginBottom: 16 }}>
        <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>Seller (your company) GST details</div>
        <div style={{ fontSize: 13, color: C.soft, marginBottom: 12 }}>Enter exactly what is on your GST registration. Customers cannot buy until all of these are filled in. Confirm the SAC code and rate with your CA.</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
          <Field label="Legal name"><input style={input} value={f.legalName} onChange={set('legalName')} /></Field>
          <Field label="GSTIN"><input style={input} value={f.gstin} maxLength={15} onChange={set('gstin')} /></Field>
          <Field label="State"><select style={input} value={f.stateCode} onChange={set('stateCode')}><option value="">Choose…</option>{STATES.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select></Field>
          <Field label="SAC code"><input style={input} value={f.sacCode} maxLength={8} onChange={set('sacCode')} /></Field>
          <Field label="GST rate (%)"><input type="number" min={0} max={40} step="0.01" style={input} value={f.gstRate} onChange={set('gstRate')} /></Field>
          <Field label="Invoice prefix"><input style={input} value={f.invoicePrefix} maxLength={10} onChange={set('invoicePrefix')} /></Field>
          <Field label="Billing contact email (optional)"><input style={input} value={f.email} onChange={set('email')} /></Field>
        </div>
        <div style={{ marginTop: 12 }}><Field label="Registered address"><textarea style={{ ...input, minHeight: 64, resize: 'vertical' }} value={f.address} onChange={set('address')} /></Field></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}><button style={{ ...btn(true), opacity: saving ? 0.6 : 1 }} disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save seller details'}</button>{ok && <span style={{ color: C.green, fontWeight: 700 }}>{ok}</span>}
          <Chip text={f.pay ? 'Razorpay keys found on the server' : 'Razorpay keys not set on the server'} fg={f.pay ? C.green : C.orange} bg={f.pay ? C.greenBg : C.orangeBg} /></div>
      </div>}
      <div style={{ ...card, padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}><div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>Plans</div><button style={btn(true)} onClick={() => setEditing('new')}><Icon name="plus" size={16} color="#fff" />New plan</button></div>
        {!plans ? <div style={{ color: C.soft }}>Loading…</div> : plans.length === 0 ? <div style={{ color: C.soft }}>No plans yet.</div> : plans.map(p => (
          <div key={p.id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderTop: `1px solid ${C.line}`, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180 }}><b>{p.name}</b> <span style={{ color: C.soft, fontSize: 13 }}>{p.code}</span></div>
            <span style={{ fontSize: 14 }}>{inr(p.seatPriceMonthPaise)}/mo · {inr(p.seatPriceYearPaise)}/yr per seat</span>
            <Chip text={p.isActive ? 'Visible' : 'Hidden'} fg={p.isActive ? C.green : C.grey} bg={p.isActive ? C.greenBg : C.greyBg} />
            <button style={{ ...btn(), padding: '6px 12px' }} onClick={() => setEditing(p)}>Edit</button>
          </div>))}
      </div>
      {editing && <PlanForm existing={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={load} />}
    </Page>
  );
}

/* ═══════════════════════ 21. Billing & Invoices ═══════════════════════ */
export function BillingInvoicesScreen() {
  const [inv, setInv] = useState<any[] | null>(null); const [denied, setDenied] = useState(false); const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const [p, setP] = useState({ legalName: '', address: '', stateCode: '', gstin: '', billingEmail: '' }); const [hasProfile, setHasProfile] = useState(false); const [saving, setSaving] = useState(false); const [pErr, setPErr] = useState(''); const [pOk, setPOk] = useState('');
  const load = useCallback(async () => {
    setErr('');
    const [i, pr] = await Promise.all([api.billInvoices(), api.billProfile()]);
    if (i?.error?.code === 'FORBIDDEN') return setDenied(true);
    if (i?.data) setInv(i.data); else { setInv([]); setErr(errMsg(i, 'Could not load invoices.')); }
    if (pr?.data) { setP({ legalName: pr.data.legalName, address: pr.data.address, stateCode: pr.data.stateCode, gstin: pr.data.gstin || '', billingEmail: pr.data.billingEmail }); setHasProfile(true); }
  }, []);
  useEffect(() => { load(); }, [load]);
  if (denied) return <Denied title="Billing & Invoices" />;
  const save = async () => {
    setSaving(true); setPErr(''); setPOk('');
    const r = await api.billProfileSave({ legalName: p.legalName.trim(), address: p.address.trim(), stateCode: p.stateCode, gstin: p.gstin.trim() ? p.gstin.trim().toUpperCase() : null, billingEmail: p.billingEmail.trim() });
    setSaving(false); if (r?.data) { setPOk('Saved.'); setHasProfile(true); } else setPErr(r?.error?.details?.[0]?.message || errMsg(r, 'Could not save.'));
  };
  const view = async (i: any) => {
    const w = window.open('', '_blank');
    const r = await api.billInvoiceHtml(i.id);
    if (!r?.data?.html) { w?.close(); return setErr(errMsg(r, 'Could not open the invoice.')); }
    if (!w) return setErr('Your browser blocked the invoice window. Allow pop-ups for this site and try again.');
    w.document.open(); w.document.write(r.data.html); w.document.close();
  };
  const cancel = async (i: any) => {
    if (!window.confirm(`Cancel unpaid invoice ${i.number}? Its payment window will no longer be usable.`)) return;
    const r = await api.billInvoiceVoid(i.id); if (r?.data) { setInfo(`Invoice ${i.number} cancelled.`); load(); } else setErr(errMsg(r, 'Could not cancel.'));
  };
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });
  const chip = (s: string) => s === 'paid' ? <Chip text="Paid" fg={C.green} bg={C.greenBg} /> : s === 'void' ? <Chip text="Cancelled" fg={C.grey} bg={C.greyBg} /> : <Chip text="Unpaid" fg={C.orange} bg={C.orangeBg} />;
  return (
    <Page title="Billing & Invoices" subtitle="Your billing details and GST tax invoices.">
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {info && <div style={{ marginBottom: 14 }}><Banner tone="ok" text={info} /></div>}
      <div style={{ ...card, padding: 20, marginBottom: 16 }}>
        <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>Billing details {!hasProfile && <Chip text="Required before you can buy" fg={C.orange} bg={C.orangeBg} />}</div>
        <div style={{ fontSize: 13, color: C.soft, marginBottom: 12 }}>These appear on your invoices. The state decides whether CGST + SGST or IGST is charged. Add a GSTIN only if your business is GST-registered.</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 12 }}>
          <Field label="Company / legal name"><input style={input} value={p.legalName} onChange={set('legalName')} /></Field>
          <Field label="State (place of supply)"><select style={input} value={p.stateCode} onChange={set('stateCode')}><option value="">Choose…</option>{STATES.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select></Field>
          <Field label="GSTIN (optional)"><input style={input} value={p.gstin} maxLength={15} onChange={set('gstin')} /></Field>
          <Field label="Billing email"><input style={input} value={p.billingEmail} onChange={set('billingEmail')} /></Field>
        </div>
        <div style={{ marginTop: 12 }}><Field label="Address"><textarea style={{ ...input, minHeight: 64, resize: 'vertical' }} value={p.address} onChange={set('address')} /></Field></div>
        {pErr && <div style={{ marginTop: 12 }}><Banner text={pErr} /></div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}><button style={{ ...btn(true), opacity: saving ? 0.6 : 1 }} disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save details'}</button>{pOk && <span style={{ color: C.green, fontWeight: 700 }}>{pOk}</span>}</div>
      </div>
      <div style={{ ...card, padding: 20 }}>
        <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8 }}>Invoices</div>
        {!inv ? <div style={{ color: C.soft }}>Loading…</div> : inv.length === 0 ? <div style={{ color: C.soft, padding: '20px 0' }}>No invoices yet. They appear here when you buy a plan.</div> : (
          <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead><tr style={{ textAlign: 'left', color: C.soft, fontSize: 12.5 }}>{['Invoice', 'Date', 'Plan', 'Seats', 'Period', 'Total', 'Status', ''].map(h => <th key={h} style={{ padding: '8px 10px', borderBottom: `1px solid ${C.line}` }}>{h}</th>)}</tr></thead>
            <tbody>{inv.map(i => <tr key={i.id}>
              <td style={{ padding: '10px', borderBottom: `1px solid ${C.line}`, fontWeight: 700 }}>{i.number}</td><td style={{ padding: '10px', borderBottom: `1px solid ${C.line}` }}>{date(i.createdAt)}</td>
              <td style={{ padding: '10px', borderBottom: `1px solid ${C.line}` }}>{i.planName}</td><td style={{ padding: '10px', borderBottom: `1px solid ${C.line}` }}>{i.seats}</td>
              <td style={{ padding: '10px', borderBottom: `1px solid ${C.line}`, whiteSpace: 'nowrap' }}>{date(i.periodStart)} – {date(i.periodEnd)}</td>
              <td style={{ padding: '10px', borderBottom: `1px solid ${C.line}`, fontWeight: 700 }}>{inr(i.totalPaise)}</td><td style={{ padding: '10px', borderBottom: `1px solid ${C.line}` }}>{chip(i.status)}</td>
              <td style={{ padding: '10px', borderBottom: `1px solid ${C.line}`, whiteSpace: 'nowrap' }}><button style={{ ...btn(), padding: '5px 10px' }} onClick={() => view(i)}>View / print</button>{i.status === 'issued' && <button style={{ ...btn(), padding: '5px 10px', marginLeft: 6, color: C.red }} onClick={() => cancel(i)}>Cancel</button>}</td></tr>)}</tbody></table></div>)}
        <div style={{ fontSize: 12.5, color: C.soft, marginTop: 10 }}>To save an invoice as PDF, open it and choose Print, then “Save as PDF”.</div>
      </div>
    </Page>
  );
}

/* ═══════════════════════ 22. Usage Analytics ═══════════════════════ */
function Bars({ data, label, color }: { data: { date: string; n: number }[]; label: string; color: string }) {
  const max = Math.max(1, ...data.map(d => d.n));
  return (
    <div style={{ ...card, padding: 18 }}><div style={{ fontWeight: 800, marginBottom: 8 }}>{label}</div>
      <svg viewBox="0 0 760 150" style={{ width: '100%', height: 'auto' }} role="img" aria-label={label}>
        {data.map((x, i) => { const w = 760 / data.length; const h = (x.n / max) * 120; return <rect key={x.date} x={i * w + 1} y={130 - h} width={Math.max(2, w - 3)} height={h} fill={color} rx={2}><title>{`${x.date}: ${x.n}`}</title></rect>; })}
        <line x1="0" x2="760" y1="130" y2="130" stroke={C.line} /><text x="0" y="146" fontSize="11" fill={C.soft}>{data[0]?.date.slice(5)}</text><text x="760" y="146" fontSize="11" textAnchor="end" fill={C.soft}>{data[data.length - 1]?.date.slice(5)}</text></svg></div>
  );
}
export function UsageAnalyticsScreen() {
  const [days, setDays] = useState(30); const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [denied, setDenied] = useState(false);
  const load = useCallback(async () => { setErr(''); const r = await api.billUsage(days); if (r?.error?.code === 'FORBIDDEN') return setDenied(true); if (r?.data) setD(r.data); else setErr(errMsg(r, 'Could not load usage.')); }, [days]);
  useEffect(() => { load(); }, [load]);
  const gb = useMemo(() => d ? d.storage.bytes / (1024 ** 3) : 0, [d]);
  if (denied) return <Denied title="Usage Analytics" />;
  const over = d?.seats.purchased != null && d.seats.used > d.seats.purchased;
  return (
    <Page title="Usage Analytics" subtitle="What your workspace actually uses, compared with your plan." right={<select style={{ ...input, width: 'auto', fontWeight: 600 }} value={days} onChange={e => setDays(Number(e.target.value))}>{[7, 14, 30, 90].map(n => <option key={n} value={n}>Last {n} days</option>)}</select>}>
      {err && <div style={{ marginBottom: 14 }}><Banner text={err} onRetry={load} /></div>}
      {!d ? !err && <div style={{ ...card, padding: 30, color: C.soft }}>Loading…</div> : <>
        {!d.plan && <div style={{ marginBottom: 14 }}><Banner tone="info" text="You do not have a paid plan yet. Limits will show here once you subscribe." /></div>}
        {over && <div style={{ marginBottom: 14 }}><Banner tone="info" text={`You have ${d.seats.used} active users but ${d.seats.purchased} seats. Buy more seats at the next renewal.`} /></div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 14, marginBottom: 16 }}>
          <Stat label="Seats in use" value={d.seats.purchased != null ? `${d.seats.used} / ${d.seats.purchased}` : d.seats.used} fg={over ? C.red : C.brand} sub={d.seats.purchased != null ? 'active users / seats bought' : 'active users'} />
          <Stat label="Storage" value={gb < 0.1 ? `${(d.storage.bytes / (1024 ** 2)).toFixed(1)} MB` : `${gb.toFixed(2)} GB`} fg={C.blue} sub={d.storage.limitGb ? `of ${n0(d.storage.limitGb)} GB · ${d.storage.files} files` : `${d.storage.files} files`} />
          <Stat label="Messages" value={n0(d.totals.messages)} fg={C.green} sub={`last ${d.days} days`} />
          <Stat label="People who posted" value={n0(d.totals.activeSenders)} fg={C.orange} sub={`last ${d.days} days`} />
          <Stat label="AI uses" value={n0(d.totals.aiUses)} fg={C.brand} sub={d.plan?.aiDailyCap ? `plan allows ${n0(d.plan.aiDailyCap)} per day` : `last ${d.days} days`} />
          <Stat label="Meetings" value={n0(d.totals.meetings)} fg={C.grey} sub={`created, last ${d.days} days`} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))', gap: 16 }}>
          <Bars data={d.messagesByDay} label="Messages per day" color={C.green} /><Bars data={d.aiByDay} label="AI uses per day" color={C.brand} />
        </div>
        <div style={{ fontSize: 12.5, color: C.soft, marginTop: 10 }}>Days follow India time. Storage counts files that have not been deleted. Limits are shown for information; they are not blocked automatically.</div>
      </>}
    </Page>
  );
}
