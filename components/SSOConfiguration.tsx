'use client';

import { useMemo, useState } from 'react';

type Protocol = 'SAML 2.0' | 'OpenID Connect';
type FormState = { issuer: string; loginUrl: string; clientId: string; secret: string; certificate: string; domain: string };

const empty: FormState = { issuer: '', loginUrl: '', clientId: '', secret: '', certificate: '', domain: '' };
const field = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50';

function TextField({label,value,onChange,placeholder,type='text',hint}:{label:string;value:string;onChange:(v:string)=>void;placeholder:string;type?:string;hint?:string}) {
  return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span><input className={field} type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>{hint&&<span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}</label>;
}

export default function SSOConfiguration() {
  const [protocol,setProtocol]=useState<Protocol>('SAML 2.0');
  const [provider,setProvider]=useState('Microsoft Entra ID');
  const [form,setForm]=useState<FormState>(empty);
  const [enabled,setEnabled]=useState(false);
  const [enforce,setEnforce]=useState(false);
  const [jit,setJit]=useState(true);
  const [domains,setDomains]=useState('deemona.com');
  const [tab,setTab]=useState<'connection'|'policies'>('connection');
  const [message,setMessage]=useState('');
  const [showSecret,setShowSecret]=useState(false);
  const [copied,setCopied]=useState('');
  const [testState,setTestState]=useState<'idle'|'tested'>('idle');

  const callback = protocol==='SAML 2.0' ? 'https://teams.deemona.com/api/auth/sso/saml/callback' : 'https://teams.deemona.com/api/auth/sso/oidc/callback';
  const entity = 'https://teams.deemona.com/sso/saml';
  const completion = useMemo(()=>protocol==='SAML 2.0'?[form.issuer,form.loginUrl,form.certificate]:[form.issuer,form.clientId,form.secret],[form,protocol]).filter(Boolean).length;

  const update=(key:keyof FormState,value:string)=>setForm(old=>({...old,[key]:value}));
  const copy=async(value:string,label:string)=>{try{await navigator.clipboard.writeText(value);setCopied(label);window.setTimeout(()=>setCopied(''),1600);}catch{setCopied('Clipboard access unavailable');}};
  const save=()=>setMessage('Draft saved in this screen only. The SSO backend API is not yet available, so no identity-provider settings have been persisted.');
  const test=()=>{setTestState('tested');setMessage('Configuration validation is a UI preview. A live identity-provider test requires the SSO backend integration.');};

  return <main className="min-h-screen bg-[#f6f7fb] text-slate-900">
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur"><div className="mx-auto flex h-[68px] max-w-[1500px] items-center justify-between px-4 sm:px-7">
      <a href="/home" className="flex items-center gap-3 no-underline"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-black text-white shadow-md shadow-indigo-200">D</span><span><b className="block text-sm text-slate-900">Deemona Teams</b><small className="text-[11px] font-medium tracking-wide text-slate-400">ENTERPRISE CONSOLE</small></span></a>
      <div className="flex items-center gap-3"><span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 sm:inline">Workspace administrator</span><span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">AD</span></div>
    </div></header>
    <div className="mx-auto grid max-w-[1500px] gap-6 px-4 py-7 sm:px-7 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <p className="px-3 py-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Administration</p>
        <p className="px-3 pb-2 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Identity & access</p>
        <a href="/enterprise-console/sso" className="mb-1 flex items-center gap-3 rounded-xl bg-indigo-50 px-3 py-3 text-sm font-semibold text-indigo-700"><span>◈</span> Single sign-on</a>
        <a href="/enterprise-console/departments" className="mb-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 hover:bg-slate-50"><span>▦</span> Departments</a>
        <p className="px-3 pb-2 pt-5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Collaboration</p>
        <a href="/enterprise-console/shared-channels" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 hover:bg-slate-50"><span>↗</span> Shared channels</a>
        <p className="px-3 pb-2 pt-5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Projects</p>
        <a href="/enterprise-console/portfolio" className="mb-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 hover:bg-slate-50"><span>▤</span> Portfolio dashboard</a>
        <a href="/enterprise-console/workload" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 hover:bg-slate-50"><span>◷</span> Workload management</a>
        <div className="mt-7 rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 p-4"><div className="text-xs font-bold text-indigo-900">Enterprise security</div><p className="mt-1 text-xs leading-5 text-slate-600">Configure identity federation and workspace access controls.</p></div>
      </aside>

      <section className="min-w-0">
        <div className="mb-7 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
          <div><div className="mb-3 flex items-center gap-2 text-xs text-slate-400"><span>Enterprise console</span><span>/</span><span>Identity & access</span><span>/</span><b className="text-slate-600">SSO configuration</b></div><span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">◈ Identity management</span><h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-[34px]">Single sign-on</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Connect your identity provider to give employees secure, seamless access to Deemona Teams.</p></div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"><span className={'h-2.5 w-2.5 rounded-full '+(enabled?'bg-emerald-500':'bg-slate-300')}/><div><p className="text-xs font-bold">{enabled?'SSO switched on':'SSO not configured'}</p><p className="text-[11px] text-slate-400">{enabled?'Local preview state':'Complete setup to get started'}</p></div><button aria-label="Toggle SSO" onClick={()=>setEnabled(v=>!v)} className={'relative h-6 w-11 rounded-full transition '+(enabled?'bg-indigo-600':'bg-slate-300')}><span className={'absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all '+(enabled?'left-6':'left-1')}/></button></div>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-lg text-indigo-600">⌘</div><p className="text-2xl font-bold">{protocol}</p><p className="mt-1 text-xs text-slate-500">Authentication protocol</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-lg text-violet-600">◎</div><p className="text-2xl font-bold">{domains.split(',').filter(x=>x.trim()).length}</p><p className="mt-1 text-xs text-slate-500">Allowed email domains</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-600">✓</div><p className="text-2xl font-bold">{completion} / 3</p><p className="mt-1 text-xs text-slate-500">Connection fields completed</p></div>
        </div>

        <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex gap-6 border-b border-slate-100 px-6 pt-5"><button onClick={()=>setTab('connection')} className={'border-b-2 pb-4 text-sm font-semibold '+(tab==='connection'?'border-indigo-600 text-indigo-700':'border-transparent text-slate-400')}>Connection settings</button><button onClick={()=>setTab('policies')} className={'border-b-2 pb-4 text-sm font-semibold '+(tab==='policies'?'border-indigo-600 text-indigo-700':'border-transparent text-slate-400')}>Access policies</button></div>
            {tab==='connection'?<div className="p-6">
              <h2 className="text-base font-bold">Identity provider</h2><p className="mt-1 text-xs text-slate-500">Select the authentication standard and provider used by your organization.</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">{['Microsoft Entra ID','Okta','Google Workspace'].map((name,i)=><button key={name} onClick={()=>setProvider(name)} className={'rounded-xl border p-4 text-left transition '+(provider===name?'border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100':'border-slate-200 hover:border-slate-300')}><div className="mb-3 flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-lg shadow-sm">{['▦','◈','G'][i]}</span><span className={'h-4 w-4 rounded-full border-4 '+(provider===name?'border-indigo-600 bg-white':'border-slate-300')}/></div><b className="text-sm">{name}</b><p className="mt-1 text-xs text-slate-500">Enterprise identity provider</p></button>)}</div>
              <div className="mt-6"><h3 className="text-sm font-bold">Protocol</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><button onClick={()=>setProtocol('SAML 2.0')} className={'rounded-xl border p-4 text-left '+(protocol==='SAML 2.0'?'border-indigo-300 bg-indigo-50':'border-slate-200')}><b className="text-sm">SAML 2.0</b><p className="mt-1 text-xs leading-5 text-slate-500">Recommended for enterprise federation and directory-managed access.</p></button><button onClick={()=>setProtocol('OpenID Connect')} className={'rounded-xl border p-4 text-left '+(protocol==='OpenID Connect'?'border-indigo-300 bg-indigo-50':'border-slate-200')}><b className="text-sm">OpenID Connect</b><p className="mt-1 text-xs leading-5 text-slate-500">Modern sign-in using OAuth 2.0 and OIDC identity claims.</p></button></div></div>
              <div className="mt-7 border-t border-slate-100 pt-6"><h3 className="text-sm font-bold">{protocol==='SAML 2.0'?'SAML connection details':'OpenID Connect details'}</h3><p className="mb-5 mt-1 text-xs text-slate-500">Enter the values supplied by your identity administrator.</p>
                <div className="grid gap-5 md:grid-cols-2"><TextField label="Identity provider issuer" value={form.issuer} onChange={v=>update('issuer',v)} placeholder="https://login.company.com/tenant"/>{protocol==='SAML 2.0'?<TextField label="SSO sign-in URL" value={form.loginUrl} onChange={v=>update('loginUrl',v)} placeholder="https://idp.company.com/saml/sso"/>:<TextField label="Client ID" value={form.clientId} onChange={v=>update('clientId',v)} placeholder="Application client ID"/>}</div>
                {protocol==='SAML 2.0'?<label className="mt-5 block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">X.509 signing certificate</span><textarea className={field+' min-h-32 font-mono text-xs'} value={form.certificate} onChange={e=>update('certificate',e.target.value)} placeholder="-----BEGIN CERTIFICATE-----&#10;Paste your public certificate&#10;-----END CERTIFICATE-----"/><span className="mt-1.5 block text-xs text-slate-500">Use the public signing certificate from your identity provider. Never paste a private key.</span></label>:<div className="mt-5"><TextField label="Client secret" value={form.secret} onChange={v=>update('secret',v)} type={showSecret?'text':'password'} placeholder="Enter client secret"/><button onClick={()=>setShowSecret(v=>!v)} className="mt-2 text-xs font-semibold text-indigo-600">{showSecret?'Hide secret':'Show secret'}</button></div>}
              </div>
              <div className="mt-6 grid gap-4 rounded-xl bg-slate-50 p-4 md:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Service provider entity ID</p><p className="mt-2 break-all font-mono text-xs text-slate-700">{entity}</p><button onClick={()=>void copy(entity,'Entity ID')} className="mt-2 text-xs font-semibold text-indigo-600">{copied==='Entity ID'?'Copied ✓':'Copy value'}</button></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{protocol==='SAML 2.0'?'ACS / callback URL':'Redirect URI'}</p><p className="mt-2 break-all font-mono text-xs text-slate-700">{callback}</p><button onClick={()=>void copy(callback,'Callback URL')} className="mt-2 text-xs font-semibold text-indigo-600">{copied==='Callback URL'?'Copied ✓':'Copy value'}</button></div></div>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><button onClick={test} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Test connection</button><button onClick={save} className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700">Save configuration</button></div>
              {testState==='tested'&&<p className="mt-3 text-xs text-amber-700">Preview only: live connection testing is not wired to the backend.</p>}
            </div>:<div className="space-y-5 p-6"><div><h2 className="text-base font-bold">Sign-in requirements</h2><p className="mt-1 text-xs text-slate-500">Define who can sign in and how new accounts are provisioned.</p></div>
              <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4"><span><b className="block text-sm">Enforce SSO for all members</b><span className="mt-1 block text-xs leading-5 text-slate-500">Require eligible members to authenticate through the configured identity provider.</span></span><input type="checkbox" checked={enforce} onChange={e=>setEnforce(e.target.checked)} className="mt-1 h-4 w-4 accent-indigo-600"/></label>
              <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4"><span><b className="block text-sm">Just-in-time provisioning</b><span className="mt-1 block text-xs leading-5 text-slate-500">Create a member account after their first successful SSO sign-in.</span></span><input type="checkbox" checked={jit} onChange={e=>setJit(e.target.checked)} className="mt-1 h-4 w-4 accent-indigo-600"/></label>
              <TextField label="Allowed email domains" value={domains} onChange={setDomains} placeholder="company.com, subsidiary.com" hint="Separate multiple domains with commas."/>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-800"><b>Recommended:</b> Keep at least one emergency administrator access path and test SSO with a pilot group before enforcing it organization-wide.</div>
              <div className="flex justify-end border-t border-slate-100 pt-5"><button onClick={save} className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Save access policies</button></div>
            </div>}
          </div>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="text-sm font-bold">Setup checklist</h3><div className="mt-4 space-y-4">{[{t:'Choose identity provider',d:true},{t:'Enter connection details',d:completion===3},{t:'Verify callback URL',d:false},{t:'Test with an administrator',d:false}].map((x,i)=><div key={x.t} className="flex items-center gap-3"><span className={'flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold '+(x.d?'bg-emerald-100 text-emerald-700':'bg-slate-100 text-slate-500')}>{x.d?'✓':i+1}</span><span className={'text-xs '+(x.d?'text-slate-700':'text-slate-400')}>{x.t}</span></div>)}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="text-sm font-bold">Implementation status</h3><span className="mt-3 inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">Backend integration pending</span><p className="mt-2 text-xs leading-5 text-slate-500">This screen is a frontend implementation. SSO persistence, metadata exchange, certificate validation and login enforcement require backend endpoints.</p></div>
            <div className="rounded-2xl bg-slate-900 p-5 text-white"><div className="text-sm font-bold">Security best practice</div><p className="mt-2 text-xs leading-5 text-slate-300">Never share private signing keys. Validate certificates and issuer metadata on the server before enabling SSO.</p></div>
          </aside>
        </div>
        {message&&<div role="status" className="mt-5 flex items-start justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-800"><span>{message}</span><button onClick={()=>setMessage('')} className="font-bold">×</button></div>}
        <footer className="mt-9 border-t border-slate-200 pt-5 text-[11px] text-slate-400">Deemona Teams · Enterprise Console · SSO configuration</footer>
      </section>
    </div>
  </main>;
}
