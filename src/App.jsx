import { Children, cloneElement, isValidElement, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Activity, Archive as ArchiveIcon, ArchiveRestore, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, Check,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardList, Coins, Download, FileText, HandCoins,
  LayoutDashboard, LogOut, Menu, MoreHorizontal, Pencil, Plus, Search, ShieldCheck,
  SlidersHorizontal, Users, Wallet, X, RefreshCw, AlertTriangle, CheckCircle2, Copy, Mail, Building2,
  Clock3, Ban, Eye, Star, MessageCircle
} from 'lucide-react';
import { api, get, post, patch, put, download, viewPdf, saveSession, clearSession, cachedUser, createPayloadIdempotencyKeyResolver, isSecureApiTransport, getAccessToken } from './lib/api';
import { getLocale, LanguageToggle, Localized, useI18n } from './lib/i18n.jsx';
import { initialPasswordPolicyError, passwordPolicyError } from './lib/passwordPolicy';
import { activeAgentOptions } from './lib/agentOptions';
import { dateRangeForPreset } from './lib/dateRanges';
import { payoutRequestBody } from './lib/payout';
import { createTransferFilters, defaultTransferView } from './lib/transferView';
import { REALTIME_ALLOWED_KEYS } from './lib/realtimeConfig';
import {
  connectRealtime,
  disconnectRealtime,
  createRealtimeActivityHandler
} from './lib/realtimeOptional';
import { transferMetricItems } from './lib/transferMetrics';

const money = (minor, currency='GMD') => new Intl.NumberFormat(getLocale(), { style:'currency', currency, maximumFractionDigits:2 }).format((Number(minor)||0)/100);
const date = value => value ? new Date(value).toLocaleDateString(getLocale(),{day:'2-digit',month:'short',year:'numeric'}) : '—';
const shortId = value => value ? String(value).slice(-7).toUpperCase() : '—';
const refreshKeysForPage = page => ({
  Overview:['notifications','transfers','transferStats','payments','summary','fundings','pendingFundingCount','wallets','users','pendingUsers','activeAgents','ledger'],
  Transfers:['notifications','transfers','transferStats','payments','summary','fundings','pendingFundingCount','wallets','ledger','audit'],
  Archive:['notifications','transfers','transferStats','payments','summary','fundings','pendingFundingCount','wallets','ledger','audit'],
  'My Receipts':['notifications','receipts','transferStats'],
  Wallets:['notifications','wallets','summary','fundings','ledger','audit'],
  'My Wallet':['notifications','wallets','fundings','ledger','audit'],
  Funding:['notifications','fundings','pendingFundingCount','wallets','summary','ledger','audit'],
  Payments:['notifications','payments','transfers','transferStats','wallets','summary','ledger','audit'],
  Payouts:['notifications','payments','transfers','transferStats','wallets','summary','ledger','audit'],
  'Team & Access':['notifications','users','pendingUsers','activeAgents','audit'],
  'Exchange Rates':['notifications','rates','audit'],
  'Business Profile':['notifications','audit'],
  History:['notifications','audit'],
  Notifications:['notifications']
}[page]||[]);
const permissions = ['USERS_READ','USERS_WRITE','WALLETS_READ','WALLETS_FUND','WALLETS_ADJUST','TRANSFERS_READ','TRANSFERS_CREATE','TRANSFERS_APPROVE','TRANSFERS_ASSIGN','TRANSFERS_OVERRIDE_PRICING','TRANSFERS_CANCEL','LEDGER_READ','AUDIT_READ','RATES_READ','RATES_WRITE','BUSINESS_SETTINGS_WRITE'];
const transferSortOptions = {
  priority: ['priority', 'asc'],
  newest: ['createdAt', 'desc'],
  oldest: ['createdAt', 'asc'],
  reference: ['reference', 'asc'],
  sentAmount: ['sourceAmountMinor', 'desc'],
  payoutAmount: ['payoutAmountMinor', 'desc'],
  status: ['status', 'asc']
};
const datePeriodOptions = [
  ['allTime', 'All records'],
  ['today', 'Today'],
  ['yesterday', 'Yesterday'],
  ['last7Days', 'Last 7 days'],
  ['last30Days', 'Last 30 days'],
  ['thisWeek', 'This week'],
  ['lastWeek', 'Last week'],
  ['thisMonth', 'This month'],
  ['lastMonth', 'Last month'],
  ['thisYear', 'This year'],
  ['lastYear', 'Last year'],
  ['custom', 'Custom range']
];
const transferStatusLabels = {
  PENDING_APPROVAL: 'Pending approval',
  APPROVED: 'Approved',
  ASSIGNED: 'Assigned',
  PROCESSING: 'Processing',
  ON_HOLD: 'On hold',
  PAID: 'Paid',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled'
};
const addTransferQueryFilters = (params, filters, query) => {
  if (query) params.set('q', query);
  if (filters.status) params.set('status', filters.status);
  else if (filters.view && filters.view !== 'ALL') params.set('status', filters.view);
  if (filters.fromDate) params.set('fromDate', filters.fromDate);
  if (filters.toDate) params.set('toDate', filters.toDate);
  const [sortBy, sortOrder] = transferSortOptions[filters.sort] || transferSortOptions.newest;
  params.set('sortBy', sortBy);
  params.set('sortOrder', sortOrder);
};
function Icon({ icon:IconComp, size=18 }) { return <IconComp size={size} strokeWidth={1.8} />; }
function Badge({ value }) {
  const { t } = useI18n();
  const key = String(value||'').toUpperCase();
  const tone = ['PAID','CONFIRMED','ACTIVE','APPROVED'].includes(key) ? 'green' : ['PENDING','PENDING APPROVAL','PENDING ACTIVATION','INVITATION PENDING','PENDING_APPROVAL','PENDING_CONFIRMATION','ASSIGNED','PROCESSING','ON_HOLD','DISPUTED','STALE'].includes(key) ? 'amber' : ['REJECTED','CANCELLED','SUSPENDED','DISABLED'].includes(key) ? 'red' : 'neutral';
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
function Empty({ title='Nothing to show yet', text='Records will appear here when they become available.' }) { return <Localized><div className="empty"><div className="empty-icon"><ClipboardList size={22}/></div><b>{title}</b><p>{text}</p></div></Localized>; }
function Table({ columns, rows, renderRow, empty, pagination, onPageChange, tableClassName='' }) {
  const total=Number(pagination?.total)||0;
  const limit=Number(pagination?.limit)||rows.length||25;
  const page=Number(pagination?.page)||1;
  const pages=Math.max(1,Math.ceil(total/limit));
  const responsiveRow=(row,index)=>{
    const element=renderRow(row,index);
    if(!isValidElement(element)||element.type!=='tr')return element;
    const cells=Children.map(element.props.children,(cell,cellIndex)=>{
      if(!isValidElement(cell)||cell.type!=='td'||cell.props['data-label'])return cell;
      const label=columns[cellIndex];
      if(label===undefined)return cell;
      const dataLabel=String(label).toLowerCase().replace(/\b\w/g,character=>character.toUpperCase());
      return cloneElement(cell,{'data-label':dataLabel});
    });
    return cloneElement(element,undefined,cells);
  };
  return <Localized><><div className={`table-wrap ${tableClassName}`}><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.length ? rows.map(responsiveRow) : <tr><td colSpan={columns.length}><Empty {...empty}/></td></tr>}</tbody></table></div>{onPageChange&&total>limit&&<div className="pagination-bar" aria-live="polite"><span>Showing {(page-1)*limit+1}–{Math.min(page*limit,total)} of {total}</span><div><Button variant="secondary" size="small" disabled={page<=1} onClick={()=>onPageChange(page-1)}>Previous</Button><span>Page {page} of {pages}</span><Button variant="secondary" size="small" disabled={page>=pages} onClick={()=>onPageChange(page+1)}>Next</Button></div></div>}</></Localized>;
}

function Login({ onLogin }) {
  const [form,setForm]=useState({email:'',password:''}); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const invitationTokenFromHash=new URLSearchParams(window.location.hash.slice(1)).get('invite')||'';
  const [inviteToken,setInviteToken]=useState(invitationTokenFromHash); const [confirmNewPassword,setConfirmNewPassword]=useState('');
  const [mode,setMode]=useState(invitationTokenFromHash?'invite':'login'); const [resetEmail,setResetEmail]=useState(''); const [resetToken,setResetToken]=useState(''); const [newPassword,setNewPassword]=useState('');
  const [notice,setNotice]=useState(''); const secureTransport=isSecureApiTransport();
  const [twoFactorChallenge,setTwoFactorChallenge]=useState(''); const [twoFactorCode,setTwoFactorCode]=useState('');
  const submit=async e=>{e.preventDefault();setBusy(true);setError('');try{const r=await api('/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});if(r.data?.twoFactorRequired){setTwoFactorChallenge(r.data.challenge);setTwoFactorCode('');setMode('two-factor');}else{saveSession(r.data);onLogin(r.data.user);}}catch(err){setError(['NON_JSON_SERVER_ERROR','API_PROXY_UNAVAILABLE'].includes(err.code)?err.message:err.status>=500?`${err.message} Reference ID: ${err.requestId||'not provided'}. Check the backend API log at the time of this request.`:err.message);}finally{setBusy(false);}};
  const verifyTwoFactor=async e=>{e.preventDefault();setBusy(true);setError('');try{const r=await api('/auth/two-factor/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({challenge:twoFactorChallenge,code:twoFactorCode})});saveSession(r.data);onLogin(r.data.user);}catch(err){setError(err.message);}finally{setBusy(false);}};
  const acceptInvitation=async e=>{e.preventDefault();setBusy(true);setError('');setNotice('');try{if(newPassword!==confirmNewPassword)throw new Error('New password values do not match.');const passwordError=passwordPolicyError(newPassword);if(passwordError)throw new Error(passwordError);const r=await post('/auth/invitations/accept',{token:inviteToken,newPassword});window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}`);setInviteToken('');setNewPassword('');setConfirmNewPassword('');setForm(previous=>({...previous,email:r.data?.email||previous.email,password:''}));setMode('login');setNotice(r.message||'Invitation accepted. You can now sign in.');}catch(err){setError(err.message);}finally{setBusy(false);}};
  const leaveInvitation=()=>{window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}`);setInviteToken('');setNewPassword('');setConfirmNewPassword('');setError('');setMode('login');};
  const requestReset=async e=>{e.preventDefault();setBusy(true);setError('');setNotice('');try{const r=await api('/auth/password-reset/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:resetEmail})});setNotice(r.message||'If an active account exists, reset instructions have been sent.');if(r.data?.resetToken)setResetToken(r.data.resetToken);setMode(r.data?.resetToken?'reset-confirm':'reset-confirm');}catch(err){setError(err.message);}finally{setBusy(false);}};
  const confirmReset=async e=>{e.preventDefault();setBusy(true);setError('');try{const passwordError=passwordPolicyError(newPassword);if(passwordError)throw new Error(passwordError);const r=await api('/auth/password-reset/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:resetToken,newPassword})});setNotice(r.message||'Password reset successfully.');setMode('login');setResetToken('');setNewPassword('');}catch(err){setError(err.message);}finally{setBusy(false);}};
  return <Localized><main className="auth-shell">
    <section className="auth-layout">
      <aside className="auth-showcase">
        <div className="auth-brand"><img className="brand-logo" src="/jt-transfer-wordmark.png" alt="JT Transfer"/></div>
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
        {mode==='invite'&&<>
          <div className="auth-kicker">TEAM INVITATION</div><h1>Set up your account.</h1><p className="muted">Choose a strong password to accept the invitation. After acceptance, use Account Security to activate the account and unlock the workspace.</p>
          <form onSubmit={acceptInvitation} className="auth-form"><Field label="New password"><input autoComplete="new-password" type="password" minLength={12} maxLength={72} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></Field><Field label="Confirm new password"><input autoComplete="new-password" type="password" minLength={12} maxLength={72} required value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)}/></Field>{error&&<div className="error-box"><AlertTriangle size={18}/><span>{error}</span></div>}<Button type="submit" disabled={busy||!secureTransport}>{busy?'Accepting invitation…':'Accept invitation'}</Button><button type="button" className="text-link auth-reset-link" onClick={leaveInvitation}>Back to sign in</button></form>
        </>}
        {mode==='login'&&<>
          <div className="auth-kicker">AUTHORIZED WORKSPACE</div><h1>Welcome back.</h1><p className="muted">Sign in to manage transfers, agent wallets and financial records.</p>
          <form onSubmit={submit} className="auth-form">
            <Field label="Email address"><input autoComplete="username" type="email" placeholder="name@company.com" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></Field>
            <Field label="Password"><input autoComplete="current-password" type="password" placeholder="Enter your password" maxLength={72} required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></Field>
            {error&&<div className="error-box"><AlertTriangle size={18}/><span>{error}</span></div>}
            <Button type="submit" disabled={busy||!secureTransport}>{busy?'Signing in…':'Sign in securely'}</Button>
            <button type="button" className="text-link auth-reset-link" onClick={()=>{setError('');setNotice('');setResetEmail(form.email);setMode('reset-request');}}>Forgot password?</button>
          </form>
        </>}
        {mode==='two-factor'&&<>
          <div className="auth-kicker">TWO-FACTOR VERIFICATION</div><h1>Confirm your identity.</h1><p className="muted">Enter the six-digit code from your authenticator app, or use a one-time recovery code.</p>
          <form onSubmit={verifyTwoFactor} className="auth-form">
            <Field label="Authenticator or recovery code"><input autoComplete="one-time-code" type="text" required value={twoFactorCode} onChange={e=>setTwoFactorCode(e.target.value.trim())}/></Field>
            {error&&<div className="error-box"><AlertTriangle size={18}/><span>{error}</span></div>}
            <Button type="submit" disabled={busy||!secureTransport}>{busy?'Verifying…':'Verify and sign in'}</Button>
            <button type="button" className="text-link auth-reset-link" onClick={()=>{setMode('login');setTwoFactorChallenge('');setTwoFactorCode('');setError('');}}>Back to sign in</button>
          </form>
        </>}
        {mode==='reset-request'&&<>
          <div className="auth-kicker">ACCOUNT RECOVERY</div><h1>Reset password.</h1><p className="muted">Enter your account email. Reset instructions will be sent for active or pending accounts.</p>
          <form onSubmit={requestReset} className="auth-form"><Field label="Email address"><input autoComplete="email" type="email" required value={resetEmail} onChange={e=>setResetEmail(e.target.value)}/></Field>{error&&<div className="error-box"><AlertTriangle size={18}/>{error}</div>}<Button type="submit" disabled={busy||!secureTransport}>{busy?'Requesting…':'Send reset instructions'}</Button><button type="button" className="text-link auth-reset-link" onClick={()=>setMode('login')}>Back to sign in</button></form>
        </>}
        {mode==='reset-confirm'&&<>
          <div className="auth-kicker">ACCOUNT RECOVERY</div><h1>Choose a new password.</h1><p className="muted">Enter the reset token delivered to you and a new password.</p>
          {notice&&<div className="info-note">{notice}</div>}
          <form onSubmit={confirmReset} className="auth-form"><Field label="Reset token"><input required value={resetToken} onChange={e=>setResetToken(e.target.value)}/></Field><Field label="New password"><input autoComplete="new-password" type="password" minLength={12} maxLength={72} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></Field>{error&&<div className="error-box"><AlertTriangle size={18}/>{error}</div>}<Button type="submit" disabled={busy||!secureTransport}>{busy?'Resetting…':'Reset password'}</Button><button type="button" className="text-link auth-reset-link" onClick={()=>setMode('login')}>Back to sign in</button></form>
        </>}
        {notice&&mode==='login'&&<div className="info-note">{notice}</div>}
        <div className="auth-foot"><ShieldCheck size={16}/> Protected access · Authorized users only</div>
      </div>
    </section>
    <div className="auth-bottom">JT Transfer <span>•</span> Created by Alhassan Trawally</div>
  </main></Localized>;
}

export default function App() {
  const [user,setUser]=useState(cachedUser()); const [booting,setBooting]=useState(!!sessionStorage.getItem('jm_access')); const [page,setPage]=useState('Overview'); const [mobileOpen,setMobileOpen]=useState(false); const [toast,setToast]=useState('');
  useEffect(()=>{const expired=()=>{setUser(null);setToast('Your session expired. Please sign in again.');};window.addEventListener('jm:session-expired',expired);return()=>window.removeEventListener('jm:session-expired',expired);},[]);
  useEffect(()=>{let alive=true;const init=async()=>{if(!sessionStorage.getItem('jm_access')){setBooting(false);return;}try{const r=await get('/auth/me');if(alive){setUser(r.data);sessionStorage.setItem('jm_user',JSON.stringify(r.data));}}catch(error){if(error.status===401||['INVALID_REFRESH_TOKEN','INVALID_TOKEN'].includes(error.code)){clearSession();if(alive)setUser(null);}else if(alive){setToast(error.status>=500?`${error.message} Reference ID: ${error.requestId||'not provided'}.`:error.message);}}finally{if(alive)setBooting(false);}};init();return()=>{alive=false};},[]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(t);},[toast]);
  const logout=async()=>{try{await api('/auth/logout',{method:'POST'});}catch{ /* local logout remains authoritative when server logout fails. */ }clearSession();setUser(null);setPage('Overview');};
  if(booting)return <Localized><div className="loading-screen"><div className="brand-mark">J</div><span>Preparing your workspace…</span></div></Localized>;
  if(!user)return <Login onLogin={setUser}/>;
  const passwordChanged=()=>{clearSession();setUser(null);setPage('Overview');setToast('Password changed. Please sign in again.')};
  return <Workspace user={user} onUserUpdate={setUser} page={page} setPage={setPage} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onLogout={logout} onPasswordChanged={passwordChanged} notify={setToast} toast={toast}/>;
}

function Workspace({user,onUserUpdate,page,setPage,mobileOpen,setMobileOpen,onLogout,onPasswordChanged,notify,toast}) {
  const { t } = useI18n();
  const role=user.role; const isAdmin=['SUPER_ADMIN','ADMIN'].includes(role); const isSuper=role==='SUPER_ADMIN'; const isAgent=role==='AGENT'; const isCustomer=role==='CUSTOMER'; const isApproved=user.status==='ACTIVE'; const can=useCallback(p=>isSuper||(Array.isArray(user.permissions)&&user.permissions.includes(p)),[isSuper,user.permissions]);
  const [data,setData]=useState({transfers:[],receipts:[],wallets:[],fundings:[],users:[],pendingUsers:[],activeAgents:[],transferAgents:[],payments:[],rates:[],ledger:[],notifications:[],notificationUnreadCount:0,pendingFundingCount:null,audit:[],summary:[],transferStats:null});
  const [pagination,setPagination]=useState({}); const [pageNumbers,setPageNumbers]=useState({});
  const [transferFilters,setTransferFilters]=useState(createTransferFilters);
  const [archiveView,setArchiveView]=useState('archived');
  const [teamView,setTeamView]=useState('all');
  const [historyResourceType,setHistoryResourceType]=useState('');
  const [historyResourceId,setHistoryResourceId]=useState('');
  const [sidebarCollapsed,setSidebarCollapsed]=useState(false);
  const [profileMenuOpen,setProfileMenuOpen]=useState(false);
  const [supportMenuOpen,setSupportMenuOpen]=useState(false);
  const profileMenuRef=useRef(null);
  const supportMenuRef=useRef(null);
  const [createdInvitation,setCreatedInvitation]=useState(null);
  const [loading,setLoading]=useState(true); const [pendingKeys,setPendingKeys]=useState(new Set()); const [loadErrors,setLoadErrors]=useState([]); const [search,setSearch]=useState(''); const [filterQuery,setFilterQuery]=useState(''); const [modal,setModal]=useState(''); const [selected,setSelected]=useState(null); const [refreshKey,setRefreshKey]=useState(0); const [busy,setBusy]=useState(false); const requestSequence=useRef(new Map()); const fullRefreshSequence=useRef(0);
  const [chatUnreadCount,setChatUnreadCount]=useState(0);
  const pageNumbersRef=useRef(pageNumbers); pageNumbersRef.current=pageNumbers;
  const filterQueryRef=useRef(filterQuery); filterQueryRef.current=filterQuery;
  const transferFiltersRef=useRef(transferFilters); transferFiltersRef.current=transferFilters;
  const previousQueryState=useRef({pageNumbers,filterQuery,transferFilters});
  const previousPageState=useRef({page,teamView,archiveView});
  const loadingRef=useRef(loading);
  loadingRef.current=loading;
  const realtimeResyncPending=useRef(false);
  useEffect(()=>{
    const closeProfileMenu=event=>{
      if(event.type==='keydown'&&event.key==='Escape'){setProfileMenuOpen(false);return;}
      if(event.type==='pointerdown'&&!profileMenuRef.current?.contains(event.target))setProfileMenuOpen(false);
    };
    const closeSupportMenu=event=>{
      if(event.type==='keydown'&&event.key==='Escape'){setSupportMenuOpen(false);return;}
      if(event.type==='pointerdown'&&!supportMenuRef.current?.contains(event.target))setSupportMenuOpen(false);
    };
    document.addEventListener('pointerdown',closeProfileMenu);
    document.addEventListener('pointerdown',closeSupportMenu);
    document.addEventListener('keydown',closeProfileMenu);
    document.addEventListener('keydown',closeSupportMenu);
    return()=>{
      document.removeEventListener('pointerdown',closeProfileMenu);
      document.removeEventListener('pointerdown',closeSupportMenu);
      document.removeEventListener('keydown',closeProfileMenu);
      document.removeEventListener('keydown',closeSupportMenu);
    };
  },[]);
  const refresh=useCallback(async({keys,fresh=false}={})=>{
    if(!isApproved){setLoading(false);setPendingKeys(new Set());setLoadErrors([]);return true;}
    const jobs=[['notifications','/notifications',true]];
    if(isAdmin){
      jobs.push(['summary','/wallets/summary',false]);
      if(can('WALLETS_READ'))jobs.push(['fundings','/wallets/fundings',true]);
      if(can('TRANSFERS_READ'))jobs.push(['transfers',page==='Archive'?`/transfers/archive?view=${archiveView}`:'/transfers',true],['payments','/payments',true],['transferStats','/transfers/summary',false]);
      if(can('TRANSFERS_CREATE')||can('TRANSFERS_ASSIGN'))jobs.push(['transferAgents','/transfers/agents',false]);
      if(can('USERS_READ'))jobs.push(['users',teamView==='active-agents'?'/users?role=AGENT&status=ACTIVE':teamView==='archive'?'/users?status=DISABLED':'/users?status=NOT_DISABLED',true],['pendingUsers','/users?status=PENDING',true],['activeAgents','/users?role=AGENT&status=ACTIVE&limit=1',false]);
      if(can('RATES_READ'))jobs.push(['rates','/rates',true]);
      if(can('LEDGER_READ'))jobs.push(['ledger','/ledger',true]);
      if(can('AUDIT_READ')){
        const params=new URLSearchParams();
        if(historyResourceType)params.set('resourceType',historyResourceType);
        if(historyResourceId.trim())params.set('resourceId',historyResourceId.trim());
        jobs.push(['audit',params.size?`/audit-logs?${params.toString()}`:'/audit-logs',true]);
      }
    }
    if(isAgent)jobs.push(['fundings','/wallets/fundings',true],['pendingFundingCount','/wallets/fundings?status=PENDING_CONFIRMATION&limit=1',false],['transfers',page==='Archive'?`/transfers/archive?view=${archiveView}`:'/transfers',true],['transferStats','/transfers/summary',false],['wallets','/wallets/mine',false],['payments','/payments/mine',true],['ledger','/ledger/mine',true]);
    if(isCustomer)jobs.push(['transfers',page==='Archive'?`/transfers/archive?view=${archiveView}`:'/transfers',true],['receipts','/transfers/my/receipts',true],['transferStats','/transfers/summary',false]);
    const selectedJobs=keys?jobs.filter(([key])=>keys.includes(key)):jobs;
    if(!selectedJobs.length)return true;
    const requestIds=new Map();
    selectedJobs.forEach(([key])=>{
      const requestId=(requestSequence.current.get(key)||0)+1;
      requestSequence.current.set(key,requestId);
      requestIds.set(key,requestId);
    });
    const isCurrentRequest=key=>requestSequence.current.get(key)===requestIds.get(key);
    const fullRequestId=keys?null:++fullRefreshSequence.current;
    if(!keys)setLoading(true);
    if(keys)setLoadErrors(previous=>previous.filter(error=>!keys.includes(error.key)));
    else setLoadErrors([]);
    setPendingKeys(previous=>new Set([...previous,...selectedJobs.map(([key])=>key)]));
    const errors=[];
    await Promise.all(selectedJobs.map(async([key,path,paged])=>{
      try{
        const [requestPath,queryString='']=path.split('?');
        const params=new URLSearchParams(queryString);
        if(paged){params.set('page',String(pageNumbersRef.current[key]||1));params.set('limit','25');}
        if(key==='transfers'&&page==='Archive'){
          if(filterQueryRef.current)params.set('q',filterQueryRef.current);
        }else         if(['transfers','receipts'].includes(key)){
          const queryFilters=page==='Archive'
            ? {...transferFiltersRef.current,status:archiveView==='archived'?'ARCHIVE':''}
            : transferFiltersRef.current;
          addTransferQueryFilters(params,queryFilters,filterQueryRef.current);
        }
        const url=params.size?`${requestPath}?${params.toString()}`:requestPath;
        const response=await get(url,{fresh}); const payload=response.data;
        if(key==='transferStats'){
          if(!payload||!Number.isSafeInteger(payload.total)||!payload.byStatus||typeof payload.byStatus!=='object')throw new Error('The API returned an unexpected transfer summary.');
          if(isCurrentRequest(key))setData(previous=>({...previous,transferStats:payload}));
          return;
        }
        if(key==='pendingFundingCount'){
          const count=response.pagination?.total;
          if(!Number.isSafeInteger(count)||count<0)throw new Error('The API returned an unexpected pending-funding count.');
          if(isCurrentRequest(key))setData(previous=>({...previous,pendingFundingCount:count}));
          return;
        }
        if(key==='notifications'){
          if(!Number.isSafeInteger(response.unreadCount)||response.unreadCount<0)throw new Error('The API returned an unexpected notification count.');
          if(isCurrentRequest(key))setData(previous=>({...previous,notificationUnreadCount:response.unreadCount}));
        }
        const rows=Array.isArray(payload)?payload:Array.isArray(payload?.items)?payload.items:Array.isArray(payload?.wallets)?payload.wallets:null;
        if(!rows)throw new Error('The API returned an unexpected response shape.');
        if(isCurrentRequest(key)){
          setData(previous=>({...previous,[key]:rows}));
          setPagination(previous=>({...previous,[key]:response.pagination||{page:1,limit:Math.max(rows.length,25),total:rows.length}}));
        }
      }catch(error){
        if(!isCurrentRequest(key))return;
        const loadError={
          key,
          path,
          message:error.code==='DATABASE_UNAVAILABLE'
            ? 'The database is temporarily unavailable. Please try again.'
            : error.message,
          requestId:error.requestId
        };
        errors.push(loadError);
      }finally{
        if(isCurrentRequest(key)){
          setPendingKeys(previous=>{const next=new Set(previous);next.delete(key);return next;});
        }
      }
    }));
    setLoadErrors(previous=>{
      const next=new Map(previous.map(error=>[error.key,error]));
      selectedJobs.forEach(([key])=>{if(isCurrentRequest(key))next.delete(key);});
      errors.forEach(error=>{if(isCurrentRequest(error.key))next.set(error.key,error);});
      return [...next.values()];
    });
    if(!keys&&fullRequestId===fullRefreshSequence.current)setLoading(false);
    return errors.length===0;
  },[isAdmin,isAgent,isCustomer,isApproved,can,teamView,page,archiveView,historyResourceType,historyResourceId]);
  const refreshRef=useRef(refresh);
  refreshRef.current=refresh;
  useEffect(()=>{
    if(!isApproved)return undefined;
    let active=true;
    let adapter=null;
    let connectionNoticeShown=false;
    const handleActivity=createRealtimeActivityHandler(keys=>{
      refreshRef.current({keys,fresh:true});
      window.dispatchEvent(new CustomEvent('jm:realtime-activity',{detail:{keys}}));
    });
    const onConnect=()=>{
      connectionNoticeShown=false;
      if(loadingRef.current)realtimeResyncPending.current=true;
      else refreshRef.current({keys:REALTIME_ALLOWED_KEYS,fresh:true});
    };
    const onConnectError=()=>{
      if(connectionNoticeShown)return;
      connectionNoticeShown=true;
      console.warn('Live updates are unavailable; workspace data remains available through manual refresh.');
    };
    const start=async()=>{
      try{
        adapter=await connectRealtime(getAccessToken());
        if(!active||!adapter)return;
        adapter.on('activity',handleActivity);
        adapter.on('connect',onConnect);
        adapter.on('connect_error',onConnectError);
        if(adapter.connected)onConnect();
      }catch(error){
        if(active){
          console.error('Realtime client initialization failed:',error);
        }
      }
    };
    start();
    return()=>{
      active=false;
      if(adapter){
        adapter.off('activity',handleActivity);
        adapter.off('connect',onConnect);
        adapter.off('connect_error',onConnectError);
      }
      disconnectRealtime();
    };
  },[isApproved,notify]);
  useEffect(()=>{
    if(!loading&&realtimeResyncPending.current){
      realtimeResyncPending.current=false;
      refreshRef.current({keys:REALTIME_ALLOWED_KEYS,fresh:true});
    }
  },[loading]);
  useEffect(()=>{
    if(!isApproved)return undefined;
    let active=true;
    const loadUnread=async()=>{
      try{
        const response=await get('/chat/conversations');
        if(active)setChatUnreadCount((response.data||[]).reduce((total,row)=>total+(Number(row.unreadCount)||0),0));
      }catch{/* Chat unread fallback is refreshed by the next interval. */}
    };
    const realtimeRefresh=event=>{
      if(event.detail?.keys?.some(key=>['chats','chatUnreadCount','notifications'].includes(key)))void loadUnread();
    };
    void loadUnread();
    const timer=window.setInterval(loadUnread,5000);
    window.addEventListener('jm:realtime-activity',realtimeRefresh);
    return()=>{
      active=false;
      window.clearInterval(timer);
      window.removeEventListener('jm:realtime-activity',realtimeRefresh);
    };
  },[isApproved]);
  useEffect(()=>{const timer=window.setTimeout(()=>setFilterQuery(search.trim()),300);return()=>window.clearTimeout(timer);},[search]);
  const changePage=(key,nextPage)=>setPageNumbers(previous=>({...previous,[key]:nextPage}));
  const changeHistoryResourceType=value=>{setHistoryResourceType(value);setPageNumbers(previous=>({...previous,audit:1}));};
  const changeHistoryResourceId=value=>{setHistoryResourceId(value);setPageNumbers(previous=>({...previous,audit:1}));};
  const updateTransferSearch=value=>{setSearch(value);setPageNumbers(previous=>({...previous,transfers:1,receipts:1}));};
  const updateTransferFilters=update=>{setTransferFilters(previous=>typeof update==='function'?update(previous):update);setPageNumbers(previous=>({...previous,transfers:1,receipts:1}));};
  const openOverviewStat=action=>{
    if(action==='transfers'||action==='pending-transfers'){
      setSearch('');
      updateTransferFilters({
        status:action==='pending-transfers'?'PENDING_APPROVAL':'',
        view:action==='pending-transfers'?'AWAITING_APPROVAL':'ALL',
        period:'allTime',
        fromDate:'',
        toDate:'',
        sort:'priority'
      });
      setPage('Transfers');
      return;
    }
    if(action==='payments'){setPage('Payments');return;}
    if(action==='payouts'){setPage('Payouts');return;}
    if(action==='fundings'){setPage('Funding');return;}
    if(action==='receipts'){setPage('My Receipts');return;}
    if(action==='notifications'){setPage('Notifications');return;}
    if(action==='wallets'){setPage('Wallets');return;}
    if(action==='active-agents'){setTeamView('active-agents');setPage('Team & Access');}
  };
  useEffect(()=>{refreshRef.current({fresh:true});},[refreshKey]);
  useEffect(()=>{
    const previous=previousPageState.current;
    const pageChanged=previous.page!==page;
    const teamChanged=previous.teamView!==teamView;
    const archiveChanged=previous.archiveView!==archiveView;
    previousPageState.current={page,teamView,archiveView};
    if((page==='Archive'||previous.page==='Archive')&&(pageChanged||archiveChanged)) {
      refresh({keys:['transfers']});
    }
    if(page==='Team & Access'&&(pageChanged||teamChanged)) {
      refresh({keys:['users','pendingUsers','activeAgents']});
    }
  },[page,teamView,archiveView,refresh]);
  useEffect(()=>{
    const previous=previousQueryState.current;
    const changedKeys=Object.keys(pageNumbers).filter(key=>pageNumbers[key]!==previous.pageNumbers[key]);
    if(filterQuery!==previous.filterQuery&&['SUPER_ADMIN','ADMIN','AGENT','CUSTOMER'].includes(role))changedKeys.push('transfers',...(isCustomer?['receipts']:[]));
    if(JSON.stringify(transferFilters)!==JSON.stringify(previous.transferFilters))changedKeys.push('transfers',...(isCustomer?['receipts']:[]));
    previousQueryState.current={pageNumbers,filterQuery,transferFilters};
    const authorizedKeys=new Set(isAdmin?['notifications','fundings','summary','wallets','transfers','payments','users','pendingUsers','activeAgents','rates','ledger','audit','transferStats']:isAgent?['notifications','fundings','pendingFundingCount','transfers','transferStats','wallets','payments','ledger']:isCustomer?['notifications','transfers','receipts','transferStats']:[]);
    const keys=[...new Set(changedKeys)].filter(key=>authorizedKeys.has(key));
    if(keys.length)refresh({keys});
  },[pageNumbers,filterQuery,transferFilters,role,isAdmin,isAgent,isCustomer,refresh]);
  const run=async(fn,{resetPages=[],successMessage='Changes saved successfully.',throwOnError=false}={})=>{setBusy(true);try{const result=await fn();if(resetPages.length){const next={...pageNumbersRef.current};resetPages.forEach(key=>{next[key]=1;});pageNumbersRef.current=next;setPageNumbers(next);previousQueryState.current={...previousQueryState.current,pageNumbers:next};}const keys=refreshKeysForPage(page);if(keys.length)await refresh({fresh:true,keys});setModal('');setSelected(null);notify(successMessage);return result;}catch(e){const detail=e.requestId?`${e.message} Request ID: ${e.requestId}`:e.message;notify(detail);if(throwOnError)throw e;return null;}finally{setBusy(false);}};
  const canReadTransferArchive=!isAdmin||can('TRANSFERS_READ');
  const hasWalletAccess=isAdmin;
  const nav=isApproved?[
    {group:'WORKSPACE',items:[
      ['Overview',LayoutDashboard],
      ...(isCustomer?[['Transfers',ArrowLeftRight],['My Receipts',FileText]]:isAgent?[['Transfers',ArrowLeftRight],['My Wallet',Wallet],['Funding',HandCoins],['Payouts',ArrowUpRight]]:[...(can('TRANSFERS_READ')?[['Transfers',ArrowLeftRight],['Payments',ArrowUpRight]]:[]),...(hasWalletAccess?[['Wallets',Wallet],['Funding',HandCoins]]:[])])
    ]},
    ...(isAdmin?[{group:'MANAGEMENT',items:[...(can('USERS_READ')?[['Team & Access',Users]]:[]),...(can('RATES_READ')?[['Exchange Rates',Coins]]:[]),...(can('BUSINESS_SETTINGS_WRITE')?[['Business Profile',Building2]]:[]),...(can('LEDGER_READ')?[['Ledger',ClipboardList]]:[]),...(can('AUDIT_READ')?[['History',ShieldCheck]]:[])]}]:[]),
    {group:'PERSONAL',items:[...(canReadTransferArchive?[['Archive',ArchiveIcon]]:[]),['Notifications',Bell],['Account Security',ShieldCheck]]}
  ]:[{group:'PERSONAL',items:[['Account Security',ShieldCheck]]}];
  const allowedPages=nav.flatMap(g=>g.items.map(i=>i[0]));const activePage=isApproved?(allowedPages.includes(page)?page:'Overview'):'Account Security';
  const notificationUnreadCount=Number(data.notificationUnreadCount)||0;
  const unread=notificationUnreadCount;
  const mobilePrimaryItems=isAgent
    ? [['Overview',LayoutDashboard],['Transfers',ArrowLeftRight],['My Wallet',Wallet],['Notifications',Bell],['More',Menu]]
    : isCustomer
      ? [['Overview',LayoutDashboard],['Transfers',ArrowLeftRight],['My Receipts',FileText],['Notifications',Bell],['More',Menu]]
      : [
        ['Overview',LayoutDashboard],
        ...(can('TRANSFERS_READ')?[['Transfers',ArrowLeftRight]]:[]),
        ...(hasWalletAccess?[['Wallets',Wallet]]:[]),
        ['Notifications',Bell],
        ['More',Menu]
      ];
  const refreshWorkspace=async()=>{
    setRefreshKey(key=>key+1);
    try{
      const response=await get('/auth/me');
      sessionStorage.setItem('jm_user',JSON.stringify(response.data));
      onUserUpdate(response.data);
    }catch(error){notify(error.message);}
  };
  const heading=activePage==='Overview'?'Overview':activePage;
  return <Localized><div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className={`sidebar ${mobileOpen?'open':''} ${sidebarCollapsed?'collapsed':''}`}>
      <div className="side-brand"><button type="button" className="side-brand-home" aria-label={t(isApproved?'Go to Overview':'Go to Account Security')} onClick={()=>{setPage(isApproved?'Overview':'Account Security');setMobileOpen(false);setProfileMenuOpen(false);setSupportMenuOpen(false);}}><img className="brand-logo side-brand-wordmark" src="/jt-transfer-wordmark.png" alt="" aria-hidden="true"/><img className="brand-logo side-brand-mark" src="/jt-transfer-mark.png" alt="" aria-hidden="true"/></button><button className="sidebar-collapse-toggle icon-btn" aria-label={sidebarCollapsed?t('Expand navigation'):t('Collapse navigation')} aria-expanded={!sidebarCollapsed} onClick={()=>setSidebarCollapsed(collapsed=>!collapsed)}>{sidebarCollapsed?<ChevronRight size={19}/>:<ChevronLeft size={19}/>}</button><button className="mobile-close icon-btn" aria-label={t('Close navigation')} onClick={()=>setMobileOpen(false)}><X/></button></div>
      <div className="workspace-label"><span className="workspace-dot"/> OPERATIONS WORKSPACE</div>
      <nav aria-label={t('Workspace navigation')}>{nav.map(group=><div className="nav-group" key={group.group}><div className="nav-caption">{group.group}</div>{group.items.map(([label,IconComp])=><button key={label} title={sidebarCollapsed?t(label):undefined} aria-current={activePage===label?'page':undefined} className={`nav-item ${activePage===label?'active':''}`} onClick={()=>{if(label==='Team & Access')setTeamView('all');setPage(label);setMobileOpen(false);}}><Icon icon={IconComp}/><span>{label}</span>{label==='Notifications'&&(notificationUnreadCount+chatUnreadCount)>0&&<em>{notificationUnreadCount+chatUnreadCount}</em>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="side-user"><div className="avatar">{(user.name||'U').slice(0,1).toUpperCase()}</div><div className="side-user-meta"><b>{user.name}</b><small>{roleLabel(role)}</small></div><button className="icon-btn logout-icon" title="Sign out" onClick={onLogout}><LogOut size={17}/></button></div></div>
    </aside>
    {mobileOpen&&<div className="mobile-scrim" onClick={()=>setMobileOpen(false)}/>}
    <main id="main-content" tabIndex="-1" className={`main-area ${sidebarCollapsed?'sidebar-collapsed':''}`}><header className="topbar"><div className="top-left"><button className="sidebar-toggle icon-btn" aria-label={mobileOpen?t('Close navigation'):t('Open navigation')} aria-expanded={mobileOpen} onClick={()=>setMobileOpen(open=>!open)}><Menu/></button><div className="breadcrumbs">Workspace <span>/</span> <b>{heading}</b></div></div>    <div className="top-actions"><LanguageToggle/><div className="support-menu" ref={supportMenuRef}><button className="support-menu-trigger" aria-label="Help and support" aria-haspopup="dialog" aria-expanded={supportMenuOpen} onClick={()=>setSupportMenuOpen(open=>!open)}><CircleHelp size={15}/><span>Help</span></button>{supportMenuOpen&&<div className="support-popover" role="dialog" aria-label="Workspace support"><div className="support-popover-icon"><CircleHelp size={18}/></div><div><b>Need assistance?</b><p>Contact your system administrator for account or access support.</p></div></div>}</div><div className="secure-pill"><ShieldCheck size={14}/> Secure workspace</div>    {isApproved&&<button className="icon-btn notification-btn" onClick={()=>setPage('Notifications')} title="Notifications"><Bell size={19}/>{notificationUnreadCount>0&&<b>{notificationUnreadCount>99?'99+':notificationUnreadCount}</b>}</button>}<div className="top-divider"/><div className="profile-menu" ref={profileMenuRef}><button className="top-profile" aria-label={t('Account menu')} aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={()=>setProfileMenuOpen(open=>!open)}><div className="avatar small">{(user.name||'U').slice(0,1).toUpperCase()}</div><div><b>{user.name}</b><small>{roleLabel(role)}</small></div><ChevronDown size={15}/></button>{profileMenuOpen&&<div className="profile-menu-items" role="menu"><button role="menuitem" onClick={()=>{setPage('Account Security');setProfileMenuOpen(false);}}><ShieldCheck size={16}/> Account security</button><button role="menuitem" onClick={()=>{setProfileMenuOpen(false);onLogout();}}><LogOut size={16}/> Sign out</button></div>}</div></div></header>
      <div className="content-area"><div className="page-heading"><div><div className="eyebrow">{activePage==='Overview'?'GOOD TO SEE YOU':`JOMMA-MT / ${activePage.toUpperCase()}`}</div><h1>{activePage==='Overview'?`Good ${new Date().getHours()<12?'morning':new Date().getHours()<18?'afternoon':'evening'}, ${firstName(user.name)}.`:activePage}</h1><p>{pageDescription(activePage,role)}</p></div><div className="heading-actions"><Button variant="secondary" size="small" icon={RefreshCw} onClick={refreshWorkspace}>Refresh</Button>{isApproved&&activePage==='Transfers'&&(isCustomer||isAgent||(isAdmin&&can('TRANSFERS_CREATE')&&can('TRANSFERS_ASSIGN')))&&<Button size="small" icon={Plus} onClick={()=>setModal('transfer')}>New transfer</Button>}</div></div>
      {!isApproved&&<div className="approval-notice" role="status"><ShieldCheck size={19}/><div><b>Activate your account</b><p>Open Account Security and use Activate account. Changing the initial password is recommended, but not required for activation.</p></div></div>}
      {loadErrors.length>0&&<div className="load-error" role="alert"><div><b>Some workspace information could not be loaded.</b><p>{loadErrors.map(error=>`${error.path}: ${error.message}${error.requestId?` (Reference ID: ${error.requestId})`:''}`).join(' · ')}</p></div><Button variant="secondary" size="small" onClick={()=>setRefreshKey(k=>k+1)}>Try again</Button></div>}
      {loading?<div className="skeleton-grid" aria-label="Loading workspace data"><div/><div/><div/><div/><div/></div>:<>
        {activePage==='Overview'&&<Overview user={user} data={data} pagination={pagination} isAdmin={isAdmin} isSuperAdmin={isSuper} isAgent={isAgent} canReadWallets={!isAdmin||can('WALLETS_READ')} canReadTransfers={!isAdmin||can('TRANSFERS_READ')} canReadUsers={!isAdmin||can('USERS_READ')} loadingWalletSummary={pendingKeys.has('summary')&&!data.summary.length} walletSummaryError={loadErrors.find(error=>error.key==='summary')} canCreateTransfer={isApproved&&(!isAdmin||(can('TRANSFERS_CREATE')&&can('TRANSFERS_ASSIGN')))} canFund={isApproved&&(!isAdmin||can('WALLETS_FUND'))} canManageUsers={!isAdmin||can('USERS_READ')} setPage={setPage} setModal={setModal} setSelected={setSelected} onStatClick={openOverviewStat}/>}
        {activePage==='Transfers'&&<Transfers data={data} role={role} user={user} search={search} setSearch={updateTransferSearch} filters={transferFilters} setFilters={updateTransferFilters} setModal={setModal} setSelected={setSelected} run={run} notify={notify} busy={busy} pagination={pagination.transfers} onPageChange={next=>changePage('transfers',next)}/>}
        {activePage==='Archive'&&<Transfers data={data} role={role} user={user} search={search} setSearch={updateTransferSearch} filters={transferFilters} setFilters={updateTransferFilters} setModal={setModal} setSelected={setSelected} run={run} notify={notify} busy={busy} pagination={pagination.transfers} onPageChange={next=>changePage('transfers',next)} archiveMode archiveView={archiveView} setArchiveView={setArchiveView}/>}
        {activePage==='My Receipts'&&<Transfers data={{...data,transfers:data.receipts}} role={role} user={user} search={search} setSearch={updateTransferSearch} filters={transferFilters} setFilters={updateTransferFilters} setModal={setModal} setSelected={setSelected} run={run} notify={notify} busy={busy} receiptsOnly pagination={pagination.receipts} onPageChange={next=>changePage('receipts',next)}/>}
        {activePage==='Wallets'&&<Wallets data={data} setModal={setModal} setSelected={setSelected} isSuperAdmin={isSuper} canAdjust={isApproved&&can('WALLETS_ADJUST')} userId={user.id} notify={notify}/>}
        {activePage==='My Wallet'&&<Wallets data={data} isAgent userId={user.id} notify={notify}/>}
        {activePage==='Funding'&&<Funding data={data} role={role} user={user} accountApproved={isApproved} canFund={isApproved&&can('WALLETS_FUND')} canAdjust={isApproved&&can('WALLETS_ADJUST')} setModal={setModal} setSelected={setSelected} run={run} pagination={pagination.fundings} onPageChange={next=>changePage('fundings',next)} busy={busy}/>}
        {(activePage==='Payments'||activePage==='Payouts')&&<Payments data={data} isAgent={isAgent} notify={notify} pagination={pagination.payments} onPageChange={next=>changePage('payments',next)}/>}
        {activePage==='Team & Access'&&<Team data={data} isSuper={isSuper} canWrite={can('USERS_WRITE')} activeAgentsOnly={teamView==='active-agents'} teamView={teamView} setTeamView={setTeamView} setModal={setModal} setSelected={setSelected} run={run} onInvitationCreated={setCreatedInvitation} pagination={pagination.users} onPageChange={next=>changePage('users',next)} pendingPagination={pagination.pendingUsers} onPendingPageChange={next=>changePage('pendingUsers',next)}/>}
        {activePage==='Exchange Rates'&&<Rates data={data} canWrite={can('RATES_WRITE')} setModal={setModal} setSelected={setSelected} pagination={pagination.rates} onPageChange={next=>changePage('rates',next)}/>}
        {activePage==='Business Profile'&&<BusinessProfile notify={notify}/>}
        {activePage==='Ledger'&&<Ledger data={data} pagination={pagination.ledger} onPageChange={next=>changePage('ledger',next)}/>}
        {activePage==='History'&&<History data={data} pagination={pagination.audit} onPageChange={next=>changePage('audit',next)} resourceType={historyResourceType} setResourceType={changeHistoryResourceType} resourceId={historyResourceId} setResourceId={changeHistoryResourceId}/>}
        {activePage==='Notifications'&&<Notifications user={user} data={data} run={run} notify={notify} onUnreadCountChange={setChatUnreadCount} setPage={setPage} notificationUnreadCount={notificationUnreadCount} chatUnreadCount={chatUnreadCount} pagination={pagination.notifications} onPageChange={next=>changePage('notifications',next)}/>}
        {activePage==='Account Security'&&<ChangePassword user={user} onChanged={onPasswordChanged} onProfileUpdated={profile=>{onUserUpdate(profile);sessionStorage.setItem('jm_user',JSON.stringify(profile));}} onLogout={onLogout}/>}
      </>}
      <footer className="page-footer"><span>© {new Date().getFullYear()} JT Transfer</span><span>Created by Alhassan Trawally</span><span>Version 1.0.0</span></footer>
      </div>
    </main>
    {isApproved&&<nav className="mobile-bottom-nav" aria-label={t('Mobile navigation')}>
      {mobilePrimaryItems.map(([label,IconComp])=>{
        const active=label==='More'?mobileOpen:activePage===label;
        return <button type="button" key={label} className={active?'active':''} aria-current={active&&label!== 'More'?'page':undefined} onClick={()=>{
          if(label==='More'){setMobileOpen(open=>!open);return;}
          setPage(label);setMobileOpen(false);
        }}><span className="mobile-bottom-nav-icon"><Icon icon={IconComp} size={20}/>{label==='Notifications'&&notificationUnreadCount>0&&<b>{notificationUnreadCount>99?'99+':notificationUnreadCount}</b>}</span><span>{t(label)}</span></button>;
      })}
    </nav>}
    {modal==='transfer-details'&&<TransferDetailsModal transfer={selected} onClose={()=>{setModal('');setSelected(null)}}/>}
    {modal&&modal!=='transfer-details'&&<ActionModal kind={modal} selected={selected} data={data} user={user} busy={busy} close={()=>{setModal('');setSelected(null)}} run={run}/>}
    {createdInvitation&&<InvitationModal invitation={createdInvitation} onClose={()=>setCreatedInvitation(null)}/>}
    {toast&&<div className="toast"><CheckCircle2 size={16}/><span>{t(toast)}</span><button aria-label="Dismiss notification" onClick={()=>notify('')}><X size={14}/></button></div>}
  </div></Localized>;
}
function firstName(name='there'){return String(name).trim().split(/\s+/)[0]||'there'}
function roleLabel(role){return ({SUPER_ADMIN:'Super Administrator',ADMIN:'Administrator',AGENT:'Agent',CUSTOMER:'Customer'})[role]||role}
function pageDescription(page,role){const map={Overview:'Here is a clear view of your transfer activity and account operations.',Transfers:'Track requests, review transfer progress and manage payout readiness.',Archive:'Review archived transfers and records you marked important.','My Receipts':'Your eligible transfers and downloadable receipts in one place.',Wallets:role==='SUPER_ADMIN'?'Manage and audit every user wallet across EUR, GBP and GMD.':'Monitor agent balances across EUR, GBP and GMD.', 'My Wallet':'Your available, reserved and paid-out wallet balances.',Funding:'Review wallet funding records and confirmation status.',Payments:'A record of completed customer payouts.',Payouts:'Your completed payouts and transfer history.','Team & Access':'Manage team accounts, roles and administrator access.','Exchange Rates':'Manage the configured currency conversion rates.','Business Profile':'Set the business name and contact details shown on downloadable receipts.','Ledger':'Review the financial entries behind wallet movements.',History:'A traceable history of important administrative and financial activity.',Notifications:'Updates about transfers, wallet funding and account activity.',Chats:'Chat securely with available workspace contacts.'};return map[page]||'Manage your JT Transfer workspace.'}
function Overview({user,data,pagination,isAdmin,isSuperAdmin,isAgent,canReadWallets,canReadTransfers,canReadUsers,loadingWalletSummary,walletSummaryError,canCreateTransfer,canFund,canManageUsers,setPage,setModal,setSelected,onStatClick}) {
  const transfers=data.transfers||[],fundings=data.fundings||[],statuses=data.transferStats?.byStatus||{};
  const transferTotal=data.transferStats?.total??pagination.transfers?.total??transfers.length;
  const paid=pagination.payments?.total??statuses.PAID??null;
  const pending=['PENDING_APPROVAL','APPROVED','ASSIGNED','PROCESSING','ON_HOLD'].reduce((total,status)=>total+(statuses[status]||0),0);
  const walletRows=isAdmin?(data.summary||[]).flatMap(x=>(x.wallets||[]).map(w=>({...w,agentName:x.agent?.name,agentStatus:x.agent?.status,agentId:x.agent?.id}))):(data.wallets||[]);
  const totals=['EUR','GBP','GMD'].map(currency=>({currency,available:walletRows.filter(w=>w.currency===currency).reduce((s,w)=>s+(w.availableMinor||0),0),reserved:walletRows.filter(w=>w.currency===currency).reduce((s,w)=>s+(w.reservedMinor||0),0),paid:walletRows.filter(w=>w.currency===currency).reduce((s,w)=>s+(w.paidOutMinor||0),0)}));
  const statCards=isAdmin?[{label:'Total transfers',value:canReadTransfers?transferTotal:'—',detail:'All matching transfer records',icon:ArrowLeftRight,tone:'mint',action:canReadTransfers?'transfers':null},{label:'Awaiting action',value:canReadTransfers?(data.transferStats?statuses.PENDING_APPROVAL||0:'—'):'—',detail:'Requests pending review',icon:Clock3,tone:'gold',action:canReadTransfers?'pending-transfers':null},{label:'Completed payouts',value:canReadTransfers?(paid??'—'):'—',detail:'Successfully marked paid',icon:CheckCircle2,tone:'blue',action:canReadTransfers?'payments':null},{label:'Active agents',value:canReadUsers?(pagination.activeAgents?.total??'—'):canReadWallets?walletRows.filter(w=>w.agentStatus==='ACTIVE').length:'—',detail:'Active team accounts',icon:Users,tone:'violet',action:canReadUsers?'active-agents':canReadWallets?'wallets':null}]:isAgent?[{label:'Transfers visible',value:data.transferStats?transferTotal:'—',detail:'Sender-side and assigned transfers',icon:ArrowLeftRight,tone:'mint',action:'transfers'},{label:'Awaiting payout',value:data.transferStats?(['ASSIGNED','PROCESSING'].reduce((total,status)=>total+(data.transferStats.assignedByStatus?.[status]||0),0)):'—',detail:'Your assigned transfers ready for payout',icon:Clock3,tone:'gold',action:'transfers'},{label:'Completed payouts',value:paid??'—',detail:'Your completed payouts',icon:CheckCircle2,tone:'blue',action:'payouts'},{label:'Funding to review',value:data.pendingFundingCount??fundings.filter(f=>f.status==='PENDING_CONFIRMATION').length,detail:'Confirm or dispute accurately',icon:HandCoins,tone:'violet',action:'fundings'}]:[{label:'My transfers',value:data.transferStats?transferTotal:'—',detail:'Your transfer history',icon:ArrowLeftRight,tone:'mint',action:'transfers'},{label:'In progress',value:data.transferStats?pending:'—',detail:'Requests being processed',icon:Clock3,tone:'gold',action:'transfers'},{label:'Completed',value:paid??'—',detail:'Transfers marked paid',icon:CheckCircle2,tone:'blue',action:'receipts'},{label:'Notifications',value:data.notificationUnreadCount,detail:'Account updates',icon:Bell,tone:'violet',action:'notifications'}];
  return <Localized><>
    <div className="welcome-banner"><div className="welcome-copy"><div className="banner-tag"><span/> YOUR OPERATIONS AT A GLANCE</div><h2>{isAdmin?'Clarity across every transaction.':isAgent?'Your wallet. Your transfers. One view.':'Your transfers, all in one place.'}</h2><p>{isAdmin?'Monitor activity, oversee agent balances and keep every movement accountable.':isAgent?'Stay on top of assigned transfers, wallet funding and payout records.':'Create a transfer request and follow its progress from agent assignment to payout.'}</p></div><div className="banner-art"><div className="art-globe"><div className="globe-grid"/><ArrowLeftRight size={30}/></div><div className="art-plane"><ArrowUpRight size={32}/></div><div className="art-phone"><div className="phone-mark">J</div><ShieldCheck size={22}/></div><span className="art-spark spark-one"/><span className="art-spark spark-two"/></div></div>
    <div className="stat-grid">{statCards.map(s=><button type="button" className={`stat-card ${s.action?'stat-card-link':''}`} key={s.label} onClick={s.action?()=>onStatClick(s.action):undefined} disabled={!s.action} aria-label={`${s.label}: ${s.value}. ${s.detail}.${s.action?' Open related records.':''}`}><span className="stat-card-content"><span className={`stat-icon ${s.tone}`}><Icon icon={s.icon} size={19}/></span><span className="stat-label">{s.label}</span><span className="stat-value">{s.value}</span><span className="stat-detail">{s.detail}</span></span>{s.action&&<ArrowUpRight className="stat-card-link-icon" size={16} aria-hidden="true"/>}</button>)}</div>
    <div className="section-grid"><section className="panel main-panel"><div className="panel-head"><div><h3>Newest transactions</h3><p>Newest records appear first as soon as you sign in</p></div><button className="text-link" onClick={()=>setPage('Transfers')}>View all <span>→</span></button></div><Table columns={['REFERENCE','RECIPIENT','PAYOUT','STATUS','CREATED']} rows={transfers.filter(t=>!['CANCELLED','REJECTED','PAID'].includes(t.status)).slice(0,5)} empty={{title:'No active transfers',text:'New transfer records will appear here.'}} renderRow={t=><tr key={t._id}><td><b className="ref">{t.reference}</b></td><td><div className="primary-cell">{t.recipientName}</div><small>{t.recipientPhone}</small></td><td><b>{money(t.payoutAmountMinor,t.payoutCurrency)}</b></td><td><Badge value={t.status}/></td><td>{date(t.createdAt)}</td></tr>}/></section>
    <section className="panel quick-panel"><div className="panel-head"><div><h3>Quick actions</h3><p>Common tasks for your role</p></div></div><div className="quick-actions">{isAdmin&&<>{canCreateTransfer&&<button onClick={()=>setModal('transfer')}><span className="quick-icon mint"><Plus/></span><span><b>Create transfer</b><small>Record a new transfer</small></span><span className="quick-arrow">↗</span></button>}{canFund&&<button onClick={()=>setModal('funding')}><span className="quick-icon gold"><HandCoins/></span><span><b>Record funding</b><small>Log agent wallet funding</small></span><span className="quick-arrow">↗</span></button>}{canManageUsers&&<button onClick={()=>setPage('Team & Access')}><span className="quick-icon blue"><Users/></span><span><b>Manage team</b><small>Accounts and access</small></span><span className="quick-arrow">↗</span></button>}</>}{isAgent&&<><button onClick={()=>setPage('Funding')}><span className="quick-icon gold"><HandCoins/></span><span><b>Review funding</b><small>Confirm or dispute pending funds</small></span><span className="quick-arrow">↗</span></button><button onClick={()=>setPage('Transfers')}><span className="quick-icon mint"><ArrowLeftRight/></span><span><b>View assigned transfers</b><small>Check recipient details before payout</small></span><span className="quick-arrow">↗</span></button></>}{!isAdmin&&!isAgent&&<button onClick={()=>setModal('transfer')}><span className="quick-icon mint"><Plus/></span><span><b>Request a transfer</b><small>Submit a new transfer request</small></span><span className="quick-arrow">↗</span></button>}</div></section></div>
    {isAdmin&&canReadWallets&&<section className="panel wallet-overview"><div className="panel-head"><div><h3>{isSuperAdmin?'User wallet overview':'Agent wallet overview'}</h3><p>Available and reserved balances by currency</p></div><button className="text-link" onClick={()=>setPage('Wallets')}>View wallets →</button></div>{loadingWalletSummary?<div className="currency-grid" aria-label="Loading wallet balances">{['EUR','GBP','GMD'].map(currency=><div className="currency-card wallet-loading" key={currency}><span/><span/><span/></div>)}</div>:walletSummaryError&&!data.summary.length?<div className="wallet-summary-unavailable" role="status">Wallet balances are currently unavailable. Use the workspace retry action above to try again.</div>:<>{walletSummaryError&&<div className="wallet-summary-stale" role="status">Could not refresh balances. Showing the last loaded values.</div>}<div className="currency-grid">{totals.map(t=><div className="currency-card" key={t.currency}><div className="currency-top"><span className={`currency-symbol ${t.currency.toLowerCase()}`}>{t.currency==='EUR'?'€':t.currency==='GBP'?'£':'D'}</span><b>{t.currency}</b><span className="currency-tag">{isSuperAdmin?'USER POOL':'AGENT POOL'}</span></div><div className="currency-total">{money(t.available+t.reserved,t.currency)}</div><div className="currency-lines"><span>Available <b>{money(t.available,t.currency)}</b></span><span>Reserved <b>{money(t.reserved,t.currency)}</b></span></div></div>)}</div></>}</section>}
  </></Localized>;
}
function Transfers({data,role,user,search,setSearch,filters,setFilters,setModal,setSelected,run,notify,busy=false,receiptsOnly=false,pagination,onPageChange,archiveMode=false,archiveView='archived',setArchiveView}) {
  const { t } = useI18n();
  const [exporting,setExporting]=useState(false);
  const downloadMenuRef=useRef(null);
  const idempotencyKeyForPayload=useMemo(()=>createPayloadIdempotencyKeyResolver(),[]);
  const approved=user.status==='ACTIVE',admin=approved&&['SUPER_ADMIN','ADMIN'].includes(role),agent=approved&&role==='AGENT';
  const canAction=permission=>role==='SUPER_ADMIN'||(Array.isArray(user?.permissions)&&user.permissions.includes(permission));
  const rows=data.transfers||[];
  const statusCounts=data.transferStats?.byStatus||{};
  const priorityStatuses=admin
    ?['PENDING_APPROVAL','PROCESSING','ON_HOLD']
    :agent
      ?['ASSIGNED','PROCESSING','ON_HOLD']
      :['PENDING_APPROVAL','APPROVED','ASSIGNED','PROCESSING','ON_HOLD'];
  const priorityRows=rows.filter(row=>priorityStatuses.includes(row.status)).slice(0,3);
  const remainingRows=rows;
  const viewMetrics=transferMetricItems(statusCounts,role,data.transferStats?.total);
  const action=(kind,row)=>{setSelected(row);setModal(kind)};
  const defaultView=defaultTransferView();
  const updateFilter=(key,value)=>setFilters(previous=>({...previous,[key]:value,...(key==='status'?{view:''}:{}),...(['fromDate','toDate'].includes(key)?{period:'custom'}:{})}));
  const updateView=view=>setFilters(previous=>({...previous,status:'',view}));
  const updatePeriod=period=>{
    const range=dateRangeForPreset(period);
    setFilters(previous=>({...previous,period,fromDate:range.fromDate,toDate:range.toDate}));
  };
  const clearFilters=()=>{
    setSearch('');
    setFilters(createTransferFilters());
  };
  const filtersChanged=Boolean(search.trim())||Boolean(filters.status)||filters.view!==defaultView||filters.period!=='allTime'||filters.fromDate||filters.toDate||filters.sort!=='newest';
  const downloadRecords=async(format)=>{
    setExporting(true);
    try {
      const params=new URLSearchParams();
      addTransferQueryFilters(params,filters,search.trim());
      if(receiptsOnly)params.set('scope','receipts');
      const endpoint=format==='pdf'?'/transfers/export/pdf':'/transfers/export';
      await download(`${endpoint}?${params.toString()}`);
    } catch(error) {
      notify(error.message);
    } finally {
      setExporting(false);
    }
  };
  const chooseDownloadFormat=format=>{
    if(downloadMenuRef.current)downloadMenuRef.current.open=false;
    void downloadRecords(format);
  };
  const updateArchive=(transfer,archived)=>run(()=>patch(`/transfers/${transfer._id}/archive`,{archived}),{
    resetPages:['transfers'],
    successMessage:archived?'Transfer moved to your archive.':'Transfer restored from your archive.'
  });
  const updateImportance=(transfer,important)=>run(()=>patch(`/transfers/${transfer._id}/important`,{important}),{
    resetPages:['transfers'],
    successMessage:important?'Transfer marked important.':'Transfer removed from important records.'
  });
  const confirmPayout=transfer=>{
    const body=payoutRequestBody({},transfer);
    return run(()=>post(`/payments/transfers/${transfer._id}/payout`,body,idempotencyKeyForPayload(body)),{
      successMessage:'Payout confirmed and recorded.'
    });
  };
  const receiptAvailable=transfer=>['APPROVED','ASSIGNED','PROCESSING','ON_HOLD','PAID'].includes(transfer.status)||(transfer.status==='CANCELLED'&&Boolean(transfer.approvedAt));
  const priorityAction=transfer=>{
    if(admin&&transfer.status==='PENDING_APPROVAL') {
      return <>
        {canAction('TRANSFERS_ASSIGN')&&<Button size="small" icon={Users} onClick={()=>action('assign',transfer)}>Assign agent</Button>}
        {canAction('TRANSFERS_APPROVE')&&transfer.assignedAgent&&<Button size="small" variant="secondary" icon={Check} onClick={()=>run(()=>post(`/transfers/${transfer._id}/approve`))}>Approve</Button>}
      </>;
    }
    if(agent&&String(transfer.assignedAgent?._id||transfer.assignedAgent||'')===String(user?.id)&&transfer.status==='ASSIGNED') {
      return <Button size="small" icon={Check} onClick={()=>run(()=>post(`/transfers/${transfer._id}/accept`))}>Accept transfer</Button>;
    }
    if(agent&&String(transfer.assignedAgent?._id||transfer.assignedAgent||'')===String(user?.id)&&transfer.status==='PROCESSING') {
      return <Button size="small" icon={Check} disabled={busy} onClick={()=>confirmPayout(transfer)}>Confirm payout</Button>;
    }
    return null;
  };
  return <Localized><section className="panel transfer-workspace">
    {archiveMode&&<><div className="panel-head archive-panel-head"><div><h3>{archiveView==='important'?'Important records':'Archived transfers'}</h3><p>{archiveView==='important'?'Transfers you marked important, including active items.':'Completed, rejected and cancelled transfers you archived.'}</p></div></div><div className="archive-tabs" role="group" aria-label="Archive view"><button type="button" aria-pressed={archiveView==='archived'} className={archiveView==='archived'?'active':''} onClick={()=>{setArchiveView('archived');onPageChange(1);}}><ArchiveIcon size={16}/>Archived</button><button type="button" aria-pressed={archiveView==='important'} className={archiveView==='important'?'active':''} onClick={()=>{setArchiveView('important');onPageChange(1);}}><Star size={16}/>Important</button></div></>}
    {!archiveMode&&<div className="transfer-overview-grid" aria-label="Transfer views">
      {viewMetrics.map(metric=><button type="button" className={`transfer-overview-card ${metric.tone}`} key={metric.label} aria-pressed={filters.view===metric.view} onClick={()=>updateView(metric.view)}><span>{metric.label}</span><b>{metric.value}</b></button>)}
    </div>}
    <div className="toolbar transfer-toolbar">
      <div className="search-box"><Search size={17}/><input aria-label="Search transfers" placeholder={archiveMode?'Search archived or important transfers…':receiptsOnly?'Filter visible receipts…':'Search by reference, sender, recipient or phone…'} value={search} onChange={event=>setSearch(event.target.value)}/></div>
      <div className="toolbar-right"><span className="result-count" aria-live="polite">{pagination?.total??rows.length} records</span>{!archiveMode&&<details className="download-options" ref={downloadMenuRef} aria-busy={exporting}>
        <summary className="btn secondary small" aria-label={t('Download matching records')}><Download size={16}/>{exporting?t('Preparing file…'):t('Download matching records')}<ChevronDown size={15}/></summary>
        <div className="download-options-list" role="group" aria-label={t('Choose download format')}>
          <button type="button" disabled={exporting} onClick={()=>chooseDownloadFormat('csv')}><FileText size={16}/><span><b>{t('CSV spreadsheet')}</b><small>{t('All matching records')}</small></span></button>
          <button type="button" disabled={exporting} onClick={()=>chooseDownloadFormat('pdf')}><FileText size={16}/><span><b>{t('PDF report')}</b><small>{t('Readable report (max 500 records)')}</small></span></button>
        </div>
      </details>}</div>
    </div>
    {!archiveMode&&<details className="advanced-transfer-filters">
      <summary>More filters <span>Period, exact status, date range and sorting</span></summary>
      <div className="transfer-filters">
      <label><span>Download period</span><select value={filters.period||'allTime'} onChange={event=>updatePeriod(event.target.value)}>{datePeriodOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label><span>Exact status</span><select value={filters.status||''} onChange={event=>updateFilter('status',event.target.value)}><option value="">All exact statuses</option>{Object.entries(transferStatusLabels).map(([status,label])=><option key={status} value={status}>{label}</option>)}</select></label>
      <label><span>From</span><input type="date" value={filters.fromDate} onChange={event=>updateFilter('fromDate',event.target.value)}/></label>
      <label><span>To</span><input type="date" value={filters.toDate} onChange={event=>updateFilter('toDate',event.target.value)}/></label>
      <label><span>Sort by</span><select value={filters.sort} onChange={event=>updateFilter('sort',event.target.value)}><option value="priority">Priority first</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="reference">Reference A–Z</option><option value="sentAmount">Highest sent amount</option><option value="payoutAmount">Highest payout amount</option><option value="status">Status</option></select></label>
      <div className="filter-actions">{filtersChanged&&<Button variant="secondary" size="small" onClick={clearFilters}>Clear filters</Button>}</div>
      </div>
    </details>}
    {!archiveMode&&priorityRows.length>0&&<div className="priority-transfer-section">
      <div className="section-title-row"><div><h3>Priority queue</h3><p>Newest transfers that need attention or are actively progressing.</p></div><span>{priorityRows.length} highlighted</span></div>
      <div className="priority-transfer-grid">{priorityRows.map(transfer=><article className="priority-transfer-card" key={transfer._id}>
        <div className="priority-card-top"><div><button type="button" className="ref-link" aria-label={`View details for transfer ${transfer.reference}`} onClick={()=>action('transfer-details',transfer)}>View details</button><small>{date(transfer.createdAt)}</small></div><Badge value={transfer.status}/></div>
        <div className="priority-card-route"><span>From {transfer.senderName||'—'}</span><ArrowLeftRight size={15}/><span>To {transfer.recipientName||'—'}</span></div>
        <div className="priority-card-amount"><span>Payout</span><b>{money(transfer.payoutAmountMinor,transfer.payoutCurrency)}</b></div>
        <div className="priority-card-actions">{priorityAction(transfer)||<span className="priority-card-note">Awaiting the next workflow step</span>}</div>
      </article>)}</div>
    </div>}
    <div className="all-transfer-section">
      <div className="section-title-row"><div><h3>{archiveMode?'Archived records':'All records'}</h3><p>{archiveMode?'Personal archive entries.':'Newest records appear first. Use filters to narrow the list.'}</p></div><span>{pagination?.total??remainingRows.length} records</span></div>
      <Table tableClassName="transfer-table" columns={['REFERENCE','SENDER','RECIPIENT','TRANSFER AMOUNT','PAYOUT AMOUNT','STATUS','DATE','ACTIONS','RECEIPT']} rows={remainingRows} empty={{title:'No matching transfers',text:'Try changing the filters or date range.'}} pagination={pagination} onPageChange={onPageChange} renderRow={transfer=><tr key={transfer._id} className="transfer-row-clickable" tabIndex={0} aria-label={`View details for transfer ${transfer.reference}`} onClick={()=>action('transfer-details',transfer)} onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();action('transfer-details',transfer);}}}>
      <td data-label="Reference"><b className="ref">{transfer.reference||shortId(transfer._id)}</b></td>
      <td data-label="Sender"><div className="primary-cell">{transfer.senderName||'—'}</div>{transfer.senderPhone&&<small>{transfer.senderPhone}</small>}</td>
      <td data-label="Recipient"><div className="primary-cell">{transfer.recipientName||'—'}</div>{transfer.recipientPhone&&<small>{transfer.recipientPhone}</small>}</td>
      <td data-label="Transfer amount"><b>{money(transfer.sourceAmountMinor,transfer.sourceCurrency)}</b></td>
      <td data-label="Payout amount"><b>{money(transfer.payoutAmountMinor,transfer.payoutCurrency)}</b></td>
      <td data-label="Status"><Badge value={transfer.status}/></td>
      <td data-label="Date">{date(transfer.createdAt)}</td>
      <td data-label="Actions" onClick={event=>event.stopPropagation()}><div className="row-actions">
        {admin&&canAction('TRANSFERS_APPROVE')&&transfer.status==='PENDING_APPROVAL'&&String(transfer.createdBy?._id||transfer.createdBy||'')!==String(user?.id||'')&&<>{transfer.assignedAgent&&<button className="mini-action success" title="Approve for the assigned agent" onClick={()=>run(()=>post(`/transfers/${transfer._id}/approve`))}><Check size={15}/></button>}<button className="mini-action danger" title="Reject with reason" onClick={()=>action('reject-transfer',transfer)}><Ban size={15}/></button></>}
        {admin&&canAction('TRANSFERS_ASSIGN')&&['PENDING_APPROVAL','APPROVED','ASSIGNED'].includes(transfer.status)&&<button className="mini-action" title={transfer.assignedAgent?'Assign or reassign agent':'Assign agent before approval'} onClick={()=>action('assign',transfer)}><Users size={15}/></button>}
        {agent&&String(transfer.assignedAgent?._id||transfer.assignedAgent||'')===String(user?.id)&&transfer.status==='ASSIGNED'&&<button className="mini-action" title="Accept transfer" onClick={()=>run(()=>post(`/transfers/${transfer._id}/accept`))}><Check size={15}/></button>}
        {agent&&String(transfer.assignedAgent?._id||transfer.assignedAgent||'')===String(user?.id)&&transfer.status==='PROCESSING'&&<button className="mini-action success" title="Confirm payout" aria-label={`Confirm payout for ${transfer.reference}`} disabled={busy} onClick={()=>confirmPayout(transfer)}><Check size={15}/></button>}
        {!receiptsOnly&&<button className={`mini-action ${transfer.archiveState?.importantAt?'important-action':''}`} title={transfer.archiveState?.importantAt?'Remove from important records':'Mark important'} aria-label={`${transfer.archiveState?.importantAt?'Remove from important records':'Mark important'} ${transfer.reference}`} aria-pressed={Boolean(transfer.archiveState?.importantAt)} disabled={busy} onClick={()=>updateImportance(transfer,!transfer.archiveState?.importantAt)}><Star size={15} fill={transfer.archiveState?.importantAt?'currentColor':'none'}/></button>}
        {!receiptsOnly&&archiveMode&&transfer.archiveState?.archivedAt
          ? <button className="mini-action" title="Restore from archive" aria-label={`Restore ${transfer.reference} from archive`} disabled={busy} onClick={()=>updateArchive(transfer,false)}><ArchiveRestore size={15}/></button>
          : !receiptsOnly&&['PAID','REJECTED','CANCELLED'].includes(transfer.status)&&!transfer.archiveState?.archivedAt&&<button className="mini-action" title="Move to archive" aria-label={`Move ${transfer.reference} to archive`} disabled={busy} onClick={()=>updateArchive(transfer,true)}><ArchiveIcon size={15}/></button>}
        {admin&&canAction('TRANSFERS_CANCEL')&&['PENDING_APPROVAL','APPROVED','ASSIGNED','PROCESSING','ON_HOLD'].includes(transfer.status)&&<button className="mini-action" title="More actions" onClick={()=>action('transfer-more',transfer)}><MoreHorizontal size={15}/></button>}
      </div></td>
      <td data-label="Receipt" className="receipt-download-cell" onClick={event=>event.stopPropagation()}>{receiptAvailable(transfer)?<div className="row-actions"><button className="mini-action receipt-download-action" title="View receipt" aria-label={`View receipt ${transfer.reference}`} onClick={()=>viewPdf(`/transfers/${transfer._id}/receipt`).catch(error=>notify(error.message))}><Eye size={15}/></button><button className="mini-action receipt-download-action" title={t('Download receipt')} aria-label={`${t('Download receipt')} ${transfer.reference}`} onClick={()=>download(`/transfers/${transfer._id}/receipt`).catch(error=>notify(error.message))}><Download size={15}/></button></div>:<span aria-label="Receipt unavailable">—</span>}</td>
    </tr>}/>
    </div>
  </section></Localized>;
}
function TransferDetailsModal({transfer,onClose}) {
  const details=[
    ['Status',<Badge key="status" value={transfer?.status}/>],
    ['Reference',transfer?.reference||'—'],
    ['Created',date(transfer?.createdAt)],
    ['Approved at',date(transfer?.approvedAt)],
    ['Assigned at',date(transfer?.assignedAt)],
    ['Accepted at',date(transfer?.acceptedAt)],
    ['Paid at',date(transfer?.paidAt)],
    ['Created by',transfer?.createdBy?.name||'—'],
    ['Creator role',transfer?.createdBy?.role?roleLabel(transfer.createdBy.role):'—'],
    ['Sender',transfer?.senderName||'—'],
    ['Sender phone',transfer?.senderPhone||'—'],
    ['Recipient',transfer?.recipientName||'—'],
    ['Recipient phone',transfer?.recipientPhone||'—'],
    ['Assigned agent',transfer?.assignedAgent?.name||'Not assigned'],
    ['Sender-side agent',transfer?.sourceAgent?.name||'Not assigned'],
    ['Transfer amount',money(transfer?.sourceAmountMinor,transfer?.sourceCurrency)],
    ['Payout amount',money(transfer?.payoutAmountMinor,transfer?.payoutCurrency)],
    ['Exchange rate',transfer?.exchangeRate??'—'],
    ['Payout note',transfer?.payoutNote||'—']
  ];
  return <Localized><Modal title="Transfer details" subtitle={transfer?.reference||'Record details'} onClose={onClose}>
    <div className="transfer-details-grid">{details.map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b></div>)}</div>
    <div className="modal-actions"><Button variant="secondary" onClick={onClose}>Close</Button></div>
  </Modal></Localized>;
}
function Wallets({data,isAgent=false,setModal,setSelected,canAdjust=false,isSuperAdmin=false,userId='',notify}) {
  const [period,setPeriod]=useState('sinceLastFunding');
  const [fromDate,setFromDate]=useState('');
  const [toDate,setToDate]=useState('');
  const [sortOrder,setSortOrder]=useState('desc');
  const [downloading,setDownloading]=useState('');
  const summaryAccounts=isAgent?[]:(data.summary||[]);
  const agents=summaryAccounts
    .filter(account=>['AGENT','ADMIN','SUPER_ADMIN'].includes(account.agent?.role))
    .sort((left,right)=>{
      const leftOwn=String(left.agent?.id||'')===String(userId);
      const rightOwn=String(right.agent?.id||'')===String(userId);
      if(leftOwn!==rightOwn)return leftOwn?-1:1;
      return String(left.agent?.name||'').localeCompare(String(right.agent?.name||''));
    });
  const own=data.wallets||[];
  const updatePeriod=value=>{
    setPeriod(value);
    const range=dateRangeForPreset(value);
    setFromDate(range.fromDate);
    setToDate(range.toDate);
  };
  const downloadStatement=async(agentId,currency,format='csv')=>{
    const key=`${agentId}-${currency}-${format}`;
    setDownloading(key);
    try {
      const params=new URLSearchParams({currency,sortOrder,format});
      if(period==='sinceLastFunding') params.set('sinceLastFunding','true');
      else {
        if(fromDate) params.set('fromDate',fromDate);
        if(toDate) params.set('toDate',toDate);
      }
      const path=isAgent?'/wallets/mine/statement':`/wallets/agents/${agentId}/statement`;
      await download(`${path}?${params.toString()}`);
    } catch(error) {
      notify(error.message);
    } finally {
      setDownloading('');
    }
  };
  const statementFilters=<><div className="transfer-filters wallet-statement-filters">
    <label><span>Statement period</span><select value={period} onChange={event=>updatePeriod(event.target.value)}><option value="sinceLastFunding">Since last admin deposit or credit</option>{datePeriodOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label><span>From</span><input type="date" disabled={period==='sinceLastFunding'} value={fromDate} onChange={event=>{setFromDate(event.target.value);setPeriod('custom')}}/></label>
    <label><span>To</span><input type="date" disabled={period==='sinceLastFunding'} value={toDate} onChange={event=>{setToDate(event.target.value);setPeriod('custom')}}/></label>
    <label><span>Sort by</span><select value={sortOrder} onChange={event=>setSortOrder(event.target.value)}><option value="desc">Newest first</option><option value="asc">Oldest first</option></select></label>
  </div><p className="transfer-export-note">Statements include confirmed deposits, wallet adjustments, transfer reservations, released funds and payouts. The running balance excludes money already paid out.</p></>;
  return <Localized><div className="stack-lg">
    {isAgent?<AgentWalletDashboard
      wallets={own}
      ledger={data.ledger||[]}
      fundings={data.fundings||[]}
      statementFilters={statementFilters}
      downloadKeyPrefix={userId}
      onDownload={(currency,format)=>downloadStatement(userId,currency,format)}
      downloading={downloading}
    />:<>
      {agents.length>0&&<section className="panel wallet-statement-controls">
        <div className="panel-head"><div><h3>Statement options</h3><p>Choose a period, then download from any wallet card.</p></div></div>
        {statementFilters}
      </section>}
      {agents.length?agents.map(account=>{const isOwn=String(account.agent.id)===String(userId);return <section className={`panel agent-wallet-panel ${isOwn?'own-admin-wallet':''}`} key={account.agent.id}>
        <div className="panel-head"><div className="agent-heading"><div className="avatar">{(account.agent.name||'A')[0]}</div><div><span className="account-section-label">{isOwn?'My account wallet':account.agent.role==='AGENT'?'Agent wallet':`${roleLabel(account.agent.role)} wallet`}</span><h3>{account.agent.name}</h3><p>{account.agent.email} · {account.agent.phone||'No phone provided'}</p></div></div><div className="agent-heading-right"><Badge value={account.agent.status}/>{canAdjust&&(isSuperAdmin||account.agent.status==='ACTIVE')&&<Button size="small" variant="secondary" onClick={()=>{setSelected(account.agent);setModal('adjustment')}}>{isOwn?'Adjust my wallet':'Adjust funds'}</Button>}</div></div>
        <WalletCards wallets={account.wallets||[]} downloadKeyPrefix={account.agent.id} onDownload={(currency,format)=>downloadStatement(account.agent.id,currency,format)} downloading={downloading}/>
      </section>; }):<section className="panel"><Empty title="No wallets found" text="Wallet accounts appear here after a team account is created."/></section>}
    </>}
  </div></Localized>;
}
function AgentWalletDashboard({wallets=[],ledger=[],fundings=[],statementFilters,downloadKeyPrefix,onDownload,downloading=''}) {
  const [tab,setTab]=useState('activity');
  const formatEntryType=value=>String(value||'Wallet movement').replaceAll('_',' ').toLowerCase().replace(/\b\w/g,char=>char.toUpperCase());
  const ledgerRows=ledger.slice(0,30);
  const fundingRows=fundings.slice(0,20);
  return <Localized><>
    <section className="agent-wallet-overview">
      <div className="agent-wallet-heading"><div><span>My wallets</span><h2>Wallet overview</h2></div><ShieldCheck size={22}/></div>
      <div className="agent-wallet-currency-list">
        {wallets.map(wallet=>{
          const busy=downloading?.startsWith(`${downloadKeyPrefix}-${wallet.currency}-`);
          return <article className="agent-wallet-card" key={wallet.currency}>
          <div className="agent-wallet-card-top"><span className={`currency-symbol ${String(wallet.currency).toLowerCase()}`}>{wallet.currency==='EUR'?'€':wallet.currency==='GBP'?'£':'D'}</span><b>{wallet.currency}</b></div>
          <span>Available balance</span>
          <strong>{money(wallet.availableMinor,wallet.currency)}</strong>
          <div className="agent-wallet-card-metrics">
            <div><span>Reserved</span><b>{money(wallet.reservedMinor,wallet.currency)}</b></div>
            <div><span>Paid out</span><b>{money(wallet.paidOutMinor,wallet.currency)}</b></div>
          </div>
          {wallet.pendingDepositMinor>0&&<div className="agent-wallet-pending">Pending funding: {money(wallet.pendingDepositMinor,wallet.currency)}</div>}
          <details className="download-options wallet-download-options">
            <summary className="btn secondary small" aria-label={`Download ${wallet.currency} wallet statement`}><Download size={15}/>{busy?'Preparing…':'Download statement'}<ChevronDown size={14}/></summary>
            <div className="download-options-list">
              <button type="button" disabled={busy} onClick={event=>{event.currentTarget.closest('details').open=false;onDownload(wallet.currency,'csv');}}><FileText size={16}/><span><b>CSV spreadsheet</b><small>All statement activities</small></span></button>
              <button type="button" disabled={busy} onClick={event=>{event.currentTarget.closest('details').open=false;onDownload(wallet.currency,'pdf');}}><FileText size={16}/><span><b>PDF statement</b><small>All statement activities</small></span></button>
            </div>
          </details>
        </article>})}
      </div>
    </section>
    <section className="panel agent-wallet-account">
      <div className="panel-head"><div><h3>Statement options</h3><p>Choose a period, then download for each currency.</p></div></div>
      {statementFilters}
    </section>
    <section className="panel agent-wallet-history">
      <div className="agent-wallet-history-head"><div><h3>My wallet activity</h3><p>Money added, reserved, released and paid out.</p></div></div>
      <div className="agent-wallet-tabs" role="tablist" aria-label="Wallet activity type">
        <button type="button" role="tab" aria-selected={tab==='activity'} className={tab==='activity'?'active':''} onClick={()=>setTab('activity')}>Movements</button>
        <button type="button" role="tab" aria-selected={tab==='funding'} className={tab==='funding'?'active':''} onClick={()=>setTab('funding')}>Funding</button>
      </div>
      {tab==='activity'?(ledgerRows.length?<div className="wallet-activity-list">{ledgerRows.map(entry=>{
        const amount=entry.debitMinor||entry.creditMinor||0;
        const credit=Boolean(entry.creditMinor);
        return <article className="wallet-activity-row" key={entry._id}>
          <div className={`wallet-activity-icon ${credit?'credit':'debit'}`}>{credit?<ArrowDownLeft size={19}/>:<ArrowUpRight size={19}/>}</div>
          <div className="wallet-activity-main"><b>{formatEntryType(entry.entryType)}</b><span>{entry.reference||entry.transactionId||'Wallet movement'} · {entry.account?.replaceAll('_',' ')||entry.currency}</span><small>{entry.createdBy?.name?`Recorded by ${entry.createdBy.name}`:'System wallet record'} · {date(entry.createdAt)}</small></div>
          <div className={`wallet-activity-amount ${credit?'credit':'debit'}`}><b>{credit?'+' : '-'}{money(amount,entry.currency)}</b><small>{entry.account?.includes('RESERVED')?'Reserved':entry.account?.includes('PAID_OUT')?'Paid out':'Wallet'}</small></div>
        </article>;
      })}</div>:<Empty title="No wallet movements" text="Movements will appear here as wallet activity is recorded."/>) :
        (fundingRows.length?<div className="wallet-funding-list">{fundingRows.map(funding=><article className="wallet-funding-row" key={funding._id}>
          <div className="wallet-funding-icon"><HandCoins size={18}/></div>
          <div><b>{money(funding.amountMinor,funding.currency)}</b><span>{funding.createdBy?.name?`Funded by ${funding.createdBy.name}`:'Funding record'}</span><small>{funding.reference||shortId(funding._id)} · {date(funding.createdAt)}</small></div>
          <Badge value={funding.status}/>
        </article>)}</div>:<Empty title="No funding records" text="Admin deposits and adjustments will appear here."/>)}
    </section>
  </></Localized>;
}
function WalletCards({wallets=[],downloadKeyPrefix='',onDownload,downloading=''}){return <Localized><div className="wallet-card-grid">{wallets.map(wallet=>{
  const busy=downloading?.startsWith(`${downloadKeyPrefix}-${wallet.currency}-`);
  return <div className="wallet-balance-card" key={wallet.currency}>
    <div className="wallet-card-top"><span className={`currency-symbol ${String(wallet.currency).toLowerCase()}`}>{wallet.currency==='EUR'?'€':wallet.currency==='GBP'?'£':'D'}</span><b>{wallet.currency} wallet</b></div>
    <div className="wallet-amount">{money(wallet.availableMinor,wallet.currency)}</div><small>AVAILABLE BALANCE</small>
    <div className="wallet-breakdown"><div><span>Reserved</span><b>{money(wallet.reservedMinor,wallet.currency)}</b></div><div><span>Paid out</span><b>{money(wallet.paidOutMinor,wallet.currency)}</b></div><div><span>Pending funding</span><b>{money(wallet.pendingDepositMinor,wallet.currency)}</b></div></div>
    {wallet.disputedFundingCount>0&&<div className="wallet-warning"><AlertTriangle size={13}/>{wallet.disputedFundingCount} disputed funding record(s)</div>}
    <details className="download-options wallet-download-options">
      <summary className="btn secondary small" aria-label={`Download ${wallet.currency} wallet statement`}><Download size={15}/>{busy?'Preparing…':'Download statement'}<ChevronDown size={14}/></summary>
      <div className="download-options-list">
        <button type="button" disabled={busy} onClick={event=>{event.currentTarget.closest('details').open=false;onDownload(wallet.currency,'csv');}}><FileText size={16}/><span><b>CSV spreadsheet</b><small>All statement activities</small></span></button>
        <button type="button" disabled={busy} onClick={event=>{event.currentTarget.closest('details').open=false;onDownload(wallet.currency,'pdf');}}><FileText size={16}/><span><b>PDF statement</b><small>All statement activities</small></span></button>
      </div>
    </details>
  </div>;
})}</div></Localized>;}
function Funding({data,role,user,accountApproved,canFund,canAdjust,setModal,setSelected,run,pagination,onPageChange,busy=false}){const admin=['SUPER_ADMIN','ADMIN'].includes(role);const rows=data.fundings||[];return <Localized><section className="panel"><div className="panel-head"><div><h3>Wallet funding records</h3><p>Agent funding remains pending until the receiving agent confirms it. To credit your own administrator wallet, use the audited wallet adjustment.</p></div><div className="row-actions">{admin&&canAdjust&&<Button size="small" variant="secondary" icon={HandCoins} onClick={()=>{setSelected({id:user.id,name:user.name,email:user.email,status:user.status});setModal('adjustment')}}>Add funds to my wallet</Button>}{admin&&canFund&&<Button size="small" icon={Plus} onClick={()=>setModal('funding')}>Record agent funding</Button>}</div></div><Table columns={['REFERENCE','AGENT','AMOUNT','STATUS','CREATED','ACTIONS']} rows={rows} pagination={pagination} onPageChange={onPageChange} empty={{title:'No funding records',text:'Funding records will appear here when created.'}} renderRow={f=><tr key={f._id}><td><b className="ref">{f.reference}</b><small className="block">{shortId(f._id)}</small></td><td><div className="primary-cell">{f.agent?.name||'Your wallet'}</div><small>{f.createdBy?.name?'Recorded by '+f.createdBy.name:''}</small></td><td><b>{money(f.amountMinor,f.currency)}</b><small className="block">{f.currency}</small></td><td><Badge value={f.status}/></td><td>{date(f.createdAt)}</td><td><div className="row-actions">{accountApproved&&!admin&&f.status==='PENDING_CONFIRMATION'&&<><button className="mini-action success" title="Confirm funding" disabled={busy} onClick={()=>run(()=>post(`/wallets/fundings/${f._id}/confirm`))}><Check size={15}/></button><button className="mini-action danger" title="Dispute funding" disabled={busy} onClick={()=>{setSelected(f);setModal('dispute-funding')}}><AlertTriangle size={15}/></button></>}{admin&&canFund&&f.status==='DISPUTED'&&<button className="mini-action" title="Resolve dispute" disabled={busy} onClick={()=>{setSelected(f);setModal('resolve-funding')}}><Eye size={15}/></button>}{admin&&canFund&&['PENDING_CONFIRMATION','DISPUTED'].includes(f.status)&&<button className="mini-action danger" title="Cancel funding" disabled={busy} onClick={()=>{setSelected(f);setModal('cancel-funding')}}><Ban size={15}/></button>}</div></td></tr>}/></section></Localized>}
function Payments({data,isAgent,notify,pagination,onPageChange}) {
  const rows=data.payments||[];
  const [exporting,setExporting]=useState(false);
  const downloadPayoutRecords=async()=>{
    setExporting(true);
    try {
      await download('/transfers/export?scope=payouts&sortBy=createdAt&sortOrder=desc');
    } catch(error) {
      notify(error.message);
    } finally {
      setExporting(false);
    }
  };
  return <Localized><section className="panel">
    <div className="panel-head">
      <div><h3>{isAgent?'Your completed payouts':'Completed payouts'}</h3><p>Only transfers with a recorded payout appear in this register.</p></div>
      <div className="toolbar-right">
        <div className="result-count">{pagination?.total??rows.length} records</div>
        <Button variant="secondary" size="small" icon={Download} disabled={exporting} onClick={downloadPayoutRecords}>{exporting?'Preparing file…':'Download payout records (CSV)'}</Button>
      </div>
    </div>
    <Table tableClassName="payments-table" columns={['REFERENCE','RECIPIENT','PAYOUT','AGENT','PAID DATE','RECEIPT']} rows={rows} pagination={pagination} onPageChange={onPageChange} empty={{title:'No completed payouts',text:'Completed payouts will be listed here.'}} renderRow={p=><tr key={p._id}>
      <td><b className="ref">{p.reference}</b></td>
      <td><div className="primary-cell">{p.recipientName}</div><small>{p.recipientPhone}</small></td>
      <td><b>{money(p.payoutAmountMinor,p.payoutCurrency)}</b></td>
      <td>{p.assignedAgent?.name||'You'}</td>
      <td>{date(p.paidAt)}</td>
      <td className="receipt-download-cell"><div className="row-actions"><button className="mini-action receipt-download-action" title="View receipt" aria-label={`View receipt ${p.reference}`} onClick={()=>viewPdf(`/transfers/${p._id}/receipt`).catch(error=>notify(error.message))}><Eye size={15}/></button><button className="mini-action receipt-download-action" title="Download receipt PDF" aria-label={`Download PDF receipt for ${p.reference}`} onClick={()=>download(`/transfers/${p._id}/receipt`).catch(error=>notify(error.message))}><Download size={15}/></button></div></td>
    </tr>}/>
  </section></Localized>;
}
function Team({data,isSuper,canWrite,activeAgentsOnly=false,teamView='all',setTeamView,setModal,setSelected,run,onInvitationCreated,pagination,onPageChange,pendingPagination,onPendingPageChange}){
  const users=data.users||[];
  const pendingUsers=data.pendingUsers||[];
  const pendingCount=pendingPagination?.total??pendingUsers.length;
  const resendInvitation=async member=>{
    const response=await run(()=>post(`/users/${member._id}/invitation`),{
      resetPages:['users','pendingUsers'],
      successMessage:'Invitation resent.'
    });
    if(response?.data?.invitationToken)onInvitationCreated(response.data);
  };
  const openStatus=member=>{setSelected(member);setModal('user-status');};
  const openEdit=member=>{setSelected(member);setModal('edit-pending-user');};
  return <Localized><div className="stack-lg">
    <section className="panel">
      <div className="panel-head">
        <div><h3>Team directory view</h3><p>Choose which accounts are shown. Disabled and cancelled accounts are kept in the archive.</p></div>
        <select className="archive-view-select" aria-label="Team directory view" value={teamView} onChange={event=>setTeamView(event.target.value)}>
          <option value="all">Active team directory</option>
          <option value="active-agents">Active agents only</option>
          <option value="archive">Cancelled/disabled archive</option>
        </select>
      </div>
    </section>
    {teamView!=='archive'&&<section className="panel pending-accounts-panel">
      <div className="panel-head"><div><h3>Pending member activation</h3><p>Review and manage accounts waiting for the member to change the initial password. Administrators cannot approve these accounts.</p></div><span className="result-count">{pendingCount} awaiting activation</span></div>
      <Table columns={['MEMBER','ROLE','INVITATION','CREATED','ACTIONS']} rows={pendingUsers} pagination={pendingPagination} onPageChange={onPendingPageChange} empty={{title:'No pending members',text:'New accounts awaiting activation will appear here.'}} renderRow={member=><tr key={member._id}>
        <td><div className="person-cell"><div className="avatar small">{(member.name||'U')[0]}</div><div><b>{member.name}</b><small>{member.email}</small>{member.phone&&<small>{member.phone}</small>}</div></div></td>
        <td><span className="role-pill">{roleLabel(member.role)}</span></td>
        <td><Badge value={member.invitationAccepted===false?'INVITATION PENDING':'PENDING ACTIVATION'}/></td>
        <td>{date(member.createdAt)}</td>
        <td><div className="row-actions">{canWrite&&<>
          <button className="mini-action" title="Edit pending member" aria-label={`Edit ${member.name}`} onClick={()=>openEdit(member)}><Pencil size={15}/></button>
          {member.invitationAccepted===false
            ? <button className="mini-action" title="Resend invitation" aria-label={`Resend invitation to ${member.name}`} onClick={()=>resendInvitation(member)}><Mail size={15}/></button>
            : null}
          <button className="mini-action danger" title={member.invitationAccepted===false?'Cancel invitation':'Cancel pending member'} aria-label={`Cancel ${member.name}`} onClick={()=>openStatus(member)}><Ban size={15}/></button>
        </>}</div></td>
      </tr>}/>
    </section>}
    <section className="panel">
      <div className="panel-head"><div><h3>{teamView==='archive'?'Cancelled/disabled accounts':activeAgentsOnly?'Active agents':'All team accounts'}</h3><p>{teamView==='archive'?'Archived accounts are preserved for audit and can be reactivated only after their requirements are resolved.':activeAgentsOnly?'Active agent accounts with wallet and transfer access.':'Manage team accounts, role access and administrator permissions.'}</p></div>{canWrite&&teamView!=='archive'&&!activeAgentsOnly&&<Button size="small" icon={Plus} onClick={()=>setModal('user')}>Add team member</Button>}</div>
      <Table columns={['TEAM MEMBER','ROLE','STATUS','JOINED','ACCESS']} rows={users} pagination={pagination} onPageChange={onPageChange} empty={activeAgentsOnly?{title:'No active agents',text:'There are no active agent accounts to display.'}:{title:'No team accounts',text:'Create an agent or administrator account to get started.'}} renderRow={u=><tr key={u._id}>
        <td><div className="person-cell"><div className="avatar small">{(u.name||'U')[0]}</div><div><b>{u.name}</b><small>{u.email}</small></div></div></td>
        <td><span className="role-pill">{roleLabel(u.role)}</span></td><td><Badge value={u.status==='PENDING'?(u.invitationAccepted===false?'INVITATION PENDING':'PENDING ACTIVATION'):u.status}/></td><td>{date(u.createdAt)}</td>
        <td><div className="row-actions">
          {canWrite&&u.status==='DISABLED'&&u.invitationAccepted===false&&<button className="mini-action" title="Resend invitation" aria-label={`Resend invitation to ${u.name}`} onClick={()=>resendInvitation(u)}><Mail size={15}/></button>}
          {canWrite&&u.role!=='SUPER_ADMIN'&&u.status!=='PENDING'&&u.invitationAccepted!==false&&<button className="mini-action" title="Change account status" aria-label={`Change account status for ${u.name}`} onClick={()=>openStatus(u)}><SlidersHorizontal size={15}/></button>}
          {isSuper&&u.role==='ADMIN'&&<button className="mini-action" title="Manage permissions" onClick={()=>{setSelected(u);setModal('permissions')}}><ShieldCheck size={15}/></button>}
        </div></td>
      </tr>}/>
    </section>
  </div></Localized>;
}

function InvitationModal({invitation,onClose}){
  const [copyError,setCopyError]=useState('');
  const inviteUrl=new URL(window.location.href);
  inviteUrl.hash=new URLSearchParams({invite:invitation.invitationToken}).toString();
  const copyLink=async()=>{
    setCopyError('');
    try{
      if(!navigator.clipboard?.writeText)throw new Error('Clipboard access is unavailable in this browser. Select and copy the invitation link below.');
      await navigator.clipboard.writeText(inviteUrl.href);
    }catch(error){setCopyError(error.message||'Could not copy the invitation link. Select and copy it below.');}
  };
  const expiration=invitation.invitationExpiresAt?new Date(invitation.invitationExpiresAt).toLocaleString(getLocale(),{dateStyle:'medium',timeStyle:'short'}):'in 7 days';
  return <Localized><Modal title="Invitation ready to share" subtitle={`Invite ${invitation.name} to join JT Transfer.`} onClose={onClose}>
    <div className="invitation-ready">
      <div className="invitation-person"><div className="avatar">{(invitation.name||'U')[0].toUpperCase()}</div><div><b>{invitation.name}</b><small>{invitation.email} · {roleLabel(invitation.role)}</small></div></div>
      <Field label="Secure invitation link"><input readOnly value={inviteUrl.href} onFocus={event=>event.target.select()} aria-label="Secure invitation link"/></Field>
      <p className="field-note">Share this link with the new member through an approved secure channel. It expires {expiration} and can only be used once.</p>
      {copyError&&<div className="error-box" role="alert">{copyError}</div>}
      <div className="modal-actions"><Button variant="secondary" onClick={onClose}>Close</Button><Button icon={Copy} onClick={copyLink}>Copy invitation link</Button></div>
    </div>
  </Modal></Localized>;
}
function Rates({data,canWrite,setModal,setSelected,pagination,onPageChange}){
  return <Localized><section className="panel">
    <div className="panel-head"><div><h3>Exchange rate history</h3><p>Configured rates are applied to new transfers. Existing transfers retain their recorded pricing.</p></div>{canWrite&&<Button size="small" icon={Plus} onClick={()=>setModal('rate')}>Add exchange rate</Button>}</div>
    <Table columns={['CURRENCY PAIR','RATE','SOURCE','STATUS','EFFECTIVE DATE','ACTIONS']} rows={data.rates||[]} pagination={pagination} onPageChange={onPageChange} empty={{title:'No exchange rates configured',text:'Add rates before creating transfers that require currency conversion.'}} renderRow={r=><tr key={r._id}>
      <td><b>{r.baseCurrency} <span className="muted">/</span> {r.quoteCurrency}</b></td>
      <td className="rate-value">{r.rate}</td>
      <td>{r.note||'Manual'}</td>
      <td><Badge value={r.status==='ACTIVE'&&r.isFresh===false?'STALE':r.status}/></td>
      <td>{date(r.effectiveAt||r.createdAt)}</td>
      <td>{canWrite&&<button className="mini-action" title="Change rate status" onClick={()=>{setSelected(r);setModal('rate-status')}}><SlidersHorizontal size={15}/></button>}</td>
    </tr>}/></section></Localized>;
}
export function BusinessProfile({notify}) {
  const [values,setValues]=useState({businessName:'',businessAddress:'',businessPhone:'',chatEnabled:true});
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [loadFailed,setLoadFailed]=useState(false);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let active=true;
    setLoading(true);
    setError('');
    get('/business-settings').then(response=>{
      if(!response.data||typeof response.data.businessName!=='string')throw new Error('The API returned an unexpected business profile.');
      if(active)setValues({
        businessName:response.data.businessName,
        businessAddress:response.data.businessAddress||'',
        businessPhone:response.data.businessPhone||'',
        chatEnabled:response.data.chatEnabled!==false
      });
      if(active)setLoadFailed(false);
    }).catch(loadError=>{if(active){setError(loadError.message);setLoadFailed(true);}}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[reload]);
  const change=(field,value)=>setValues(previous=>({...previous,[field]:value}));
  const save=async event=>{
    event.preventDefault();
    setSaving(true);
    setError('');
    try{
      const response=await put('/business-settings',values);
      setValues({
        businessName:response.data.businessName,
        businessAddress:response.data.businessAddress||'',
        businessPhone:response.data.businessPhone||'',
        chatEnabled:response.data.chatEnabled!==false
      });
      notify('Business profile saved. Receipt branding is now up to date.');
    }catch(saveError){setError(saveError.message);}
    finally{setSaving(false);}
  };
  return <Localized><section className="panel business-profile-panel">
    <div className="panel-head"><div><h3>Receipt branding</h3><p>These details appear on downloadable transaction receipts. Updates are saved to the system and audited.</p></div><Building2 size={21}/></div>
    {loading?<div className="data-refreshing" role="status">Loading business profile…</div>:<form className="modal-form business-profile-form" onSubmit={save}>
      <label className="field"><span>Business name</span><input required maxLength={120} value={values.businessName} onChange={event=>change('businessName',event.target.value)}/><small>Displayed as the receipt issuer.</small></label>
      <label className="field"><span>Business address</span><textarea rows={3} maxLength={300} value={values.businessAddress} onChange={event=>change('businessAddress',event.target.value)}/><small>Optional · maximum 300 characters.</small></label>
      <label className="field"><span>Business phone</span><input type="tel" maxLength={30} value={values.businessPhone} onChange={event=>change('businessPhone',event.target.value)} placeholder="+1 555 123 4567"/><small>Optional · include country code when applicable.</small></label>
      <div className="field"><span>Workspace chat</span><label className="toggle-row"><input type="checkbox" checked={values.chatEnabled} onChange={event=>change('chatEnabled',event.target.checked)}/><span>Allow workspace users to start and use chat conversations. Administrators retain chat access.</span></label></div>
      {error&&<div className="error-box" role="alert"><AlertTriangle size={18}/><span>{error}</span>{loadFailed&&<button type="button" className="text-link" onClick={()=>setReload(value=>value+1)}>Retry</button>}</div>}
      <div className="modal-actions"><Button type="submit" disabled={saving||loading||loadFailed||!values.businessName.trim()}>{saving?'Saving…':'Save business profile'}</Button></div>
    </form>}
  </section></Localized>;
}
function Ledger({data,pagination,onPageChange}){const rows=data.ledger||[];return <Localized><section className="panel"><div className="panel-head"><div><h3>Immutable ledger entries</h3><p>Every entry records a debit or credit. Ledger records cannot be edited or deleted.</p></div><span className="secure-pill"><ShieldCheck size={14}/> Append-only records</span></div><Table columns={['TRANSACTION','REFERENCE','ACCOUNT','CURRENCY','DEBIT','CREDIT','DATE']} rows={rows} pagination={pagination} onPageChange={onPageChange} empty={{title:'No ledger entries',text:'Financial movements will appear here after they are posted.'}} renderRow={l=><tr key={l._id}><td><b className="ref">{l.transactionId}</b></td><td>{l.reference}</td><td><span className="account-name">{String(l.account).replaceAll('_',' ')}</span><small className="block">{l.entryType}</small></td><td>{l.currency}</td><td>{l.debitMinor?money(l.debitMinor,l.currency):'—'}</td><td>{l.creditMinor?money(l.creditMinor,l.currency):'—'}</td><td>{date(l.createdAt)}</td></tr>}/></section></Localized>}
function History({data,pagination,onPageChange,resourceType,setResourceType,resourceId,setResourceId}) {
  const [draft,setDraft]=useState({resourceId,value:resourceId});
  const resourceIdDraft=draft.resourceId===resourceId?draft.value:resourceId;
  const applyResourceId=e=>{
    e.preventDefault();
    setResourceId(resourceIdDraft.trim());
  };
  const resourceOptions=['Transfer','User','WalletFunding','WalletAdjustment','ExchangeRate','BusinessSettings','AuthSession','Notification'];
  return <Localized><section className="panel">
    <div className="panel-head"><div><h3>History</h3><p>Append-only administrative and financial actions for accountability.</p></div><span className="secure-pill"><ShieldCheck size={14}/> Traceable history</span></div>
    <div className="history-filters">
      <label><span>Record type</span><select value={resourceType} onChange={e=>setResourceType(e.target.value)}><option value="">All history</option>{resourceOptions.map(type=><option key={type} value={type}>{type.replaceAll(/([A-Z])/g,' $1').trim()}</option>)}</select></label>
      <form onSubmit={applyResourceId}><label><span>Record ID</span><input value={resourceIdDraft} onChange={e=>setDraft({resourceId,value:e.target.value})} maxLength={120} placeholder="Paste a transfer, account or record ID"/></label><Button type="submit" variant="secondary" size="small">Apply</Button></form>
      {(resourceType||resourceId)&&<Button variant="secondary" size="small" onClick={()=>{setResourceType('');setResourceId('');setDraft({resourceId:'',value:''});}}>Clear filters</Button>}
    </div>
    <Table columns={['EVENT','ACTOR','RESOURCE','REASON / DETAILS','DATE']} rows={data.audit||[]} pagination={pagination} onPageChange={onPageChange} empty={{title:'No history found',text:'Try another record type or record ID.'}} renderRow={a=><tr key={a._id}><td><b>{String(a.action||'').replaceAll('_',' ')}</b></td><td>{a.actor?.name||a.user?.name||'System'}</td><td>{a.resourceType||a.entityType||'—'}<small className="block">{a.resourceId||a.entityId||'—'}</small></td><td className="reason-cell">{a.reason||a.metadata?.reason||'—'}</td><td>{date(a.createdAt)}</td></tr>}/>
  </section></Localized>;
}
export function Chats({user,notify,onUnreadCountChange}) {
  const [contacts,setContacts]=useState([]);
  const [conversations,setConversations]=useState([]);
  const [activeId,setActiveId]=useState('');
  const [messages,setMessages]=useState([]);
  const [body,setBody]=useState('');
  const [loading,setLoading]=useState(true);
  const [sending,setSending]=useState(false);
  const [recording,setRecording]=useState(false);
  const [recordingSeconds,setRecordingSeconds]=useState(0);
  const recorderRef=useRef(null);
  const recordingTimerRef=useRef(null);
  const recordingChunksRef=useRef([]);
  const recordingSecondsRef=useRef(0);
  const messagesRef=useRef(null);
  const loadConversations=useCallback(async()=>{
    const [conversationResponse,contactResponse]=await Promise.all([get('/chat/conversations'),get('/chat/contacts')]);
    const rows=conversationResponse.data||[];
    setConversations(rows);
    setContacts(contactResponse.data||[]);
    onUnreadCountChange(rows.reduce((total,row)=>total+(Number(row.unreadCount)||0),0));
    const target=sessionStorage.getItem('jm_chat_conversation_target');
    if(target){
      if(rows.some(row=>String(row._id)===String(target)))setActiveId(String(target));
      sessionStorage.removeItem('jm_chat_conversation_target');
    }
  },[onUnreadCountChange]);
  const loadMessages=useCallback(async(conversationId)=>{
    if(!conversationId)return;
    const response=await get(`/chat/conversations/${conversationId}/messages?limit=100`);
    setMessages(response.data||[]);
    await patch(`/chat/conversations/${conversationId}/read`,{});
  },[]);
  useEffect(()=>{
    let active=true;
    (async()=>{try{await loadConversations();}catch(error){if(active)notify(error.message);}finally{if(active)setLoading(false);}})();
    const timer=window.setInterval(()=>{void loadConversations();if(activeId)void loadMessages(activeId);},5000);
    const realtimeRefresh=event=>{
      if(event.detail?.keys?.some(key=>['chats','chatUnreadCount','notifications'].includes(key))){
        void loadConversations();if(activeId)void loadMessages(activeId);
      }
    };
    window.addEventListener('jm:realtime-activity',realtimeRefresh);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('jm:realtime-activity',realtimeRefresh);};
  },[loadConversations,loadMessages,activeId,notify]);
  useEffect(()=>{if(activeId)void loadMessages(activeId);},[activeId,loadMessages]);
  useEffect(()=>{const node=messagesRef.current;if(node)node.scrollTop=node.scrollHeight;},[messages]);
  const openContact=async contact=>{
    try{const response=await post(`/chat/conversations/${contact._id}`,{});setActiveId(response.data._id);await loadConversations();}
    catch(error){notify(error.message);}
  };
  const send=async event=>{
    event.preventDefault();
    if(!activeId||!body.trim())return;
    setSending(true);
    try{await post(`/chat/conversations/${activeId}/messages`,{body:body.trim()});setBody('');await Promise.all([loadMessages(activeId),loadConversations()]);}
    catch(error){notify(error.message);}
    finally{setSending(false);}
  };
  const stopRecording=()=>recorderRef.current?.stop();
  const startRecording=async()=>{
    if(!activeId||recording)return;
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){notify('Voice recording is not supported by this browser.');return;}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const recorder=new MediaRecorder(stream);
      recorderRef.current=recorder;
      recordingChunksRef.current=[];
      recorder.ondataavailable=event=>{if(event.data?.size)recordingChunksRef.current.push(event.data);};
      recorder.onstop=async()=>{
        stream.getTracks().forEach(track=>track.stop());
        window.clearInterval(recordingTimerRef.current);
        setRecording(false);
        const blob=new Blob(recordingChunksRef.current,{type:recorder.mimeType||'audio/webm'});
        if(!blob.size)return;
        setSending(true);
        try{
          const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});
          await post(`/chat/conversations/${activeId}/voice`,{audioBase64:base64,mimeType:blob.type,durationSeconds:recordingSecondsRef.current});
          await Promise.all([loadMessages(activeId),loadConversations()]);
        }catch(error){notify(error.message);}
        finally{setSending(false);recordingSecondsRef.current=0;setRecordingSeconds(0);}
      };
      recorder.start();
      recordingSecondsRef.current=0;
      setRecordingSeconds(0);
      setRecording(true);
      recordingTimerRef.current=window.setInterval(()=>{recordingSecondsRef.current=Math.min(recordingSecondsRef.current+1,3600);setRecordingSeconds(recordingSecondsRef.current);},1000);
    }catch(error){notify(error.name==='NotAllowedError'?'Microphone permission was denied.':error.message);}
  };
  const activeConversation=conversations.find(row=>String(row._id)==String(activeId));
  const activeParticipant=activeConversation?.participants?.find(participant=>String(participant._id)!==String(user.id));
  const existingIds=new Set(conversations.flatMap(conversation=>conversation.participants?.map(participant=>String(participant._id))||[]));
  const availableContacts=contacts.filter(contact=>!existingIds.has(String(contact._id)));
  return <Localized><section className={`chat-layout ${activeId?'has-conversation':''}`} aria-label="Workspace chat">
    <aside className="chat-sidebar">
      <div className="chat-sidebar-header"><div><h3>Messages</h3><p>{conversations.length} conversations</p></div></div>
      <div className="chat-contact-list">
        {conversations.map(conversation=>{
          const participant=conversation.participants?.find(person=>String(person._id)!==String(user.id));
          if(!participant)return null;
          return <button type="button" key={conversation._id} className={`chat-contact ${String(activeId)==String(conversation._id)?'active':''}`} onClick={()=>setActiveId(conversation._id)}>
            <span className="chat-avatar">{String(participant.name||'U').slice(0,1).toUpperCase()}</span>
            <span className="chat-contact-copy"><b>{participant.name}</b><small>{conversation.lastMessage||roleLabel(participant.role)}</small></span>
            {conversation.unreadCount>0&&<em className="chat-unread">{conversation.unreadCount}</em>}
          </button>;
        })}
        {availableContacts.length>0&&<div className="chat-list-caption">Start a conversation</div>}
        {availableContacts.map(contact=><button type="button" key={contact._id} className="chat-contact" onClick={()=>openContact(contact)}>
          <span className="chat-avatar contact">{String(contact.name||'U').slice(0,1).toUpperCase()}</span>
          <span className="chat-contact-copy"><b>{contact.name}</b><small>{roleLabel(contact.role)}</small></span>
        </button>)}
        {!loading&&!conversations.length&&!availableContacts.length&&<div className="chat-empty-small">No chat contacts available.</div>}
      </div>
    </aside>
    <div className={`chat-thread ${activeId?'has-conversation':''}`}>
      {activeId&&activeParticipant?<>
        <header className="chat-thread-header"><button type="button" className="chat-mobile-back" aria-label="Back to conversations" onClick={()=>setActiveId('')}><ChevronLeft size={20}/></button><span className="chat-avatar large">{String(activeParticipant.name||'U').slice(0,1).toUpperCase()}</span><div><b>{activeParticipant.name}</b><small>{roleLabel(activeParticipant.role)}</small></div></header>
        <div className="chat-messages" ref={messagesRef}>
          {messages.length?messages.map((message,index)=>{
            const senderId=String(message.sender?._id||message.sender||'');
            const mine=senderId===String(user.id);
            const previous=messages[index-1];
            const previousSender=String(previous?.sender?._id||previous?.sender||'');
            const grouped=previous&&previousSender===senderId;
            return <div key={message._id} className={`chat-message-row ${mine?'mine':'theirs'} ${grouped?'grouped':''}`}>
              {!mine&&!grouped&&<span className="chat-avatar bubble-avatar">{String(activeParticipant.name||'U').slice(0,1).toUpperCase()}</span>}
              <div className="chat-message-stack">{message.type==='VOICE'&&message.voice?.url?<div className="chat-voice"><audio controls preload="metadata" src={message.voice.url}/><small>{Math.max(0,Math.round(message.voice.durationSeconds||0))}s</small></div>:<div className="chat-bubble">{message.body}</div>}<time>{message.createdAt?new Date(message.createdAt).toLocaleTimeString(getLocale(),{hour:'2-digit',minute:'2-digit'}):''}</time></div>
            </div>;
          }):<div className="chat-empty-thread"><MessageCircle size={30}/><b>No messages yet</b><p>Send a message to start this conversation.</p></div>}
        </div>
        <form className="chat-compose" onSubmit={send}>
          {recording?<div className="chat-recording" role="status"><span/>Recording {recordingSeconds}s<button type="button" onClick={stopRecording}>Stop & send</button></div>:<>
            {user.chatTextEnabled!==false&&<textarea aria-label="Message" rows={1} value={body} maxLength={4000} onChange={event=>setBody(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();if(body.trim())event.currentTarget.form?.requestSubmit();}}} placeholder="Write a message…"/>}
            {user.chatTextEnabled===false&&<div className="chat-voice-only">Voice messages only</div>}
            <button type="button" className="chat-record-button" aria-label="Record voice message" disabled={sending} onClick={startRecording}><span aria-hidden="true">●</span></button>
            {user.chatTextEnabled!==false&&<Button type="submit" disabled={sending||!body.trim()}>{sending?'Sending…':'Send'}</Button>}
          </>}
        </form>
      </>:<div className="chat-empty-thread"><div className="chat-empty-icon"><MessageCircle size={30}/></div><b>Select a conversation</b><p>Choose someone from the list or start a new conversation.</p></div>}
    </div>
  </section></Localized>;
}
function Notifications({user,data,run,notify,onUnreadCountChange,setPage,initialTab='notifications',notificationUnreadCount=0,chatUnreadCount=0,pagination,onPageChange}){
  const [tab,setTab]=useState(initialTab);
  const rows=data.notifications||[];
  const page=Number(pagination?.page)||1;
  const limit=Number(pagination?.limit)||25;
  const pages=Math.max(1,Math.ceil((Number(pagination?.total)||0)/limit));
  const openNotification=notification=>{
    if(!notification.readAt)void run(()=>patch(`/notifications/${notification._id}/read`));
    const title=String(notification.title||'').toLowerCase();
    const resourceType=String(notification.resourceType||'');
    if(resourceType==='Conversation'||notification.type==='CHAT'||title.includes('chat')||title.includes('message')){
      if(notification.resourceId)sessionStorage.setItem('jm_chat_conversation_target',String(notification.resourceId));
      setTab('chats');
      return;
    }
    if(resourceType==='WalletFunding'||notification.type==='WALLET_FUNDING'||title.includes('funding')||title.includes('wallet')){
      if(notification.resourceId)sessionStorage.setItem('jm_funding_target',String(notification.resourceId));
      setPage('Funding');
      return;
    }
    if(notification.resourceId)sessionStorage.setItem('jm_transfer_target',String(notification.resourceId));
    setPage('Transfers');
  };
  return <Localized><>
    <div className="notification-tabs" role="tablist" aria-label="Notifications and chats">
      <button type="button" role="tab" aria-selected={tab==='notifications'} className={tab==='notifications'?'active':''} onClick={()=>setTab('notifications')}><Bell size={17}/>Notifications{notificationUnreadCount>0&&<em>{notificationUnreadCount}</em>}</button>
      <button type="button" role="tab" aria-selected={tab==='chats'} className={tab==='chats'?'active':''} onClick={()=>setTab('chats')}><MessageCircle size={17}/>Chats{chatUnreadCount>0&&<em>{chatUnreadCount}</em>}</button>
    </div>
    {tab==='notifications'?<section className="panel">
      <div className="panel-head"><div><h3>Recent notifications</h3><p>Important updates related to your transfers and wallet activity.</p></div></div>
      <div className="notification-list">{rows.length?rows.map(n=><button type="button" className={`notification-row ${!n.readAt?'unread':''}`} key={n._id} onClick={()=>openNotification(n)}>
        <div className="notification-icon"><Bell size={17}/></div>
        <div className="notification-content"><b>{n.title}</b><p>{n.message}</p><small>{date(n.createdAt)}</small></div>
        {!n.readAt&&<span className="notification-mark-read">Mark read</span>}
      </button>):<Empty title="You're all caught up" text="New notifications will appear here."/>}</div>
      {pagination?.total>limit&&<div className="pagination-bar">
        <span>Showing {(page-1)*limit+1}–{Math.min(page*limit,pagination.total)} of {pagination.total}</span>
        <div><Button variant="secondary" size="small" disabled={page<=1} onClick={()=>onPageChange(page-1)}>Previous</Button><span>Page {page} of {pages}</span><Button variant="secondary" size="small" disabled={page>=pages} onClick={()=>onPageChange(page+1)}>Next</Button></div>
      </div>}
    </section>:<Chats user={user} notify={notify} onUnreadCountChange={onUnreadCountChange}/>}
  </></Localized>;
}
function ChangePassword({user,onChanged,onProfileUpdated,onLogout}) {
  const [name,setName]=useState(user.name||'');
  const [phone,setPhone]=useState(user.phone||'');
  const [profileBusy,setProfileBusy]=useState(false);
  const [profileError,setProfileError]=useState('');
  const [profileNotice,setProfileNotice]=useState('');
  const [currentPassword,setCurrentPassword]=useState('');
  const [newPassword,setNewPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [activationBusy,setActivationBusy]=useState(false);
  const [activationError,setActivationError]=useState('');
  const [activationNotice,setActivationNotice]=useState('');
  const [twoFactorEnabled,setTwoFactorEnabled]=useState(false);
  const [twoFactorSetup,setTwoFactorSetup]=useState(null);
  const [twoFactorCode,setTwoFactorCode]=useState('');
  const [recoveryCodes,setRecoveryCodes]=useState([]);
  const [securityBusy,setSecurityBusy]=useState(false);
  const [securityError,setSecurityError]=useState('');
  const [securityNotice,setSecurityNotice]=useState('');
  const [sessions,setSessions]=useState([]);
  const [sessionsLoading,setSessionsLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    Promise.all([get('/auth/two-factor/status'),get('/auth/sessions')])
      .then(([status,sessionsResponse])=>{
        if(!active)return;
        setTwoFactorEnabled(status.data?.enabled===true);
        setSessions(Array.isArray(sessionsResponse.data)?sessionsResponse.data:[]);
      })
      .catch(error=>{
        if(active)setSecurityError(error.message);
      })
      .finally(()=>{if(active)setSessionsLoading(false);});
    return()=>{active=false};
  },[]);
  const setupTwoFactor=async()=>{
    setSecurityBusy(true);setSecurityError('');setSecurityNotice('');
    try{
      const response=await post('/auth/two-factor/setup');
      setTwoFactorSetup(response.data);
      setSecurityNotice('Add the setup secret to your authenticator app, then enter the generated code.');
    }catch(error){setSecurityError(error.message);}
    finally{setSecurityBusy(false);}
  };
  const enableTwoFactor=async e=>{
    e.preventDefault();
    setSecurityBusy(true);setSecurityError('');setSecurityNotice('');
    try{
      const response=await post('/auth/two-factor/enable',{code:twoFactorCode});
      setTwoFactorEnabled(true);
      setTwoFactorSetup(null);
      setTwoFactorCode('');
      setRecoveryCodes(response.data?.recoveryCodes||[]);
      setSecurityNotice('Two-factor authentication enabled. Store the recovery codes securely.');
    }catch(error){setSecurityError(error.message);}
    finally{setSecurityBusy(false);}
  };
  const disableTwoFactor=async e=>{
    e.preventDefault();
    setSecurityBusy(true);setSecurityError('');setSecurityNotice('');
    try{
      await post('/auth/two-factor/disable',{code:twoFactorCode});
      setTwoFactorEnabled(false);
      setTwoFactorCode('');
      setRecoveryCodes([]);
      setSecurityNotice('Two-factor authentication disabled.');
    }catch(error){setSecurityError(error.message);}
    finally{setSecurityBusy(false);}
  };
  const revokeSession=async sessionId=>{
    setSecurityBusy(true);setSecurityError('');setSecurityNotice('');
    try{
      await api(`/auth/sessions/${sessionId}`,{method:'DELETE'});
      setSessions(previous=>previous.filter(session=>session.id!==sessionId));
      setSecurityNotice('Session revoked.');
    }catch(error){setSecurityError(error.message);}
    finally{setSecurityBusy(false);}
  };
  const revokeAllSessions=async()=>{
    setSecurityBusy(true);setSecurityError('');setSecurityNotice('');
    try{
      await post('/auth/sessions/revoke-all');
      onLogout();
    }catch(error){setSecurityError(error.message);}
    finally{setSecurityBusy(false);}
  };
  const saveProfile=async e=>{
    e.preventDefault();
    if(profileBusy)return;
    setProfileError('');
    setProfileNotice('');
    const cleanName=name.trim();
    if(!cleanName||cleanName.length>100)return setProfileError('Provide a name of 1–100 characters.');
    const cleanPhone=phone.trim();
    if(cleanPhone.length>30)return setProfileError('Phone number must be 30 characters or fewer.');
    if(cleanPhone&&!/^[+0-9() .-]*$/.test(cleanPhone))return setProfileError('Phone number can contain only numbers and + ( ) . - characters.');
    setProfileBusy(true);
    try {
      const response=await patch('/auth/profile',{name:cleanName,phone:cleanPhone});
      onProfileUpdated(response.data);
      setName(response.data.name);
      setPhone(response.data.phone||'');
      setProfileNotice('Your profile details were updated.');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileBusy(false);
    }
  };
  const activate=async()=>{
    if(activationBusy)return;
    setActivationError('');
    setActivationNotice('');
    setActivationBusy(true);
    try{
      const response=await post('/auth/activate');
      onProfileUpdated(response.data);
      setActivationNotice('Account activated. You can now use the workspace.');
    }catch(err){
      setActivationError(err.requestId?`${err.message} Request ID: ${err.requestId}`:err.message);
    }finally{
      setActivationBusy(false);
    }
  };
  const submit=async e=>{
    e.preventDefault();
    if(busy)return;
    setError('');
    if(newPassword!==confirmPassword)return setError('New password values do not match.');
    if(currentPassword===newPassword)return setError('New password must be different from your current password.');
    const passwordError=passwordPolicyError(newPassword);
    if(passwordError)return setError(passwordError);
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
  return <Localized><div className="stack-lg">{user.status==='PENDING'&&<section className="panel security-panel"><div className="panel-head"><div><h3>Activate account</h3><p>Confirm that you are ready to use this workspace. Changing your password is recommended but optional.</p></div></div><div className="modal-form"><div className="info-note"><ShieldCheck size={16}/> Activation makes your account active. The administrator will not approve it for you.</div>{activationError&&<div className="error-box" role="alert"><AlertTriangle size={16}/>{activationError}</div>}{activationNotice&&<div className="info-note" role="status"><CheckCircle2 size={16}/>{activationNotice}</div>}<div className="modal-actions"><Button type="button" disabled={activationBusy} onClick={activate}>{activationBusy?'Activating…':'Activate account'}</Button></div></div></section>}<section className="panel security-panel"><div className="panel-head"><div><h3>Profile details</h3><p>Update the name and phone number shown for your account.</p></div></div><form className="modal-form" onSubmit={saveProfile}>
    <Field label="Display name"><input type="text" autoComplete="name" minLength={1} maxLength={100} required value={name} onChange={e=>setName(e.target.value)}/></Field>
    <Field label="Phone number"><input type="tel" autoComplete="tel" maxLength={30} pattern="[+0-9() .-]*" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+220 …"/></Field>
    <Field label="Email address"><input type="email" value={user.email} disabled readOnly/></Field>
    {profileError&&<div className="error-box"><AlertTriangle size={16}/>{profileError}</div>}
    {profileNotice&&<div className="info-note" role="status"><CheckCircle2 size={16}/>{profileNotice}</div>}
    <div className="modal-actions"><Button type="submit" disabled={profileBusy}>{profileBusy?'Saving…':'Save profile details'}</Button></div>
  </form></section><section className="panel security-panel"><div className="panel-head"><div><h3>Password security</h3><p>Changing your password revokes all existing sessions.</p></div></div><form className="modal-form" onSubmit={submit}>
    <Field label="Current password"><input type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></Field>
    <Field label="New password"><input type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></Field>
    <Field label="Confirm new password"><input type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></Field>
    {error&&<div className="error-box"><AlertTriangle size={16}/>{error}</div>}
    <div className="modal-actions"><Button type="submit" disabled={busy}>{busy?'Changing…':'Change password and sign out'}</Button></div>
  </form></section><section className="panel security-panel"><div className="panel-head"><div><h3>Two-factor authentication</h3><p>Require a one-time authenticator code in addition to your password.</p></div><Badge value={twoFactorEnabled?'ACTIVE':'DISABLED'}/></div>
    {securityError&&<div className="error-box" role="alert"><AlertTriangle size={16}/>{securityError}</div>}
    {securityNotice&&<div className="info-note" role="status"><CheckCircle2 size={16}/>{securityNotice}</div>}
    {!twoFactorEnabled&&!twoFactorSetup&&<div className="modal-actions"><Button type="button" disabled={securityBusy} onClick={setupTwoFactor}>{securityBusy?'Preparing…':'Set up authenticator'}</Button></div>}
    {!twoFactorEnabled&&twoFactorSetup&&<form className="modal-form" onSubmit={enableTwoFactor}>
      <div className="info-note"><ShieldCheck size={16}/> Add this setup secret to your authenticator app, then enter the current six-digit code.</div>
      <Field label="Setup secret"><input readOnly value={twoFactorSetup.secret} onFocus={e=>e.target.select()}/></Field>
      <Field label="Authenticator code"><input inputMode="numeric" autoComplete="one-time-code" required value={twoFactorCode} onChange={e=>setTwoFactorCode(e.target.value.trim())}/></Field>
      <div className="modal-actions"><Button type="submit" disabled={securityBusy}>{securityBusy?'Enabling…':'Enable two-factor authentication'}</Button></div>
    </form>}
    {twoFactorEnabled&&<form className="modal-form" onSubmit={disableTwoFactor}>
      <Field label="Authenticator code"><input inputMode="numeric" autoComplete="one-time-code" required value={twoFactorCode} onChange={e=>setTwoFactorCode(e.target.value.trim())}/></Field>
      <div className="modal-actions"><Button type="submit" variant="secondary" disabled={securityBusy}>{securityBusy?'Disabling…':'Disable two-factor authentication'}</Button></div>
    </form>}
    {recoveryCodes.length>0&&<div className="recovery-codes"><b>Save these one-time recovery codes</b><p>Each code can be used once if you lose your authenticator.</p><div>{recoveryCodes.map(code=><code key={code}>{code}</code>)}</div></div>}
  </section><section className="panel security-panel"><div className="panel-head"><div><h3>Active sessions</h3><p>Review devices and revoke access you no longer recognize.</p></div><Button type="button" variant="secondary" size="small" disabled={securityBusy||sessionsLoading} onClick={revokeAllSessions}>Revoke all sessions</Button></div>
    {sessionsLoading?<div className="data-refreshing">Loading sessions…</div>:sessions.length===0?<Empty title="No active sessions" text="Sign in again to create a session."/>:<div className="session-list">{sessions.map(session=><div className="session-row" key={session.id}><div><b>{session.userAgent||'Unknown device'}</b><small>{session.ip||'IP unavailable'} · Last used {date(session.lastUsedAt)}</small></div>{session.current?<span className="current-session">Current session</span>:<Button type="button" variant="secondary" size="small" disabled={securityBusy} onClick={()=>revokeSession(session.id)}>Revoke</Button>}</div>)}</div>}
  </section></div></Localized>;
}
function ActionModal({kind,selected,data,user,busy,close,run}){
  const isOwnAdminWallet=['SUPER_ADMIN','ADMIN'].includes(user.role)&&String(selected?.id||selected?._id)===String(user.id);
  const [form,setForm]=useState(kind==='edit-pending-user'?{
    name:selected?.name||'',
    email:selected?.email||'',
    phone:selected?.phone||'',
    password:'',
    passwordConfirm:'',
    reason:''
  }:kind==='adjustment'&&isOwnAdminWallet?{direction:'CREDIT'}:kind==='user-status'?{status:selected?.status==='PENDING'?'DISABLED':selected?.status||'ACTIVE',chatTextEnabled:selected?.chatTextEnabled!==false}:{});const [error,setError]=useState('');const idempotencyKeyForPayload=useMemo(()=>createPayloadIdempotencyKeyResolver(),[]);const modalRun=(fn,options)=>run(fn,{...options,throwOnError:true});const change=(k,v)=>setForm(p=>({...p,[k]:v}));
  const agents=activeAgentOptions([...(data.users||[]),...(data.transferAgents||[])],data.summary||[]);
  const submit=async e=>{e.preventDefault();if(busy)return;setError('');try{
    if(kind==='transfer'){
      const body={recipientName:form.recipientName,recipientPhone:form.recipientPhone,sourceCurrency:form.sourceCurrency,sourceAmount:Number(form.sourceAmount),payoutCurrency:form.payoutCurrency};
      if(['SUPER_ADMIN','ADMIN'].includes(user.role))body.recipientAgentId=form.recipientAgentId;
      if(user.role!=='CUSTOMER'){body.senderName=form.senderName;body.senderPhone=form.senderPhone||'';}
      if(form.exchangeRate||form.payoutAmount){if(form.exchangeRate)body.exchangeRate=Number(form.exchangeRate);if(form.payoutAmount)body.payoutAmount=Number(form.payoutAmount);body.pricingOverrideReason=form.pricingOverrideReason;}
      await modalRun(()=>post('/transfers',body,idempotencyKeyForPayload(body)));
    } else if(kind==='funding') {const body={agentId:form.agentId,currency:form.currency,amount:Number(form.amount),note:form.note||''};await modalRun(()=>post('/wallets/fundings',body,idempotencyKeyForPayload(body)));}
    else if(kind==='assign') await modalRun(()=>post(`/transfers/${selected._id}/assign`,{agentId:form.agentId}));
    else if(kind==='user') {
      const cleanName=String(form.name||'').trim();
      const cleanEmail=String(form.email||'').trim().toLowerCase();
      const cleanPhone=String(form.phone||'').trim();
      const initialPassword=form.password||'';
      if(!cleanName)throw new Error('Enter the member full name.');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)||cleanEmail.length>254)throw new Error('Enter a valid email address.');
      if(cleanPhone&&!/^[+0-9() .-]*$/.test(cleanPhone))throw new Error('Phone number can contain only numbers and + ( ) . - characters.');
      if(cleanPhone.length>30)throw new Error('Phone number must be 30 characters or fewer.');
      if(!['AGENT','CUSTOMER','ADMIN'].includes(form.role))throw new Error('Select a valid account role.');
      if(!['SUPER_ADMIN','ADMIN'].includes(user.role)&&form.role==='ADMIN')throw new Error('Only the Super Admin can create administrator accounts.');
      if(initialPassword!==form.passwordConfirm)throw new Error('Initial passwords do not match.');
      const passwordError=initialPasswordPolicyError(initialPassword);
      if(passwordError)throw new Error(passwordError);
      const body={name:cleanName,email:cleanEmail,phone:cleanPhone,role:form.role,password:initialPassword};
      if(user.role==='SUPER_ADMIN'&&form.role==='ADMIN')body.permissions=form.permissions||[];
      await modalRun(()=>post('/users',body),{resetPages:['users','pendingUsers'],successMessage:'Member created; awaiting self-activation.'});
    }
    else if(kind==='edit-pending-user') {
      const emailChanged=String(form.email||'').trim().toLowerCase()!==selected?.email;
      const cleanName=String(form.name||'').trim();
      const cleanEmail=String(form.email||'').trim().toLowerCase();
      const cleanPhone=String(form.phone||'').trim();
      if(!cleanName||cleanName.length>100)throw new Error('Enter a full name of 1–100 characters.');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)||cleanEmail.length>254)throw new Error('Enter a valid email address.');
      if(cleanPhone&&!/^[+0-9() .-]*$/.test(cleanPhone))throw new Error('Phone number can contain only numbers and + ( ) . - characters.');
      if(cleanPhone.length>30)throw new Error('Phone number must be 30 characters or fewer.');
      if(String(form.reason||'').trim().length<5)throw new Error('Provide a reason of at least 5 characters.');
      if(form.password||form.passwordConfirm){
        if(form.password!==form.passwordConfirm)throw new Error('New password values do not match.');
        const passwordError=initialPasswordPolicyError(form.password||'');
        if(passwordError)throw new Error(passwordError);
      }
      await modalRun(()=>patch(`/users/${selected._id}`,{
        name:cleanName,
        email:cleanEmail,
        phone:cleanPhone,
        reason:form.reason,
        ...(form.password?{password:form.password,passwordConfirm:form.passwordConfirm}:{})
      }),{
        resetPages:['users','pendingUsers'],
        successMessage:emailChanged&&selected?.invitationAccepted===false
          ? 'Email updated; resend invitation.'
          : 'Pending member updated.'
      });
    }
    else if(kind==='rate') await modalRun(()=>post('/rates',{baseCurrency:form.baseCurrency,quoteCurrency:form.quoteCurrency,rate:Number(form.rate),note:form.note||''}));
    else if(kind==='rate-status') await modalRun(()=>patch(`/rates/${selected._id}/status`,{status:form.status,reason:form.reason}));
    else if(kind==='dispute-funding') await modalRun(()=>post(`/wallets/fundings/${selected._id}/dispute`,{reason:form.reason}));
    else if(kind==='resolve-funding') await modalRun(()=>post(`/wallets/fundings/${selected._id}/resolve`,{decision:form.decision,reason:form.reason}));
    else if(kind==='cancel-funding') await modalRun(()=>post(`/wallets/fundings/${selected._id}/cancel`,{reason:form.reason}));
    else if(kind==='adjustment') {const body={currency:form.currency,amount:Number(form.amount),direction:form.direction,reason:form.reason};await modalRun(()=>post(`/wallets/agents/${selected.id}/adjustments`,body,idempotencyKeyForPayload(body)));}
    else if(kind==='user-status') {
      const isPending=selected?.status==='PENDING';
      const cancelling=isPending&&form.status==='DISABLED';
      await modalRun(()=>patch(`/users/${selected._id}/status`,{status:form.status,chatTextEnabled:form.chatTextEnabled!==false,reason:form.reason}),{
        resetPages:isPending?['users','pendingUsers']:['users'],
        successMessage:cancelling?'Pending member cancelled.':'Account status updated.'
      });
    }
    else if(kind==='permissions') await modalRun(()=>patch(`/users/${selected._id}/permissions`,{permissions:form.permissions||[],reason:form.reason}));
    else if(kind==='transfer-more') {const path=form.action==='hold'?'hold':form.action==='release'?'release-hold':'cancel';await modalRun(()=>post(`/transfers/${selected._id}/${path}`,{reason:form.reason}));}
    else if(kind==='reject-transfer') await modalRun(()=>post(`/transfers/${selected._id}/reject`,{reason:form.reason}));
  }catch(err){setError(err.requestId?`${err.message} Request ID: ${err.requestId}`:err.message);}};
  const title=kind==='adjustment'&&isOwnAdminWallet?'Add funds to my administrator wallet':({transfer:'Create a transfer',funding:'Record agent funding',assign:'Assign recipient-side agent',user:'Add team member','edit-pending-user':'Edit pending member',rate:'Add exchange rate','rate-status':'Update exchange rate status','dispute-funding':'Dispute wallet funding','resolve-funding':'Resolve funding dispute','cancel-funding':'Cancel funding',adjustment:'Record wallet adjustment','user-status':'Update account status',permissions:'Administrator permissions','transfer-more':'Transfer actions','reject-transfer':'Reject transfer'})[kind]||'Update';
  const subtitle=kind==='adjustment'&&isOwnAdminWallet?'Credit your available balance. This is recorded as an audited wallet adjustment and requires a reason.':({funding:'Record funds already placed with an agent. The agent must confirm receipt before the wallet is credited.',assign:'Assignment reserves the payout amount. Pending transfers remain pending until administrator approval; approved transfers become assigned for agent confirmation.',adjustment:'Adjustments are permanent financial records and require a clear reason.','edit-pending-user':'Update this pending member’s contact details. Changes are recorded in the audit trail.'})[kind]||'';
  const field=(label,key,props={})=>{const {defaultValue,...inputProps}=props;return <Field label={label}><input value={form[key]??defaultValue??''} onChange={e=>change(key,e.target.value)} {...inputProps}/></Field>;};
  const select=(label,key,options,{required=false}={})=><Field label={label}><select required={required} value={form[key]??''} onChange={e=>change(key,e.target.value)}><option value="">Select {label.toLowerCase()}</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>;
  const reasonField=field('Reason','reason',{required:true,minLength:5,maxLength:500,placeholder:'Explain why this action is necessary…'});
  const isAdmin=['SUPER_ADMIN','ADMIN'].includes(user.role);
  return <Localized><Modal title={title} subtitle={subtitle} onClose={close} wide={kind==='transfer'||kind==='permissions'}><form className="modal-form" onSubmit={submit}>
    {kind==='transfer'&&<><div className="form-section-title">SENDER DETAILS</div>{user.role!=='CUSTOMER'&&<div className="form-grid">{field('Sender name','senderName',{required:true,placeholder:'Full name'})}{field('Sender phone','senderPhone',{placeholder:'+220 …'})}</div>}<div className="form-section-title">RECIPIENT DETAILS</div><div className="form-grid">{field('Recipient full name','recipientName',{required:true,placeholder:'Full legal name'})}{field('Recipient phone','recipientPhone',{required:true,placeholder:'+220 …'})}</div><div className="form-section-title">TRANSFER AMOUNT</div><div className="form-grid">{select('Source currency','sourceCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})),{required:true})}{field('Amount sent','sourceAmount',{type:'number',step:'0.01',min:'0.01',required:true,placeholder:'0.00'})}{select('Payout currency','payoutCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})),{required:true})}</div>{isAdmin&&<>{select('Payout agent','recipientAgentId',agents.map(a=>({value:a._id,label:a.name+' · '+a.email})),{required:true})}{agents.length===0&&<div className="warning-note"><AlertTriangle size={16}/> No active payout agents are available. Create or activate an agent before submitting this transfer.</div>}</>}{isAdmin&&(user.role==='SUPER_ADMIN'||user.permissions?.includes('TRANSFERS_OVERRIDE_PRICING'))&&<details className="advanced-fields"><summary>Pricing override <small>Optional · permission required</small></summary><div className="form-grid">{field('Override exchange rate','exchangeRate',{type:'number',step:'0.00000001',min:'0.000001',placeholder:'Leave blank to use configured rate'})}{field('Override payout amount','payoutAmount',{type:'number',step:'0.01',min:'0.01',placeholder:'Required with rate override'})}</div>{field('Override reason','pricingOverrideReason',{minLength:5,maxLength:500,placeholder:'Explain the pricing override'})}</details>}<div className="info-note"><ShieldCheck size={16}/> The selected agent’s available wallet balance is reserved when you submit. They will receive the transfer and confirm it before payout.</div></>}
    {kind==='funding'&&<><div className="form-grid">{select('Agent','agentId',agents.map(a=>({value:a._id,label:a.name+' · '+a.email})))}{select('Currency','currency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{field('Funding amount','amount',{type:'number',step:'0.01',min:'0.01',required:true,placeholder:'0.00'})}</div>{field('Note (optional)','note',{maxLength:500,placeholder:'Reference or internal note'})}<div className="warning-note"><AlertTriangle size={16}/> This creates a pending record only. The agent must confirm or dispute it before any wallet credit occurs.</div></>}
    {kind==='assign'&&<>{select('Active recipient agent','agentId',agents.map(a=>({value:a._id,label:a.name+' · '+a.email})),{required:true})}<div className="info-note"><Wallet size={16}/> {selected?.payoutCurrency} {money(selected?.payoutAmountMinor,selected?.payoutCurrency)} must be available and will be reserved. {selected?.status==='PENDING_APPROVAL'?'The transfer remains pending until administrator approval; then the assigned agent confirms it.':'The assigned agent confirms it before payout.'}</div></>}
    {kind==='user'&&<><div className="form-grid">{field('Full name','name',{required:true,minLength:1,maxLength:100,placeholder:'Team member name'})}{field('Email address','email',{type:'email',maxLength:254,required:true,placeholder:'name@example.com'})}{field('Phone number','phone',{type:'tel',maxLength:30,pattern:'[+0-9() .-]*',placeholder:'+220 …'})}{select('Account role','role',[{value:'AGENT',label:'Agent'},{value:'CUSTOMER',label:'Customer'},...(user.role==='SUPER_ADMIN'?[{value:'ADMIN',label:'Administrator'}]:[])],{required:true})}{field('Initial password','password',{type:'password',autoComplete:'new-password',minLength:12,maxLength:72,required:true,placeholder:'At least 12 characters'})}{field('Confirm initial password','passwordConfirm',{type:'password',autoComplete:'new-password',minLength:12,maxLength:72,required:true,placeholder:'Re-enter initial password'})}</div><p className="field-note">The member signs in with this email and initial password, then changes the password to activate the account. Use at least 12 characters including a letter; maximum 72 UTF-8 bytes. An administrator can update the initial password until activation. Share it securely.</p>{user.role==='SUPER_ADMIN'&&form.role==='ADMIN'&&<div className="permission-box"><b>Administrator permissions</b><div className="permission-grid">{permissions.map(p=><label key={p}><input type="checkbox" checked={(form.permissions||[]).includes(p)} onChange={e=>change('permissions',e.target.checked?[...(form.permissions||[]),p]:(form.permissions||[]).filter(x=>x!==p))}/>{p.replaceAll('_',' ')}</label>)}</div></div>}</>}
    {kind==='edit-pending-user'&&<><div className="form-grid">{field('Full name','name',{type:'text',required:true,maxLength:100,defaultValue:selected?.name})}{field('Email address','email',{type:'email',required:true,maxLength:254,defaultValue:selected?.email})}{field('Phone number','phone',{type:'tel',maxLength:30,pattern:'[+0-9() .-]*',defaultValue:selected?.phone||''})}{field('Reset initial password','password',{type:'password',autoComplete:'new-password',minLength:12,maxLength:72,placeholder:'Leave blank to keep it unchanged'})}{field('Confirm new initial password','passwordConfirm',{type:'password',autoComplete:'new-password',minLength:12,maxLength:72,placeholder:'Leave blank to keep it unchanged'})}</div>{field('Reason for change','reason',{required:true,minLength:5,maxLength:500,placeholder:'Explain why these details need updating…'})}<div className="info-note"><ShieldCheck size={16}/> The member uses this account to activate it by signing in and changing the initial password. Administrators cannot approve pending accounts here.</div></>}
    {kind==='rate-status'&&<>{select('Rate status','status',[{value:'ACTIVE',label:'Active'},{value:'INACTIVE',label:'Inactive'}])}{reasonField}</>}
    {kind==='rate'&&<><div className="form-grid">{select('Base currency','baseCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{select('Quote currency','quoteCurrency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{field('Exchange rate','rate',{type:'number',min:'0.000001',max:'1000000',step:'0.00000001',required:true,placeholder:'e.g. 70.25'})}</div>{field('Internal note','note',{maxLength:300,placeholder:'Optional context for this rate'})}<div className="info-note"><Activity size={16}/> New rates apply to future transfers only. Existing transfer pricing remains unchanged.</div></>}
    {['dispute-funding','cancel-funding'].includes(kind)&&<>{kind==='dispute-funding'&&<div className="warning-note"><AlertTriangle size={16}/> Disputed funding remains uncredited and unavailable to spend.</div>}{reasonField}</>}
    {kind==='resolve-funding'&&<>{select('Resolution','decision',[{value:'REOPEN',label:'Reopen for agent confirmation'},{value:'CANCEL',label:'Cancel this funding record'}])}{reasonField}</>}
    {kind==='adjustment'&&<><div className="info-note"><Wallet size={16}/> Wallet owner: <b>{selected?.name||'Selected user'}</b>{selected?.email?` · ${selected.email}`:''}{selected?.role?` · ${roleLabel(selected.role)}`:''}. Credits and debits are recorded in the audit trail.</div><div className="form-grid">{select('Currency','currency',['EUR','GBP','GMD'].map(x=>({value:x,label:x})))}{select('Direction','direction',[{value:'CREDIT',label:'Credit available balance'},{value:'DEBIT',label:'Debit available balance'}])}{field('Amount','amount',{type:'number',min:'0.01',step:'0.01',required:true,placeholder:'0.00'})}</div>{reasonField}<div className="warning-note"><AlertTriangle size={16}/> This creates a permanent ledger entry. It does not edit or delete previous financial records.</div></>}
    {kind==='user-status'&&<>{select('Account status','status',selected?.status==='PENDING'?[{value:'DISABLED',label:'Cancel pending member'}]:[{value:'ACTIVE',label:'Active'},{value:'SUSPENDED',label:'Suspended'},{value:'DISABLED',label:'Disabled'}])}<label className="toggle-row"><input type="checkbox" checked={form.chatTextEnabled!==false} onChange={event=>change('chatTextEnabled',event.target.checked)}/><span>Allow text chat. When disabled, this account can only send and receive voice messages.</span></label>{reasonField}</>}
    {kind==='permissions'&&<><div className="permission-box"><b>Permissions for {selected?.name}</b><p>Only grant the minimum access required for this administrator's responsibilities.</p><div className="permission-grid">{permissions.map(p=><label key={p}><input type="checkbox" checked={(form.permissions??selected?.permissions??[]).includes(p)} onChange={e=>change('permissions',e.target.checked?[...(form.permissions??selected?.permissions??[]),p]:(form.permissions??selected?.permissions??[]).filter(x=>x!==p))}/>{p.replaceAll('_',' ')}</label>)}</div></div>{reasonField}</>}
    {kind==='reject-transfer'&&<>{reasonField}<div className="warning-note"><AlertTriangle size={16}/> Rejection is recorded with your reason and cannot be silently reversed.</div></>}
    {kind==='transfer-more'&&<>{select('Action','action',[...(selected?.status==='ON_HOLD'?[{value:'release',label:'Release hold'}]:[{value:'hold',label:'Place on hold'}]),...(selected?.status!=='PROCESSING'&&!(selected?.status==='ON_HOLD'&&(selected?.statusBeforeHold==='PROCESSING'||(!selected?.statusBeforeHold&&selected?.assignedAgent)))?[{value:'cancel',label:'Cancel transfer'}]:[])],{required:true})}{reasonField}<div className="warning-note"><AlertTriangle size={16}/> Transfers already being processed cannot be cancelled, including while on hold. Any eligible reservation will be released when cancelled.</div></>}
    {error&&<div className="error-box"><AlertTriangle size={16}/>{error}</div>}
    <div className="modal-actions"><Button variant="secondary" onClick={close}>Cancel</Button><Button type="submit" disabled={busy}>{busy?'Saving…':kind==='adjustment'&&form.direction==='CREDIT'?'Add funds':kind==='adjustment'&&form.direction==='DEBIT'?'Reduce funds':kind==='transfer'?'Submit transfer':kind==='funding'?'Create pending funding':kind==='user'?'Create member':kind==='edit-pending-user'?'Save member details':'Save changes'}</Button></div>
  </form></Modal></Localized>;
}
