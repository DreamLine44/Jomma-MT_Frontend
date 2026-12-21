import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Activity, ArrowLeftRight, ArrowUpRight, Bell, Check,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardList, Coins, Download, FileText, HandCoins,
  LayoutDashboard, LogOut, Menu, MoreHorizontal, Plus, Search, ShieldCheck,
  SlidersHorizontal, Users, Wallet, X, RefreshCw, AlertTriangle, CheckCircle2, Mail,
  Clock3, Ban, Eye
} from 'lucide-react';
import { api, get, post, patch, download, saveSession, clearSession, cachedUser, createIdempotencyKey, isSecureApiTransport } from './lib/api';
import { getLocale, LanguageToggle, Localized, useI18n } from './lib/i18n.jsx';

const money = (minor, currency='GMD') => new Intl.NumberFormat(getLocale(), { style:'currency', currency, maximumFractionDigits:2 }).format((Number(minor)||0)/100);
const date = value => value ? new Date(value).toLocaleDateString(getLocale(),{day:'2-digit',month:'short',year:'numeric'}) : '—';
const shortId = value => value ? String(value).slice(-7).toUpperCase() : '—';
const permissions = ['USERS_READ','USERS_WRITE','WALLETS_READ','WALLETS_FUND','WALLETS_ADJUST','TRANSFERS_READ','TRANSFERS_CREATE','TRANSFERS_APPROVE','TRANSFERS_ASSIGN','TRANSFERS_OVERRIDE_PRICING','TRANSFERS_CANCEL','LEDGER_READ','AUDIT_READ','RATES_READ','RATES_WRITE'];

function Icon({ icon:IconComp, size=18 }) { return <IconComp size={size} strokeWidth={1.8} />; }
function Badge({ value }) {
  const { t } = useI18n();
  const key = String(value||'').toUpperCase();
  const tone = ['PAID','CONFIRMED','ACTIVE','APPROVED'].includes(key) ? 'green' : ['PENDING','PENDING_APPROVAL','PENDING_CONFIRMATION','ASSIGNED','PROCESSING','ON_HOLD','DISPUTED'].includes(key) ? 'amber' : ['REJECTED','CANCELLED','SUSPENDED','DISABLED'].includes(key) ? 'red' : 'neutral';
  return <Localized><span className={`badge ${tone}`}><i />{t(key.replaceAll('_',' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()) || 'Unknown')}</span></Localized>;
}
function Button({ children, variant='primary', size='', onClick, disabled=false, type='button', icon:IconComp }) { return <button type={type} disabled={disabled} onClick={onClick} className={`btn ${variant} ${size}`}>{IconComp && <Icon icon={IconComp} size={16}/ >}{children}</button>; }
function Field({ label, children, hint }) { return <Localized><label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label></Localized>; }
function Modal({ title, subtitle, onClose, children, wide=false }) {
  const dialogRef=useRef(null); const closeRef=useRef(onClose); const titleId=useId();
  useEffect(()=>{closeRef.current=onClose;},[onClose]);
  useEffect(()=>{
    const previous=document.activeElement;
    const dialog=dialogRef.current;
    const focusable=()=>Array.from(dialog?.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')||[]);
    focusable()[0]?.focus();
    const handleKeyDown=event=>{
      if(event.key==='Escape'){event.preventDefault();closeRef.current();return;}
      if(event.key!=='Tab')return;
      const items=focusable();if(!items.length)return;
      if(event.shiftKey&&document.activeElement===items[0]){event.preventDefault();items[items.length-1].focus();}
      else if(!event.shiftKey&&document.activeElement===items[items.length-1]){event.preventDefault();items[0].focus();}
    };
    document.addEventListener('keydown',handleKeyDown);
    return()=>{document.removeEventListener('keydown',handleKeyDown);previous?.focus?.();};
  },[]);
  return <Localized><div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section ref={dialogRef} className={`modal ${wide?'wide':''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}><header><div><h2 id={titleId}>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={19}/></button></header>{children}</section></div></Localized>;
}
function InvitationCreatedDialog({invitation,onClose}) {
  const [copied,setCopied]=useState(false);const [error,setError]=useState('');
  const expires=new Intl.DateTimeFormat(getLocale(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(invitation.invitationExpiresAt));
  const copyLink=async()=>{try{if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(invitation.url);setCopied(true);setError('');}catch{setCopied(false);setError('Unable to copy link. Select and copy the invitation link above.');}};
  return <Localized><Modal title="Invitation ready" subtitle="Share this one-time link securely. The member will choose their own password." onClose={onClose}>
    <div className="info-note"><ShieldCheck size={16}/> This member is pending until they accept the invitation.</div>
    <div className="invitation-recipient"><b>{invitation.name}</b><span>{invitation.email} · {roleLabel(invitation.role)}</span></div>
    <Field label="Invitation link"><input readOnly value={invitation.invitationUrl||invitation.url} onFocus={event=>event.currentTarget.select()}/></Field>
    <p className="field-note">Invitation expires: {expires}</p>
    {error&&<div className="error-box"><AlertTriangle size={16}/>{error}</div>}
    <div className="modal-actions"><Button variant="secondary" onClick={copyLink}>{copied?'Copied!':'Copy invite link'}</Button><Button onClick={onClose}>Done</Button></div>
  </Modal></Localized>;
}
function Empty({ title='Nothing to show yet', text='Records will appear here when they become available.' }) { return <Localized><div className="empty"><div className="empty-icon"><ClipboardList size={22}/></div><b>{title}</b><p>{text}</p></div></Localized>; }
function Table({ columns, rows, renderRow, empty, pagination, onPageChange }) {
  const total=Number(pagination?.total)||0;
  const limit=Number(pagination?.limit)||rows.length||25;
  const page=Number(pagination?.page)||1;
  const pages=Math.max(1,Math.ceil(total/limit));
  return <Localized><><div className="table-wrap"><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.length ? rows.map(renderRow) : <tr><td colSpan={columns.length}><Empty {...empty}/></td></tr>}</tbody></table></div>{onPageChange&&total>limit&&<div className="pagination-bar"><span>Showing {(page-1)*limit+1}–{Math.min(page*limit,total)} of {total}</span><div><Button variant="secondary" size="small" disabled={page<=1} onClick={()=>onPageChange(page-1)}>Previous</Button><span>Page {page} of {pages}</span><Button variant="secondary" size="small" disabled={page>=pages} onClick={()=>onPageChange(page+1)}>Next</Button></div></div>}</></Localized>;
}

function Login({ onLogin, initialInviteToken = '' }) {
  const [form,setForm]=useState({email:'',password:''}); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const [mode,setMode]=useState(initialInviteToken?'invite-accept':'login'); const [resetEmail,setResetEmail]=useState(''); const [resetToken,setResetToken]=useState(''); const [newPassword,setNewPassword]=useState(''); const [confirmPassword,setConfirmPassword]=useState(''); const [inviteToken,setInviteToken]=useState(initialInviteToken);
  const [notice,setNotice]=useState(''); const secureTransport=isSecureApiTransport();
  const submit=async e=>{e.preventDefault();setBusy(true);setError('');try{const r=await api('/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});saveSession(r.data);onLogin(r.data.user);}catch(err){setError(['NON_JSON_SERVER_ERROR','API_PROXY_UNAVAILABLE'].includes(err.code)?err.message:err.status>=500?`${err.message} Reference ID: ${err.requestId||'not provided'}. Check the backend API log at the time of this request.`:err.message);}finally{setBusy(false);}};
  const acceptInvite=async e=>{e.preventDefault();setBusy(true);setError('');setNotice('');try{if(newPassword!==confirmPassword)throw new Error('New password values do not match.');if(new TextEncoder().encode(newPassword).length>72)throw new Error('Password must be no more than 72 UTF-8 bytes.');const r=await post('/auth/invitations/accept',{token:inviteToken,newPassword});clearSession();window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}`);setInviteToken('');setNewPassword('');setConfirmPassword('');setForm(previous=>({...previous,email:r.data?.email||previous.email,password:''}));setMode('login');setNotice(r.message||'Invitation accepted. You can now sign in.');}catch(err){setError(err.message);}finally{setBusy(false);}};
  const requestReset=async e=>{e.preventDefault();setBusy(true);setError('');setNotice('');try{const r=await api('/auth/password-reset/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:resetEmail})});setNotice(r.message||'If an active account exists, reset instructions have been sent.');if(r.data?.resetToken)setResetToken(r.data.resetToken);setMode(r.data?.resetToken?'reset-confirm':'reset-confirm');}catch(err){setError(err.message);}finally{setBusy(false);}};
  const confirmReset=async e=>{e.preventDefault();setBusy(true);setError('');try{const r=await api('/auth/password-reset/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:resetToken,newPassword})});setNotice(r.message||'Password reset successfully.');setMode('login');setResetToken('');setNewPassword('');}catch(err){setError(err.message);}finally{setBusy(false);}};
  return <Localized><main className="auth-shell">
    <section className="auth-layout">
      <aside className="auth-showcase">
        <div className="auth-brand"><div className="brand-mark">J</div><span>Jomma<span className="brand-light">-MT</span></span></div>
        <div className="auth-showcase-copy">
          <span className="auth-showcase-label">OPERATIONS CONTROL CENTER</span>
          <h2>Every transfer.<br/>Every movement.<br/><em>Clearly accounted for.</em></h2>
          <p>Secure workspace for transfer operations, agent wallet management and financial review.</p>
          <div className="auth-feature-row"><span><ShieldCheck size={18}/> Access controlled</span><span><Activity size={18}/> Activity traceable</span></div>
        </div>
      </aside>
      <div className="auth-panel">
        <div className="auth-language-row"><LanguageToggle/></div>
        {!secureTransport&&<div className="security-warning" role="alert"><ShieldCheck size={18}/><span>This page is using an insecure HTTP connection. Sign-in and API requests are disabled so credentials are not sent over the network. Open this site using trusted HTTPS, or use localhost on this computer.</span></div>}
        {mode==='invite-accept'&&<>
          <div className="auth-kicker">TEAM INVITATION</div><h1>Set up your account.</h1><p className="muted">Choose a password to accept your invitation and activate your account.</p>
          <form onSubmit={acceptInvite} className="auth-form"><Field label="New password"><input autoComplete="new-password" type="password" minLength={12} maxLength={72} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></Field><Field label="Confirm new password"><input autoComplete="new-password" type="password" minLength={12} maxLength={72} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></Field>{error&&<div className="error-box"><AlertTriangle size={18}/><span>{error}</span></div>}<Button type="submit" disabled={busy||!secureTransport}>{busy?'Accepting invitation…':'Accept invitation'}</Button></form>
        </>}
        {mode==='login'&&<>
          <div className="auth-kicker">AUTHORIZED WORKSPACE</div><h1>Welcome back.</h1><p className="muted">Sign in to manage transfers, agent wallets and financial records.</p>
          <form onSubmit={submit} className="auth-form">
            <Field label="Email address"><input autoComplete="username" type="email" placeholder="name@company.com" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></Field>
            <Field label="Password"><input autoComplete="current-password" type="password" placeholder="Enter your password" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></Field>
            {error&&<div className="error-box"><AlertTriangle size={18}/><span>{error}</span></div>}
            <Button type="submit" disabled={busy||!secureTransport}>{busy?'Signing in…':'Sign in securely'}</Button>
            <button type="button" className="text-link auth-reset-link" onClick={()=>{setError('');setNotice('');setResetEmail(form.email);setMode('reset-request');}}>Forgot password?</button>
          </form>
        </>}
        {mode==='reset-request'&&<>
          <div className="auth-kicker">ACCOUNT RECOVERY</div><h1>Reset password.</h1><p className="muted">Enter your account email. Reset instructions will be sent if the account is active.</p>
          <form onSubmit={requestReset} className="auth-form"><Field label="Email address"><input autoComplete="email" type="email" required value={resetEmail} onChange={e=>setResetEmail(e.target.value)}/></Field>{error&&<div className="error-box"><AlertTriangle size={18}/>{error}</div>}<Button type="submit" disabled={busy||!secureTransport}>{busy?'Requesting…':'Send reset instructions'}</Button><button type="button" className="text-link auth-reset-link" onClick={()=>setMode('login')}>Back to sign in</button></form>
        </>}
        {mode==='reset-confirm'&&<>
          <div className="auth-kicker">ACCOUNT RECOVERY</div><h1>Choose a new password.</h1><p className="muted">Enter the reset token delivered to you and a new password.</p>
          {notice&&<div className="info-note">{notice}</div>}
          <form onSubmit={confirmReset} className="auth-form"><Field label="Reset token"><input required value={resetToken} onChange={e=>setResetToken(e.target.value)}/></Field><Field label="New password"><input autoComplete="new-password" type="password" minLength={12} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></Field>{error&&<div className="error-box"><AlertTriangle size={18}/>{error}</div>}<Button type="submit" disabled={busy||!secureTransport}>{busy?'Resetting…':'Reset password'}</Button><button type="button" className="text-link auth-reset-link" onClick={()=>setMode('login')}>Back to sign in</button></form>
        </>}
        {notice&&mode==='login'&&<div className="info-note">{notice}</div>}
        <div className="auth-foot"><ShieldCheck size={16}/> Protected access · Authorized users only</div>
      </div>
    </section>
    <div className="auth-bottom">Jomma-MT <span>•</span> Remittance operations with accountability.</div>
  </main></Localized>;
}

export default function App() {
  const [inviteToken]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('invite')||'');
  const [user,setUser]=useState(()=>inviteToken?null:cachedUser()); const [booting,setBooting]=useState(()=>!inviteToken&&!!sessionStorage.getItem('jm_access')); const [page,setPage]=useState('Overview'); const [mobileOpen,setMobileOpen]=useState(false); const [toast,setToast]=useState('');
  useEffect(()=>{const expired=()=>{setUser(null);setToast('Your session expired. Please sign in again.');};window.addEventListener('jm:session-expired',expired);return()=>window.removeEventListener('jm:session-expired',expired);},[]);
  useEffect(()=>{if(inviteToken){setUser(null);setBooting(false);return;}let alive=true;const init=async()=>{if(!sessionStorage.getItem('jm_access')){setBooting(false);return;}try{const r=await get('/auth/me');if(alive){setUser(r.data);sessionStorage.setItem('jm_user',JSON.stringify(r.data));}}catch(error){if(error.status===401||['INVALID_REFRESH_TOKEN','INVALID_TOKEN'].includes(error.code)){clearSession();if(alive)setUser(null);}else if(alive){setToast(error.status>=500?`${error.message} Reference ID: ${error.requestId||'not provided'}.`:error.message);}}finally{if(alive)setBooting(false);}};init();return()=>{alive=false};},[inviteToken]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(t);},[toast]);
  const logout=async()=>{try{await api('/auth/logout',{method:'POST'});}catch{ /* local logout remains authoritative when server logout fails. */ }clearSession();setUser(null);setPage('Overview');};
  if(booting)return <Localized><div className="loading-screen"><div className="brand-mark">J</div><span>Preparing your workspace…</span></div></Localized>;
  if(!user)return <Login onLogin={setUser} initialInviteToken={inviteToken}/>;
  const passwordChanged=()=>{clearSession();setUser(null);setPage('Overview');setToast('Password changed. Please sign in again.')};
  return <Workspace user={user} page={page} setPage={setPage} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onLogout={logout} onPasswordChanged={passwordChanged} notify={setToast} toast={toast}/>;
}

function Workspace({user,page,setPage,mobileOpen,setMobileOpen,onLogout,onPasswordChanged,notify,toast}) {
  const { t } = useI18n();
  const role=user.role; const isAdmin=['SUPER_ADMIN','ADMIN'].includes(role); const isSuper=role==='SUPER_ADMIN'; const isAgent=role==='AGENT'; const isCustomer=role==='CUSTOMER'; const can=useCallback(p=>isSuper||(Array.isArray(user.permissions)&&user.permissions.includes(p)),[isSuper,user.permissions]);
  const [data,setData]=useState({transfers:[],receipts:[],wallets:[],fundings:[],users:[],activeAgents:[],payments:[],rates:[],ledger:[],notifications:[],audit:[],summary:[],transferStats:null});
  const [pagination,setPagination]=useState({}); const [pageNumbers,setPageNumbers]=useState({});
  const [sidebarCollapsed,setSidebarCollapsed]=useState(false);
  const [profileMenuOpen,setProfileMenuOpen]=useState(false);
  const profileMenuRef=useRef(null);
  const [loading,setLoading]=useState(true); const [pendingKeys,setPendingKeys]=useState(new Set()); const [loadErrors,setLoadErrors]=useState([]); const [search,setSearch]=useState(''); const [filterQuery,setFilterQuery]=useState(''); const [modal,setModal]=useState(''); const [selected,setSelected]=useState(null); const [refreshKey,setRefreshKey]=useState(0); const [busy,setBusy]=useState(false); const requestSequence=useRef(0);
  const pageNumbersRef=useRef(pageNumbers); pageNumbersRef.current=pageNumbers;
  const filterQueryRef=useRef(filterQuery); filterQueryRef.current=filterQuery;
  const previousQueryState=useRef({pageNumbers,filterQuery});
  useEffect(()=>{
    const closeProfileMenu=event=>{
      if(event.type==='keydown'&&event.key==='Escape'){setProfileMenuOpen(false);return;}
      if(event.type==='pointerdown'&&!profileMenuRef.current?.contains(event.target))setProfileMenuOpen(false);
    };
    document.addEventListener('pointerdown',closeProfileMenu);
    document.addEventListener('keydown',closeProfileMenu);
    return()=>{document.removeEventListener('pointerdown',closeProfileMenu);document.removeEventListener('keydown',closeProfileMenu);};
  },[]);
  const refresh=useCallback(async({keys}={})=>{
    const jobs=[['notifications','/notifications',false]];
    if(isAdmin){
      if(can('WALLETS_READ'))jobs.push(['fundings','/wallets/fundings',true],['summary','/wallets/summary',false]);
      if(can('TRANSFERS_READ'))jobs.push(['transfers','/transfers',true],['payments','/payments',true],['transferStats','/transfers/summary',false]);
      if(can('USERS_READ'))jobs.push(['users','/users',true],['activeAgents','/users?role=AGENT&status=ACTIVE&limit=1',false]);
      if(can('RATES_READ'))jobs.push(['rates','/rates',true]);
      if(can('LEDGER_READ'))jobs.push(['ledger','/ledger',true]);
      if(can('AUDIT_READ'))jobs.push(['audit','/audit-logs',true]);
    }
    if(isAgent)jobs.push(['fundings','/wallets/fundings',true],['transfers','/transfers',true],['transferStats','/transfers/summary',false],['wallets','/wallets/mine',false],['payments','/payments/mine',true],['ledger','/ledger/mine',true]);
    if(isCustomer)jobs.push(['transfers','/transfers',true],['receipts','/transfers/my/receipts',true],['transferStats','/transfers/summary',false]);
    const selectedJobs=keys?jobs.filter(([key])=>keys.includes(key)):jobs;
    if(!selectedJobs.length)return;
    const requestId=++requestSequence.current;
    if(!keys)setLoading(true);
    if(keys)setLoadErrors(previous=>previous.filter(error=>!keys.includes(error.key)));
    else setLoadErrors([]);
    setPendingKeys(new Set(selectedJobs.map(([key])=>key)));
    const errors=[];
    await Promise.all(selectedJobs.map(async([key,path,paged])=>{
      try{
        const params=new URLSearchParams();
        if(paged){params.set('page',String(pageNumbersRef.current[key]||1));params.set('limit','25');}
        if(['transfers','receipts'].includes(key)&&filterQueryRef.current)params.set('q',filterQueryRef.current);
        const url=params.size?`${path}?${params.toString()}`:path;
        const response=await get(url); const payload=response.data;
        if(key==='transferStats'){
          if(!payload||!Number.isSafeInteger(payload.total)||!payload.byStatus||typeof payload.byStatus!=='object')throw new Error('The API returned an unexpected transfer summary.');
          if(requestId===requestSequence.current)setData(previous=>({...previous,transferStats:payload}));
          return;
        }
        const rows=Array.isArray(payload)?payload:Array.isArray(payload?.items)?payload.items:Array.isArray(payload?.wallets)?payload.wallets:null;
        if(!rows)throw new Error('The API returned an unexpected response shape.');
        if(requestId===requestSequence.current){
          setData(previous=>({...previous,[key]:rows}));
          setPagination(previous=>({...previous,[key]:response.pagination||{page:1,limit:Math.max(rows.length,25),total:rows.length}}));
        }
      }catch(error){
        const loadError={key,path,message:error.message,requestId:error.requestId};
        errors.push(loadError);
      }finally{
        if(requestId===requestSequence.current){
          setPendingKeys(previous=>{const next=new Set(previous);next.delete(key);return next;});
        }
      }
    }));
    if(requestId===requestSequence.current){
      setLoadErrors(previous=>keys?[...previous.filter(error=>!keys.includes(error.key)),...errors]:errors);
      if(!keys)setLoading(false);
    }
  },[isAdmin,isAgent,isCustomer,can]);
  useEffect(()=>{const timer=window.setTimeout(()=>setFilterQuery(search.trim()),300);return()=>window.clearTimeout(timer);},[search]);
  const changePage=(key,nextPage)=>setPageNumbers(previous=>({...previous,[key]:nextPage}));
  const updateTransferSearch=value=>{setSearch(value);setPageNumbers(previous=>({...previous,transfers:1,receipts:1}));};
  useEffect(()=>{refresh();},[refresh,refreshKey]);
  useEffect(()=>{
    const previous=previousQueryState.current;
    const changedKeys=Object.keys(pageNumbers).filter(key=>pageNumbers[key]!==previous.pageNumbers[key]);
    if(filterQuery!==previous.filterQuery&&['SUPER_ADMIN','ADMIN','AGENT','CUSTOMER'].includes(role))changedKeys.push('transfers',...(isCustomer?['receipts']:[]));
    previousQueryState.current={pageNumbers,filterQuery};
    const authorizedKeys=new Set(isAdmin?['fundings','summary','transfers','payments','users','activeAgents','rates','ledger','audit','transferStats']:isAgent?['fundings','transfers','transferStats','wallets','payments','ledger']:isCustomer?['transfers','receipts','transferStats']:[]);
    const keys=[...new Set(changedKeys)].filter(key=>authorizedKeys.has(key));
    if(keys.length)refresh({keys});
  },[pageNumbers,filterQuery,role,isAdmin,isAgent,isCustomer,refresh]);
  const run=async(fn,{resetPages=[]}={})=>{setBusy(true);try{const result=await fn();if(resetPages.length){const next={...pageNumbersRef.current};resetPages.forEach(key=>{next[key]=1;});pageNumbersRef.current=next;setPageNumbers(next);previousQueryState.current={...previousQueryState.current,pageNumbers:next};}await refresh();setModal('');setSelected(null);notify('Changes saved successfully.');return result;}catch(e){notify(e.message);return null;}finally{setBusy(false);}};
  const showInvitation=invitation=>{const url=`${window.location.origin}/#invite=${encodeURIComponent(invitation.invitationToken)}`;setSelected({...invitation,url,invitationUrl:url});setModal('invitation-created');};
  const resendInvitation=async member=>{const response=await run(()=>post(`/users/${member._id}/invitation`));if(response?.data)showInvitation(response.data);};
  const nav=[{group:'WORKSPACE',items:[['Overview',LayoutDashboard],...(isCustomer?[['Transfers',ArrowLeftRight],['My Receipts',FileText]]:isAgent?[['Transfers',ArrowLeftRight],['My Wallet',Wallet],['Funding',HandCoins],['Payouts',ArrowUpRight]]:[...(can('TRANSFERS_READ')?[['Transfers',ArrowLeftRight],['Payments',ArrowUpRight]]:[]),...(can('WALLETS_READ')?[['Wallets',Wallet],['Funding',HandCoins]]:[])])]},...(isAdmin?[{group:'MANAGEMENT',items:[...(can('USERS_READ')?[['Team & Access',Users]]:[]),...(can('RATES_READ')?[['Exchange Rates',Coins]]:[]),...(can('LEDGER_READ')?[['Ledger',ClipboardList]]:[]),...(can('AUDIT_READ')?[['Audit Trail',ShieldCheck]]:[])]}]:[]),{group:'PERSONAL',items:[['Notifications',Bell],['Account Security',ShieldCheck]]}];
  const allowedPages=nav.flatMap(g=>g.items.map(i=>i[0]));const activePage=allowedPages.includes(page)?page:'Overview';
  const unread=data.notifications.filter(n=>!n.readAt).length;
  const heading=activePage==='Overview'?'Overview':activePage;
  return <Localized><div className="app-shell">
    <aside className={`sidebar ${mobileOpen?'open':''} ${sidebarCollapsed?'collapsed':''}`}>
      <div className="side-brand"><div className="brand-mark">J</div><div><b>Jomma<span>-MT</span></b><small>TRANSFER MANAGEMENT</small></div><button className="sidebar-collapse-toggle icon-btn" aria-label={sidebarCollapsed?t('Expand navigation'):t('Collapse navigation')} aria-expanded={!sidebarCollapsed} onClick={()=>setSidebarCollapsed(collapsed=>!collapsed)}>{sidebarCollapsed?<ChevronRight size={19}/>:<ChevronLeft size={19}/>}</button><button className="mobile-close icon-btn" aria-label={t('Close navigation')} onClick={()=>setMobileOpen(false)}><X/></button></div>
      <div className="workspace-label"><span className="workspace-dot"/> OPERATIONS WORKSPACE</div>
      <nav aria-label={t('Workspace navigation')}>{nav.map(group=><div className="nav-group" key={group.group}><div className="nav-caption">{group.group}</div>{group.items.map(([label,IconComp])=><button key={label} title={sidebarCollapsed?t(label):undefined} className={`nav-item ${activePage===label?'active':''}`} onClick={()=>{setPage(label);setMobileOpen(false);}}><Icon icon={IconComp}/><span>{label}</span>{label==='Notifications'&&unread>0&&<em>{unread}</em>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="support-card"><div className="support-icon"><CircleHelp size={17}/></div><b>Need assistance?</b><p>Contact your system administrator for account or access support.</p></div><div className="side-user"><div className="avatar">{(user.name||'U').slice(0,1).toUpperCase()}</div><div className="side-user-meta"><b>{user.name}</b><small>{roleLabel(role)}</small></div><button className="icon-btn logout-icon" title="Sign out" onClick={onLogout}><LogOut size={17}/></button></div></div>
    </aside>
    {mobileOpen&&<div className="mobile-scrim" onClick={()=>setMobileOpen(false)}/>}
    <main className={`main-area ${sidebarCollapsed?'sidebar-collapsed':''}`}><header className="topbar"><div className="top-left"><button className="sidebar-toggle icon-btn" aria-label={mobileOpen?t('Close navigation'):t('Open navigation')} aria-expanded={mobileOpen} onClick={()=>setMobileOpen(open=>!open)}><Menu/></button><div className="breadcrumbs">Workspace <span>/</span> <b>{heading}</b></div></div>    <div className="top-actions"><LanguageToggle/><div className="secure-pill"><ShieldCheck size={14}/> Secure workspace</div><button className="icon-btn notification-btn" onClick={()=>setPage('Notifications')} title="Notifications"><Bell size={19}/>{unread>0&&<i/>}</button><div className="top-divider"/><div className="profile-menu" ref={profileMenuRef}><button className="top-profile" aria-label={t('Account menu')} aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={()=>setProfileMenuOpen(open=>!open)}><div className="avatar small">{(user.name||'U').slice(0,1).toUpperCase()}</div><div><b>{user.name}</b><small>{roleLabel(role)}</small></div><ChevronDown size={15}/></button>{profileMenuOpen&&<div className="profile-menu-items" role="menu"><button role="menuitem" onClick={()=>{setPage('Account Security');setProfileMenuOpen(false);}}><ShieldCheck size={16}/> Account security</button><button role="menuitem" onClick={()=>{setProfileMenuOpen(false);onLogout();}}><LogOut size={16}/> Sign out</button></div>}</div></div></header>
      <div className="content-area"><div className="page-heading"><div><div className="eyebrow">{activePage==='Overview'?'GOOD TO SEE YOU':`JOMMA-MT / ${activePage.toUpperCase()}`}</div><h1>{activePage==='Overview'?`Good ${new Date().getHours()<12?'morning':new Date().getHours()<18?'afternoon':'evening'}, ${firstName(user.name)}.`:activePage}</h1><p>{pageDescription(activePage,role)}</p></div><div className="heading-actions"><Button variant="secondary" size="small" icon={RefreshCw} onClick={()=>setRefreshKey(k=>k+1)}>Refresh</Button>{activePage==='Transfers'&&(isCustomer||isAgent||(isAdmin&&can('TRANSFERS_CREATE')))&&<Button size="small" icon={Plus} onClick={()=>setModal('transfer')}>New transfer</Button>}</div></div>
      {loadErrors.length>0&&<div className="load-error" role="alert"><div><b>Some workspace information could not be loaded.</b><p>{loadErrors.map(error=>`${error.path}: ${error.message}${error.requestId?` (Reference ID: ${error.requestId})`:''}`).join(' · ')}</p></div><Button variant="secondary" size="small" onClick={()=>setRefreshKey(k=>k+1)}>Try again</Button></div>}
      {loading?<div className="skeleton-grid" aria-label="Loading workspace data"><div/><div/><div/><div/><div/></div>:<>
        {pendingKeys.size>0&&<div className="data-refreshing" role="status" aria-live="polite">Updating workspace data…</div>}
        {activePage==='Overview'&&<Overview user={user} data={data} pagination={pagination} isAdmin={isAdmin} isAgent={isAgent} canReadWallets={!isAdmin||can('WALLETS_READ')} canReadTransfers={!isAdmin||can('TRANSFERS_READ')} canReadUsers={!isAdmin||can('USERS_READ')} loadingWalletSummary={pendingKeys.has('summary')} walletSummaryError={loadErrors.find(error=>error.key==='summary')} canCreateTransfer={!isAdmin||can('TRANSFERS_CREATE')} canFund={!isAdmin||can('WALLETS_FUND')} canManageUsers={!isAdmin||can('USERS_READ')} setPage={setPage} setModal={setModal} setSelected={setSelected}/>}
        {activePage==='Transfers'&&<Transfers data={data} role={role} user={user} search={search} setSearch={updateTransferSearch} setModal={setModal} setSelected={setSelected} run={run} notify={notify} pagination={pagination.transfers} onPageChange={next=>changePage('transfers',next)}/>}
        {activePage==='My Receipts'&&<Transfers data={{...data,transfers:data.receipts}} role={role} user={user} search={search} setSearch={updateTransferSearch} setModal={setModal} setSelected={setSelected} run={run} notify={notify} receiptsOnly pagination={pagination.receipts} onPageChange={next=>changePage('receipts',next)}/>}
        {activePage==='Wallets'&&<Wallets data={data} setModal={setModal} setSelected={setSelected} isAdmin={isAdmin} canAdjust={can('WALLETS_ADJUST')}/>}
        {activePage==='My Wallet'&&<Wallets data={data} isAgent/>}
        {activePage==='Funding'&&<Funding data={data} role={role} canFund={can('WALLETS_FUND')} setModal={setModal} setSelected={setSelected} run={run} pagination={pagination.fundings} onPageChange={next=>changePage('fundings',next)}/>}
        {(activePage==='Payments'||activePage==='Payouts')&&<Payments data={data} isAgent={isAgent} notify={notify} pagination={pagination.payments} onPageChange={next=>changePage('payments',next)}/>}
        {activePage==='Team & Access'&&<Team data={data} isSuper={isSuper} canWrite={can('USERS_WRITE')} setModal={setModal} setSelected={setSelected} onResendInvitation={resendInvitation} pagination={pagination.users} onPageChange={next=>changePage('users',next)}/>}
        {activePage==='Exchange Rates'&&<Rates data={data} canWrite={can('RATES_WRITE')} setModal={setModal} setSelected={setSelected} pagination={pagination.rates} onPageChange={next=>changePage('rates',next)}/>}
        {activePage==='Ledger'&&<Ledger data={data} pagination={pagination.ledger} onPageChange={next=>changePage('ledger',next)}/>}
        {activePage==='Audit Trail'&&<Audit data={data} pagination={pagination.audit} onPageChange={next=>changePage('audit',next)}/>}
        {activePage==='Notifications'&&<Notifications data={data} run={run}/>}
        {activePage==='Account Security'&&<ChangePassword onChanged={onPasswordChanged}/>}
      </>}
      <footer className="page-footer"><span>© {new Date().getFullYear()} Jomma-MT</span><span>Financial records are traceable and access-controlled.</span><span>Version 1.0.0</span></footer>
      </div>
    </main>
    {modal==='invitation-created'&&selected&&<InvitationCreatedDialog invitation={selected} onClose={()=>{setModal('');setSelected(null)}}/>}
    {modal&&modal!=='invitation-created'&&<ActionModal kind={modal} selected={selected} data={data} user={user} busy={busy} close={()=>{setModal('');setSelected(null)}} run={run} onInvitationReady={showInvitation}/>}
    {toast&&<div className="toast"><CheckCircle2 size={16}/><span>{t(toast)}</span><button aria-label="Dismiss notification" onClick={()=>notify('')}><X size={14}/></button></div>}
  </div></Localized>;
}
function firstName(name='there'){return String(name).trim().split(/\s+/)[0]||'there'}
function roleLabel(role){return ({SUPER_ADMIN:'Super Administrator',ADMIN:'Administrator',AGENT:'Agent',CUSTOMER:'Customer'})[role]||role}
function pageDescription(page,role){const map={Overview:'Here is a clear view of your transfer activity and account operations.',Transfers:'Track requests, review transfer progress and manage payout readiness.', 'My Receipts':'Your approved transfers and downloadable receipts in one place.',Wallets:'Monitor agent balances across EUR, GBP and GMD.', 'My Wallet':'Your available, reserved and paid-out wallet balances.',Funding:'Review wallet funding records and confirmation status.',Payments:'A record of completed customer payouts.',Payouts:'Your completed payouts and transfer history.','Team & Access':'Manage team accounts, roles and administrator access.','Exchange Rates':'Manage the configured currency conversion rates.','Ledger':'Review the financial entries behind wallet movements.','Audit Trail':'A traceable history of important administrative activity.',Notifications:'Updates about transfers, wallet funding and account activity.'};return map[page]||'Manage your Jomma-MT workspace.'}
function Overview({user,data,pagination,isAdmin,isAgent,canReadWallets,canReadTransfers,canReadUsers,loadingWalletSummary,walletSummaryError,canCreateTransfer,canFund,canManageUsers,setPage,setModal,setSelected}) {
  const transfers=data.transfers||[],fundings=data.fundings||[],statuses=data.transferStats?.byStatus||{};
  const transferTotal=data.transferStats?.total??pagination.transfers?.total??transfers.length;
  const paid=pagination.payments?.total??statuses.PAID??null;
  const pending=['PENDING_APPROVAL','APPROVED','ASSIGNED','PROCESSING'].reduce((total,status)=>total+(statuses[status]||0),0);
  const walletRows=isAdmin?(data.summary||[]).flatMap(x=>(x.wallets||[]).map(w=>({...w,agentName:x.agent?.name,agentStatus:x.agent?.status,agentId:x.agent?.id}))):(data.wallets||[]);
  const totals=['EUR','GBP','GMD'].map(currency=>({currency,available:walletRows.filter(w=>w.currency===currency).reduce((s,w)=>s+(w.availableMinor||0),0),reserved:walletRows.filter(w=>w.currency===currency).reduce((s,w)=>s+(w.reservedMinor||0),0),paid:walletRows.filter(w=>w.currency===currency).reduce((s,w)=>s+(w.paidOutMinor||0),0)}));
  const statCards=isAdmin?[{label:'Total transfers',value:canReadTransfers?transferTotal:'—',detail:'All matching transfer records',icon:ArrowLeftRight,tone:'mint'},{label:'Awaiting action',value:canReadTransfers?(data.transferStats?statuses.PENDING_APPROVAL||0:'—'):'—',detail:'Requests pending review',icon:Clock3,tone:'gold'},{label:'Completed payouts',value:canReadTransfers?(paid??'—'):'—',detail:'Successfully marked paid',icon:CheckCircle2,tone:'blue'},{label:'Active agents',value:canReadUsers?(pagination.activeAgents?.total??'—'):canReadWallets?walletRows.filter(w=>w.agentStatus==='ACTIVE').length:'—',detail:'Active team accounts',icon:Users,tone:'violet'}]:isAgent?[{label:'Transfers visible',value:data.transferStats?transferTotal:'—',detail:'Sender-side and assigned transfers',icon:ArrowLeftRight,tone:'mint'},{label:'Awaiting payout',value:data.transferStats?(['ASSIGNED','PROCESSING'].reduce((total,status)=>total+(data.transferStats.assignedByStatus?.[status]||0),0)):'—',detail:'Your assigned transfers ready for payout',icon:Clock3,tone:'gold'},{label:'Completed payouts',value:paid??'—',detail:'Your completed payouts',icon:CheckCircle2,tone:'blue'},{label:'Funding to review',value:fundings.filter(f=>f.status==='PENDING_CONFIRMATION').length,detail:'Confirm or dispute accurately',icon:HandCoins,tone:'violet'}]:[{label:'My transfers',value:data.transferStats?transferTotal:'—',detail:'Your transfer history',icon:ArrowLeftRight,tone:'mint'},{label:'In progress',value:data.transferStats?pending:'—',detail:'Requests being processed',icon:Clock3,tone:'gold'},{label:'Completed',value:paid??'—',detail:'Transfers marked paid',icon:CheckCircle2,tone:'blue'},{label:'Notifications',value:data.notifications.length,detail:'Account updates',icon:Bell,tone:'violet'}];
  return <Localized><>
    <div className="welcome-banner"><div className="welcome-copy"><div className="banner-tag"><span/> YOUR OPERATIONS AT A GLANCE</div><h2>{isAdmin?'Clarity across every transaction.':isAgent?'Your wallet. Your transfers. One view.':'Your transfers, all in one place.'}</h2><p>{isAdmin?'Monitor activity, oversee agent balances and keep every movement accountable.':isAgent?'Stay on top of assigned transfers, wallet funding and payout records.':'Create a transfer request and follow its progress from approval to payout.'}</p></div><div className="banner-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-center"><ArrowLeftRight size={35}/></div><div className="art-chip chip-a"><Check size={14}/> Tracked</div><div className="art-chip chip-b"><ShieldCheck size={14}/> Secure</div></div></div>
    <div className="stat-grid">{statCards.map((s,i)=><div className="stat-card" key={s.label}><div className={`stat-icon ${s.tone}`}><Icon icon={s.icon} size={19}/></div><div className="stat-label">{s.label}</div><div className="stat-value">{s.value}</div><div className="stat-detail">{s.detail}</div></div>)}</div>
    <div className="section-grid"><section className="panel main-panel"><div className="panel-head"><div><h3>Recent transfers</h3><p>Latest activity across your workspace</p></div><button className="text-link" onClick={()=>setPage('Transfers')}>View all <span>→</span></button></div><Table columns={['REFERENCE','RECIPIENT','PAYOUT','STATUS','CREATED']} rows={transfers.slice(0,5)} empty={{title:'No transfers yet',text:'New transfer records will appear here.'}} renderRow={t=><tr key={t._id}><td><b className="ref">{t.reference}</b></td><td><div className="primary-cell">{t.recipientName}</div><small>{t.recipientPhone}</small></td><td><b>{money(t.payoutAmountMinor,t.payoutCurrency)}</b></td><td><Badge value={t.status}/></td><td>{date(t.createdAt)}</td></tr>}/></section>
    <section className="panel quick-panel"><div className="panel-head"><div><h3>Quick actions</h3><p>Common tasks for your role</p></div></div><div className="quick-actions">{isAdmin&&<>{canCreateTransfer&&<button onClick={()=>setModal('transfer')}><span className="quick-icon mint"><Plus/></span><span><b>Create transfer</b><small>Record a new transfer</small></span><span className="quick-arrow">↗</span></button>}{canFund&&<button onClick={()=>setModal('funding')}><span className="quick-icon gold"><HandCoins/></span><span><b>Record funding</b><small>Log agent wallet funding</small></span><span className="quick-arrow">↗</span></button>}{canManageUsers&&<button onClick={()=>setPage('Team & Access')}><span className="quick-icon blue"><Users/></span><span><b>Manage team</b><small>Accounts and access</small></span><span className="quick-arrow">↗</span></button>}</>}{isAgent&&<><button onClick={()=>setPage('Funding')}><span className="quick-icon gold"><HandCoins/></span><span><b>Review funding</b><small>Confirm or dispute pending funds</small></span><span className="quick-arrow">↗</span></button><button onClick={()=>setPage('Transfers')}><span className="quick-icon mint"><ArrowLeftRight/></span><span><b>View assigned transfers</b><small>Check recipient details before payout</small></span><span className="quick-arrow">↗</span></button></>}{!isAdmin&&!isAgent&&<button onClick={()=>setModal('transfer')}><span className="quick-icon mint"><Plus/></span><span><b>Request a transfer</b><small>Submit a new transfer request</small></span><span className="quick-arrow">↗</span></button>}</div></section></div>
    {isAdmin&&canReadWallets&&<section className="panel wallet-overview"><div className="panel-head"><div><h3>Agent wallet overview</h3><p>Available and reserved balances by currency</p></div><button className="text-link" onClick={()=>setPage('Wallets')}>View wallets →</button></div>{loadingWalletSummary?<div className="currency-grid" aria-label="Loading wallet balances">{['EUR','GBP','GMD'].map(currency=><div className="currency-card wallet-loading" key={currency}><span/><span/><span/></div>)}</div>:walletSummaryError&&!data.summary.length?<div className="wallet-summary-unavailable" role="status">Wallet balances are currently unavailable. Use the workspace retry action above to try again.</div>:<>{walletSummaryError&&<div className="wallet-summary-stale" role="status">Could not refresh balances. Showing the last loaded values.</div>}<div className="currency-grid">{totals.map(t=><div className="currency-card" key={t.currency}><div className="currency-top"><span className={`currency-symbol ${t.currency.toLowerCase()}`}>{t.currency==='EUR'?'€':t.currency==='GBP'?'£':'D'}</span><b>{t.currency}</b><span className="currency-tag">AGENT POOL</span></div><div className="currency-total">{money(t.available+t.reserved,t.currency)}</div><div className="currency-lines"><span>Available <b>{money(t.available,t.currency)}</b></span><span>Reserved <b>{money(t.reserved,t.currency)}</b></span></div></div>)}</div></>}</section>}
  </></Localized>;
}
function Transfers({data,role,user,search,setSearch,setModal,setSelected,run,notify,receiptsOnly=false,pagination,onPageChange}) {
  const admin=['SUPER_ADMIN','ADMIN'].includes(role),agent=role==='AGENT';const canAction=p=>role==='SUPER_ADMIN'||(Array.isArray(user?.permissions)&&user.permissions.includes(p));const rows=(data.transfers||[]).filter(t=>[t.reference,t.recipientName,t.recipientPhone,t.senderName].join(' ').toLowerCase().includes(search.toLowerCase()));
  const action=(kind,row)=>{setSelected(row);setModal(kind)};
  return <Localized><section className="panel"><div className="toolbar"><div className="search-box"><Search size={17}/><input placeholder={receiptsOnly?'Filter visible receipts…':'Search all transfers by reference, recipient or phone…'} value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="toolbar-right"><span className="result-count">{pagination?.total??rows.length} records</span></div></div><Table columns={['REFERENCE','SENDER / RECIPIENT','TRANSFER AMOUNT','PAYOUT AMOUNT','STATUS','DATE','ACTIONS']} rows={rows} empty={{title:'No matching transfers',text:'Try another search or create a new transfer.'}} pagination={pagination} onPageChange={onPageChange} renderRow={t=><tr key={t._id}><td><b className="ref">{t.reference}</b><small className="block">{shortId(t._id)}</small></td><td><div className="primary-cell">{t.senderName||'—'}</div><small>To {t.recipientName} · {t.recipientPhone}</small></td><td><b>{money(t.sourceAmountMinor,t.sourceCurrency)}</b></td><td><b>{money(t.payoutAmountMinor,t.payoutCurrency)}</b><small className="block">Rate {t.exchangeRate}</small></td><td><Badge value={t.status}/></td><td>{date(t.createdAt)}</td><td><div className="row-actions">{admin&&canAction('TRANSFERS_APPROVE')&&t.status==='PENDING_APPROVAL'&&<><button className="mini-action success" title="Approve" onClick={()=>run(()=>post(`/transfers/${t._id}/approve`))}><Check size={15}/></button><button className="mini-action danger" title="Reject with reason" onClick={()=>action('reject-transfer',t)}><Ban size={15}/></button></>}{admin&&canAction('TRANSFERS_ASSIGN')&&['APPROVED','ASSIGNED'].includes(t.status)&&<button className="mini-action" title="Assign or reassign" onClick={()=>action('assign',t)}><Users size={15}/></button>}{agent&&String(t.assignedAgent?._id||t.assignedAgent||'')===String(user?.id)&&['ASSIGNED'].includes(t.status)&&<button className="mini-action" title="Accept transfer" onClick={()=>run(()=>post(`/transfers/${t._id}/accept`))}><Check size={15}/></button>}{agent&&String(t.assignedAgent?._id||t.assignedAgent||'')===String(user?.id)&&['ASSIGNED','PROCESSING'].includes(t.status)&&<button className="mini-action success" title="Record payout" onClick={()=>action('payout',t)}><ArrowUpRight size={15}/></button>}{(admin||t.status!=='PENDING_APPROVAL')&&t.status!=='REJECTED'&&<button className="mini-action" title="Download receipt" onClick={()=>download(`/transfers/${t._id}/receipt`).catch(e=>notify(e.message))}><Download size={15}/></button>}{admin&&canAction('TRANSFERS_CANCEL')&&['PENDING_APPROVAL','APPROVED','ASSIGNED','ON_HOLD'].includes(t.status)&&<button className="mini-action" title="More actions" onClick={()=>action('transfer-more',t)}><MoreHorizontal size={15}/></button>}</div></td></tr>}/></section></Localized>;
}
function Wallets({data,isAgent=false,setModal,setSelected,canAdjust=false}) {
  const agents=isAgent?[]:(data.summary||[]);const own=data.wallets||[];
  return <Localized><div className="stack-lg">{isAgent?<section className="panel"><div className="panel-head"><div><h3>Your wallet balances</h3><p>Available funds are separate from reserved funds and pending deposits.</p></div></div><WalletCards wallets={own}/></section>:agents.length?agents.map(a=><section className="panel agent-wallet-panel" key={a.agent.id}><div className="panel-head"><div className="agent-heading"><div className="avatar">{(a.agent.name||'A')[0]}</div><div><h3>{a.agent.name}</h3><p>{a.agent.email} · {a.agent.phone||'No phone provided'}</p></div></div><div className="agent-heading-right"><Badge value={a.agent.status}/>{canAdjust&&<Button size="small" variant="secondary" onClick={()=>{setSelected(a.agent);setModal('adjustment')}}>Adjust balance</Button>}</div></div><WalletCards wallets={a.wallets||[]}/></section>):<section className="panel"><Empty title="No agent wallets found" text="Agent wallets appear here after an agent account is created."/></section>}</div></Localized>;
}
function WalletCards({wallets=[]}){return <Localized><div className="wallet-card-grid">{wallets.map(w=><div className="wallet-balance-card" key={w.currency}><div className="wallet-card-top"><span className={`currency-symbol ${String(w.currency).toLowerCase()}`}>{w.currency==='EUR'?'€':w.currency==='GBP'?'£':'D'}</span><b>{w.currency} wallet</b><span className="wallet-dots">•••</span></div><div className="wallet-amount">{money(w.availableMinor,w.currency)}</div><small>AVAILABLE BALANCE</small><div className="wallet-breakdown"><div><span>Reserved</span><b>{money(w.reservedMinor,w.currency)}</b></div><div><span>Paid out</span><b>{money(w.paidOutMinor,w.currency)}</b></div><div><span>Pending funding</span><b>{money(w.pendingDepositMinor,w.currency)}</b></div></div>{w.disputedFundingCount>0&&<div className="wallet-warning"><AlertTriangle size={13}/>{w.disputedFundingCount} disputed funding record(s)</div>}</div>)}</div></Localized>;}
function Funding({data,role,canFund,setModal,setSelected,run,pagination,onPageChange}){const admin=['SUPER_ADMIN','ADMIN'].includes(role);const rows=data.fundings||[];return <Localized><section className="panel"><div className="panel-head"><div><h3>Wallet funding records</h3><p>Funding is pending until the receiving agent confirms it. Pending amounts are not spendable.</p></div>{admin&&canFund&&<Button size="small" icon={Plus} onClick={()=>setModal('funding')}>Record funding</Button>}</div><Table columns={['REFERENCE','AGENT','AMOUNT','STATUS','CREATED','ACTIONS']} rows={rows} pagination={pagination} onPageChange={onPageChange} empty={{title:'No funding records',text:'Funding records will appear here when created.'}} renderRow={f=><tr key={f._id}><td><b className="ref">{f.reference}</b><small className="block">{shortId(f._id)}</small></td><td><div className="primary-cell">{f.agent?.name||'Your wallet'}</div><small>{f.createdBy?.name?'Recorded by '+f.createdBy.name:''}</small></td><td><b>{money(f.amountMinor,f.currency)}</b><small className="block">{f.currency}</small></td><td><Badge value={f.status}/></td><td>{date(f.createdAt)}</td><td><div className="row-actions">{!admin&&f.status==='PENDING_CONFIRMATION'&&<><button className="mini-action success" title="Confirm funding" onClick={()=>run(()=>post(`/wallets/fundings/${f._id}/confirm`))}><Check size={15}/></button><button className="mini-action danger" title="Dispute funding" onClick={()=>{setSelected(f);setModal('dispute-funding')}}><AlertTriangle size={15}/></button></>}{admin&&canFund&&f.status==='DISPUTED'&&<button className="mini-action" title="Resolve dispute" onClick={()=>{setSelected(f);setModal('resolve-funding')}}><Eye size={15}/></button>}{admin&&canFund&&['PENDING_CONFIRMATION','DISPUTED'].includes(f.status)&&<button className="mini-action danger" title="Cancel funding" onClick={()=>{setSelected(f);setModal('cancel-funding')}}><Ban size={15}/></button>}</div></td></tr>}/></section></Localized>}
function Payments({data,isAgent,notify,pagination,onPageChange}){const rows=data.payments||[];return <Localized><section className="panel"><div className="panel-head"><div><h3>{isAgent?'Your completed payouts':'Completed payouts'}</h3><p>Only transfers with a recorded payout appear in this register.</p></div><div className="result-count">{pagination?.total??rows.length} records</div></div><Table columns={['REFERENCE','RECIPIENT','PAYOUT','AGENT','PAID DATE','RECEIPT']} rows={rows} pagination={pagination} onPageChange={onPageChange} empty={{title:'No completed payouts',text:'Completed payouts will be listed here.'}} renderRow={p=><tr key={p._id}><td><b className="ref">{p.reference}</b></td><td><div className="primary-cell">{p.recipientName}</div><small>{p.recipientPhone}</small></td><td><b>{money(p.payoutAmountMinor,p.payoutCurrency)}</b></td><td>{p.assignedAgent?.name||'You'}</td><td>{date(p.paidAt)}</td><td><button className="mini-action" title="Download receipt" onClick={()=>download(`/transfers/${p._id}/receipt`).catch(e=>notify(e.message))}><Download size={15}/></button></td></tr>}/></section></Localized>}
function Team({data,isSuper,canWrite,setModal,setSelected,onResendInvitation,pagination,onPageChange}){const users=data.users||[];return <Localized><section className="panel"><div className="panel-head"><div><h3>Team members</h3><p>Manage team accounts, role access and administrator permissions.</p></div>{canWrite&&<Button size="small" icon={Plus} onClick={()=>setModal('user')}>Add team member</Button>}</div><Table columns={['TEAM MEMBER','ROLE','STATUS','JOINED','ACCESS']} rows={users} pagination={pagination} onPageChange={onPageChange} empty={{title:'No team accounts',text:'Create an agent or administrator account to get started.'}} renderRow={u=><tr key={u._id}><td><div className="person-cell"><div className="avatar small">{(u.name||'U')[0]}</div><div><b>{u.name}</b><small>{u.email}</small></div></div></td><td><span className="role-pill">{roleLabel(u.role)}</span></td><td><Badge value={u.status}/></td><td>{date(u.createdAt)}</td><td><div className="row-actions">{canWrite&&(u.status==='PENDING'||(u.status==='DISABLED'&&u.invitationAccepted===false))&&<button className="mini-action" title="Copy or resend invitation link" onClick={()=>onResendInvitation(u)}><Mail size={15}/></button>}{canWrite&&u.role!=='SUPER_ADMIN'&&!(u.status==='DISABLED'&&u.invitationAccepted===false)&&<button className="mini-action" title={u.status==='PENDING'?'Cancel invitation':'Change account status'} onClick={()=>{setSelected(u);setModal('user-status')}}><SlidersHorizontal size={15}/></button>}{isSuper&&u.role==='ADMIN'&&<button className="mini-action" title="Manage permissions" onClick={()=>{setSelected(u);setModal('permissions')}}><ShieldCheck size={15}/></button>}</div></td></tr>}/></section></Localized>}
function Rates({data,canWrite,setModal,setSelected,pagination,onPageChange}){return <Localized><section className="panel"><div className="panel-head"><div><h3>Exchange rate history</h3><p>Configured rates are applied to new transfers. Existing transfers retain their recorded pricing.</p></div>{canWrite&&<Button size="small" icon={Plus} onClick={()=>setModal('rate')}>Add exchange rate</Button>}</div><Table columns={['CURRENCY PAIR','RATE','SOURCE','STATUS','EFFECTIVE DATE','ACTIONS']} rows={data.rates||[]} pagination={pagination} onPageChange={onPageChange} empty={{title:'No exchange rates configured',text:'Add rates before creating transfers that require currency conversion.'}} renderRow={r=><tr key={r._id}><td><b>{r.baseCurrency} <span className="muted">/</span> {r.quoteCurrency}</b></td><td className="rate-value">{r.rate}</td><td>{r.note||'Manual'}</td><td><Badge value={r.status}/></td><td>{date(r.effectiveAt||r.createdAt)}</td><td>{canWrite&&<button className="mini-action" title="Change rate status" onClick={()=>{setSelected(r);setModal('rate-status')}}><SlidersHorizontal size={15}/></button>}</td></tr>}/></section></Localized>}
function Ledger({data,pagination,onPageChange}){const rows=data.ledger||[];return <Localized><section className="panel"><div className="panel-head"><div><h3>Immutable ledger entries</h3><p>Every entry records a debit or credit. Ledger records cannot be edited or deleted.</p></div><span className="secure-pill"><ShieldCheck size={14}/> Append-only records</span></div><Table columns={['TRANSACTION','REFERENCE','ACCOUNT','CURRENCY','DEBIT','CREDIT','DATE']} rows={rows} pagination={pagination} onPageChange={onPageChange} empty={{title:'No ledger entries',text:'Financial movements will appear here after they are posted.'}} renderRow={l=><tr key={l._id}><td><b className="ref">{l.transactionId}</b></td><td>{l.reference}</td><td><span className="account-name">{String(l.account).replaceAll('_',' ')}</span><small className="block">{l.entryType}</small></td><td>{l.currency}</td><td>{l.debitMinor?money(l.debitMinor,l.currency):'—'}</td><td>{l.creditMinor?money(l.creditMinor,l.currency):'—'}</td><td>{date(l.createdAt)}</td></tr>}/></section></Localized>}
function Audit({data,pagination,onPageChange}){return <Localized><section className="panel"><div className="panel-head"><div><h3>Audit trail</h3><p>Administrative and financial actions recorded for accountability.</p></div><span className="secure-pill"><ShieldCheck size={14}/> Traceable history</span></div><Table columns={['EVENT','ACTOR','RESOURCE','REASON / DETAILS','DATE']} rows={data.audit||[]} pagination={pagination} onPageChange={onPageChange} empty={{title:'No audit activity',text:'Recorded actions will appear here.'}} renderRow={a=><tr key={a._id}><td><b>{String(a.action||'').replaceAll('_',' ')}</b></td><td>{a.actor?.name||a.user?.name||'System'}</td><td>{a.resourceType||a.entityType||'—'}<small className="block">{shortId(a.resourceId||a.entityId)}</small></td><td className="reason-cell">{a.reason||a.metadata?.reason||'—'}</td><td>{date(a.createdAt)}</td></tr>}/></section></Localized>}
function Notifications({data,run}){return <Localized><section className="panel"><div className="panel-head"><div><h3>Recent notifications</h3><p>Important updates related to your transfers and wallet activity.</p></div></div><div className="notification-list">{(data.notifications||[]).length?(data.notifications||[]).map(n=><div className={`notification-row ${!n.readAt?'unread':''}`} key={n._id}><div className="notification-icon"><Bell size={17}/></div><div className="notification-content"><b>{n.title}</b><p>{n.message}</p><small>{date(n.createdAt)}</small></div>{!n.readAt&&<Button variant="secondary" size="small" onClick={()=>run(()=>patch(`/notifications/${n._id}/read`))}>Mark read</Button>}</div>):<Empty title="You're all caught up" text="New notifications will appear here."/>}</div></section></Localized>}
function ChangePassword({onChanged}) {
  const [currentPassword,setCurrentPassword]=useState('');
  const [newPassword,setNewPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const submit=async e=>{
    e.preventDefault();
    setError('');
    if(newPassword!==confirmPassword)return setError('New password values do not match.');
    setBusy(true);
    try {
      await post('/auth/change-password',{currentPassword,newPassword});
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return <Localized><section className="panel security-panel"><div className="panel-head"><div><h3>Password and session security</h3><p>Changing your password revokes all existing sessions.</p></div></div><form className="modal-form" onSubmit={submit}>
    <Field label="Current password"><input type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></Field>
    <Field label="New password"><input type="password" autoComplete="new-password" minLength={12} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></Field>
    <Field label="Confirm new password"><input type="password" autoComplete="new-password" minLength={12} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></Field>
    {error&&<div className="error-box"><AlertTriangle size={16}/>{error}</div>}
    <div className="modal-actions"><Button type="submit" disabled={busy}>{busy?'Changing…':'Change password and sign out'}</Button></div>
  </form></section></Localized>;
}
function ActionModal({kind,selected,data,user,busy,close,run,onInvitationReady}){
  const [form,setForm]=useState({});const [error,setError]=useState('');const [confirmed,setConfirmed]=useState(false);const idempotencyKey=useRef(createIdempotencyKey());const change=(k,v)=>setForm(p=>({...p,[k]:v}));
  const agents=[...(data.users||[]).filter(u=>u.role==='AGENT'&&u.status==='ACTIVE'),...(data.summary||[]).map(x=>({...x.agent,_id:x.agent?.id})).filter(a=>a._id&&a.status==='ACTIVE')].filter((a,i,all)=>all.findIndex(x=>String(x._id)===String(a._id))===i);
  const submit=async e=>{e.preventDefault();setError('');try{
    if(kind==='transfer'){
      const body={recipientName:form.recipientName,recipientPhone:form.recipientPhone,sourceCurrency:form.sourceCurrency,sourceAmount:Number(form.sourceAmount),payoutCurrency:form.payoutCurrency};
      if(user.role!=='CUSTOMER'){body.senderName=form.senderName;body.senderPhone=form.senderPhone||'';}if(['SUPER_ADMIN','ADMIN'].includes(user.role)&&form.sourceAgentId)body.sourceAgentId=form.sourceAgentId;
      if(form.exchangeRate||form.payoutAmount){if(form.exchangeRate)body.exchangeRate=Number(form.exchangeRate);if(form.payoutAmount)body.payoutAmount=Number(form.payoutAmount);body.pricingOverrideReason=form.pricingOverrideReason;}
      await run(()=>post('/transfers',body,idempotencyKey.current));
    } else if(kind==='funding') await run(()=>post('/wallets/fundings',{agentId:form.agentId,currency:form.currency,amount:Number(form.amount),note:form.note||''},idempotencyKey.current));
    else if(kind==='assign') await run(()=>post(`/transfers/${selected._id}/assign`,{agentId:form.agentId}));
    else if(kind==='payout') {if(!confirmed)throw new Error('Please confirm that you physically checked the recipient details against the approved transfer.');await run(()=>post(`/payments/transfers/${selected._id}/payout`,{recipientConfirmed:true,recipientName:form.recipientName,recipientPhone:form.recipientPhone,payoutNote:form.payoutNote||''},idempotencyKey.current));}
    else if(kind==='user') {const body={name:form.name,email:form.email,phone:form.phone||'',role:form.role};if(user.role==='SUPER_ADMIN'&&form.role==='ADMIN')body.permissions=form.permissions||[];const response=await run(()=>post('/users',body),{resetPages:['users']});if(response?.data)onInvitationReady(response.data);}
    else if(kind==='rate') await run(()=>post('/rates',{baseCurrency:form.baseCurrency,quoteCurrency:form.quoteCurrency,rate:Number(form.rate),note:form.note||''}));
    else if(kind==='rate-status') await run(()=>patch(`/rates/${selected._id}/status`,{status:form.status,reason:form.reason}));
    else if(kind==='dispute-funding') await run(()=>post(`/wallets/fundings/${selected._id}/dispute`,{reason:form.reason}));
    else if(kind==='resolve-funding') await run(()=>post(`/wallets/fundings/${selected._id}/resolve`,{decision:form.decision,reason:form.reason}));
    else if(kind==='cancel-funding') await run(()=>post(`/wallets/fundings/${selected._id}/cancel`,{reason:form.reason}));
    else if(kind==='adjustment') await run(()=>post(`/wallets/agents/${selected.id}/adjustments`,{currency:form.currency,amount:Number(form.amount),direction:form.direction,reason:form.reason},idempotencyKey.current));
    else if(kind==='user-status') await run(()=>patch(`/users/${selected._id}/status`,{status:form.status,reason:form.reason}));
    else if(kind==='permissions') await run(()=>patch(`/users/${selected._id}/permissions`,{permissions:form.permissions||[],reason:form.reason}));
    else if(kind==='transfer-more') {const path=form.action==='hold'?'hold':form.action==='release'?'release-hold':'cancel';await run(()=>post(`/transfers/${selected._id}/${path}`,{reason:form.reason}));}
    else if(kind==='reject-transfer') await run(()=>post(`/transfers/${selected._id}/reject`,{reason:form.reason}));
  }catch(err){setError(err.message);}};
  const title=({transfer:'Create a transfer',funding:'Record agent funding',assign:'Assign recipient-side agent',payout:'Confirm recipient payout',user:'Add team member',rate:'Add exchange rate','rate-status':'Update exchange rate status','dispute-funding':'Dispute wallet funding','resolve-funding':'Resolve funding dispute','cancel-funding':'Cancel funding',adjustment:'Record wallet adjustment','user-status':'Update account status',permissions:'Administrator permissions','transfer-more':'Transfer actions','reject-transfer':'Reject transfer'})[kind]||'Update';
  const subtitle=({transfer:'Enter the transfer details carefully. The request will require approval.',funding:'Record funds already placed with the agent. This does not credit the wallet.',assign:'Assignment reserves the payout amount from the selected agent wallet.',payout:'Only record payout after physically checking the recipient details against the live transfer.',adjustment:'Adjustments are permanent financial records and require a clear reason.'})[kind]||'';
  const field=(label,key,props={})=>{const {defaultValue,...inputProps}=props;return <Field label={label}><input value={form[key]??defaultValue??''} onChange={e=>change(key,e.target.value)} {...inputProps}/></Field>;};
  const select=(label,key,options)=><Field label={label}><select value={form[key]??''} onChange={e=>change(key,e.target.value)}><option value="">Select {label.toLowerCase()}</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>;
  const reasonField=field('Reason','reason',{required:true,minLength:5,maxLength:500,placeholder:'Explain why this action is necessary…'});
  const isAdmin=['SUPER_ADMIN','ADMIN'].includes(user.role);
  return <Localized><Modal title={title} subtitle={subtitle} onClose={close} wide={kind==='transfer'||kind==='permissions'}><form className="modal-form" onSubmit={submit}>
    {kind==='transfer'&&<><div className="form-section-title">SENDER DETAILS</div>{user.role!=='CUSTOMER'&&<div className="form-grid">{field('Sender name','senderName',{required:true,placeholder:'Full name'})}{field('Sender phone','senderPhone',{placeholder:'+220 …'})}</div>}<div className="form-section-title">RECIPIENT DETAILS</div><div className="form-grid">{field('Recipient full name','recipientName',{required:true,placeholder:'Full legal name'})}{field('Recipient phone','recipientPhone',{required:true,placeholder:'+220 …'})}</div><div className="form-section-title">TRANSFER AMOUNT</div><div className="form-grid">{select('Source currency','sourceCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{field('Amount sent','sourceAmount',{type:'number',step:'0.01',min:'0.01',required:true,placeholder:'0.00'})}{select('Payout currency','payoutCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}</div>{isAdmin&&agents.length>0&&select('Sender-side agent (optional)','sourceAgentId',agents.map(a=>({value:a._id,label:a.name})))}{isAdmin&&(user.role==='SUPER_ADMIN'||user.permissions?.includes('TRANSFERS_OVERRIDE_PRICING'))&&<details className="advanced-fields"><summary>Pricing override <small>Optional · permission required</small></summary><div className="form-grid">{field('Override exchange rate','exchangeRate',{type:'number',step:'0.00000001',min:'0.000001',placeholder:'Leave blank to use configured rate'})}{field('Override payout amount','payoutAmount',{type:'number',step:'0.01',min:'0.01',placeholder:'Required with rate override'})}</div>{field('Override reason','pricingOverrideReason',{minLength:5,maxLength:500,placeholder:'Explain the pricing override'})}</details>}<div className="info-note"><ShieldCheck size={16}/> Transfer requests begin as pending approval. No wallet funds are moved at this stage.</div></>}
    {kind==='funding'&&<><div className="form-grid">{select('Agent','agentId',agents.map(a=>({value:a._id,label:a.name+' · '+a.email})))}{select('Currency','currency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{field('Funding amount','amount',{type:'number',step:'0.01',min:'0.01',required:true,placeholder:'0.00'})}</div>{field('Note (optional)','note',{maxLength:500,placeholder:'Reference or internal note'})}<div className="warning-note"><AlertTriangle size={16}/> This creates a pending record only. The agent must confirm or dispute it before any wallet credit occurs.</div></>}
    {kind==='assign'&&<>{select('Active recipient agent','agentId',agents.map(a=>({value:a._id,label:a.name+' · '+a.email})))}<div className="info-note"><Wallet size={16}/> {selected?.payoutCurrency} {money(selected?.payoutAmountMinor,selected?.payoutCurrency)} will be reserved from the selected agent's available wallet balance.</div></>}
    {kind==='payout'&&<><div className="payout-summary"><span>TRANSFER REFERENCE</span><b>{selected?.reference}</b><span>AMOUNT TO PAY</span><strong>{money(selected?.payoutAmountMinor,selected?.payoutCurrency)}</strong></div>{field('Recipient name on approved transfer','recipientName',{required:true,defaultValue:selected?.recipientName,placeholder:selected?.recipientName})}{field('Recipient phone on approved transfer','recipientPhone',{required:true,defaultValue:selected?.recipientPhone,placeholder:selected?.recipientPhone})}{field('Payout note (optional)','payoutNote',{maxLength:500,placeholder:'Optional note'})}<label className="check-row"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I physically checked the recipient's name and phone against the live approved transfer. The details match exactly.</span></label><div className="warning-note"><AlertTriangle size={16}/> A receipt is a reference record, not authorization to pay. Only proceed after verifying the live transfer in Jomma-MT.</div></>}
    {kind==='user'&&<><div className="form-grid">{field('Full name','name',{required:true,maxLength:100,placeholder:'Team member name'})}{field('Email address','email',{type:'email',required:true,placeholder:'name@example.com'})}{field('Phone number','phone',{placeholder:'+220 …'})}{select('Account role','role',[{value:'AGENT',label:'Agent'},{value:'CUSTOMER',label:'Customer'},...(user.role==='SUPER_ADMIN'?[{value:'ADMIN',label:'Administrator'}]:[])])}</div><div className="info-note">The account is saved as pending. The member activates it by opening the invitation link and choosing their own password.</div>{user.role==='SUPER_ADMIN'&&form.role==='ADMIN'&&<div className="permission-box"><b>Administrator permissions</b><div className="permission-grid">{permissions.map(p=><label key={p}><input type="checkbox" checked={(form.permissions||[]).includes(p)} onChange={e=>change('permissions',e.target.checked?[...(form.permissions||[]),p]:(form.permissions||[]).filter(x=>x!==p))}/>{p.replaceAll('_',' ')}</label>)}</div></div>}</>}
    {kind==='rate-status'&&<>{select('Rate status','status',[{value:'ACTIVE',label:'Active'},{value:'INACTIVE',label:'Inactive'}])}{reasonField}</>}
    {kind==='rate'&&<><div className="form-grid">{select('Base currency','baseCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{select('Quote currency','quoteCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{field('Exchange rate','rate',{type:'number',min:'0.000001',max:'1000000',step:'0.00000001',required:true,placeholder:'e.g. 70.25'})}</div>{field('Internal note','note',{maxLength:300,placeholder:'Optional context for this rate'})}<div className="info-note"><Activity size={16}/> New rates apply to future transfers only. Existing transfer pricing remains unchanged.</div></>}
    {['dispute-funding','cancel-funding'].includes(kind)&&<>{kind==='dispute-funding'&&<div className="warning-note"><AlertTriangle size={16}/> Disputed funding remains uncredited and unavailable to spend.</div>}{reasonField}</>}
    {kind==='resolve-funding'&&<>{select('Resolution','decision',[{value:'REOPEN',label:'Reopen for agent confirmation'},{value:'CANCEL',label:'Cancel this funding record'}])}{reasonField}</>}
    {kind==='adjustment'&&<><div className="form-grid">{select('Currency','currency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{select('Direction','direction',[{value:'CREDIT',label:'Credit available balance'},{value:'DEBIT',label:'Debit available balance'}])}{field('Amount','amount',{type:'number',min:'0.01',step:'0.01',required:true,placeholder:'0.00'})}</div>{reasonField}<div className="warning-note"><AlertTriangle size={16}/> This creates permanent ledger entries. It does not edit or delete previous financial records.</div></>}
    {kind==='user-status'&&<>{select('Account status','status',selected?.status==='PENDING'?[{value:'DISABLED',label:'Cancel invitation'}]:[{value:'ACTIVE',label:'Active'},{value:'SUSPENDED',label:'Suspended'},{value:'DISABLED',label:'Disabled'}])}{reasonField}</>}
    {kind==='permissions'&&<><div className="permission-box"><b>Permissions for {selected?.name}</b><p>Only grant the minimum access required for this administrator's responsibilities.</p><div className="permission-grid">{permissions.map(p=><label key={p}><input type="checkbox" checked={(form.permissions??selected?.permissions??[]).includes(p)} onChange={e=>change('permissions',e.target.checked?[...(form.permissions??selected?.permissions??[]),p]:(form.permissions??selected?.permissions??[]).filter(x=>x!==p))}/>{p.replaceAll('_',' ')}</label>)}</div></div>{reasonField}</>}
    {kind==='reject-transfer'&&<>{reasonField}<div className="warning-note"><AlertTriangle size={16}/> Rejection is recorded with your reason and cannot be silently reversed.</div></>}
    {kind==='transfer-more'&&<>{select('Action','action',[...(selected?.status==='ON_HOLD'?[{value:'release',label:'Release hold'}]:[{value:'hold',label:'Place on hold'}]),{value:'cancel',label:'Cancel transfer'}])}{reasonField}<div className="warning-note"><AlertTriangle size={16}/> Cancellation is unavailable after processing or payout. Any existing reservation will be released by the backend when eligible.</div></>}
    {error&&<div className="error-box"><AlertTriangle size={16}/>{error}</div>}
    <div className="modal-actions"><Button variant="secondary" onClick={close}>Cancel</Button><Button type="submit" disabled={busy}>{busy?'Saving…':kind==='payout'?'Confirm payout':kind==='transfer'?'Submit transfer':kind==='funding'?'Create pending funding':kind==='user'?'Create invitation':'Save changes'}</Button></div>
  </form></Modal></Localized>;
}
