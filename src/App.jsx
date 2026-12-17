import { useEffect, useRef, useState } from 'react';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function readableError(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(item => readableError(item)).filter(Boolean).join('; ');
  if (value && typeof value === 'object') {
    const message = value.message ?? value.msg ?? value.detail ?? value.error;
    return message === undefined ? JSON.stringify(value) : readableError(message);
  }
  return value == null ? '' : String(value);
}

async function api(url, options) {
  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = readableError(data.detail ?? data.error ?? data.message);
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return data;
}

const operator = { name: 'Support team' };
const initials = name => (name || 'Support team').split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();

function AccountDialog({ type, status, onClose }) {
  if (!type) return null;
  return <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title">
      <button className="dialog-close" aria-label="Close" onClick={onClose}>×</button>
      {type === 'profile' ? <>
        <span className="account-avatar initials">SM</span><h2 id="account-dialog-title">Support team</h2>
        <p className="dialog-subtitle">Hackathon demo workspace</p>
        <div className="profile-fields"><div><small>Workspace</small><b>SupportMind AI · Local demo</b></div><div><small>Access</small><b>Single operator</b></div></div>
      </> : <>
        <h2 id="account-dialog-title">Workspace services</h2><p className="dialog-subtitle">Configuration status from the backend</p>
        <div className="settings-row"><span className={`settings-dot ${status.memory ? 'ready' : ''}`} /><div><b>Hindsight</b><small>{status.memory ? 'API key configured' : 'API key missing'}</small></div></div>
        <div className="settings-row"><span className={`settings-dot ${status.ai ? 'ready' : ''}`} /><div><b>Groq</b><small>{status.ai ? 'API key configured' : 'API key missing'}</small></div></div>
      </>}
    </section>
  </div>;
}

function Stage({ label, state }) {
  const text = state === 'done' ? 'Complete' : state === 'running' ? 'In progress' : state === 'failed' ? 'Failed' : 'Waiting';
  return <div className={`stage-item ${state}`}><span className="stage-icon">{state === 'done' ? '✓' : state === 'failed' ? '!' : state === 'running' ? '…' : '○'}</span><span>{label}</span><small>{text}</small></div>;
}

function StageInline({ label, state }) {
  const text = state === 'done' ? 'Done' : state === 'running' ? 'Working' : state === 'failed' ? 'Failed' : 'Waiting';
  return <span className={`activity-stage ${state}`}><i>{state === 'done' ? '✓' : state === 'failed' ? '!' : state === 'running' ? '…' : '○'}</i>{label}<small>{text}</small></span>;
}

export default function App() {
  const [customers, setCustomers] = useState([]), [selectedId, setSelectedId] = useState('');
  const [status, setStatus] = useState({}), [view, setView] = useState('chat'), [query, setQuery] = useState('');
  const [message, setMessage] = useState(''), [history, setHistory] = useState([]), [memories, setMemories] = useState([]);
  const [busy, setBusy] = useState(false), [loadingMemories, setLoadingMemories] = useState(false), [memoriesError, setMemoriesError] = useState('');
  const [activity, setActivity] = useState(null), [menuOpen, setMenuOpen] = useState(false), [dialog, setDialog] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const messageEnd = useRef(null), accountRef = useRef(null);
  const customer = customers.find(c => c.id === selectedId);
  const selectedCustomerId = useRef('');
  const notify = text => { setToast(text); window.setTimeout(() => setToast(''), 5000); };
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([api('/api/status'), api('/api/customers')]).then(([serviceStatus, customerList]) => {
      if (!active) return;
      const firstCustomerId = customerList[0]?.id || '';
      selectedCustomerId.current = firstCustomerId;
      setStatus(serviceStatus); setCustomers(customerList); setSelectedId(firstCustomerId);
    }).catch(error => { if (active) notify(`Backend unavailable: ${error.message}`); });
    return () => { active = false; };
  }, []);
  useEffect(() => { messageEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [history, busy]);
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeMenu = event => { if (!accountRef.current?.contains(event.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', closeMenu);
    return () => document.removeEventListener('mousedown', closeMenu);
  }, [menuOpen]);

  async function loadMemories(id = selectedId) {
    if (!id) return;
    setLoadingMemories(true); setMemoriesError('');
    try {
      const data = await api(`/api/memories/${encodeURIComponent(id)}`);
      if (selectedCustomerId.current === id) setMemories(data.memories || []);
    } catch (error) {
      if (selectedCustomerId.current === id) { setMemories([]); setMemoriesError(error.message); }
    } finally { if (selectedCustomerId.current === id) setLoadingMemories(false); }
  }
  useEffect(() => { if (selectedId) loadMemories(selectedId); }, [selectedId]);

  function selectCustomer(id) {
    if (id === selectedId || busy) return;
    selectedCustomerId.current = id;
    setSelectedId(id); setHistory([]); setActivity(null); setMemories([]);
  }
  async function send(text = message) {
    const content = text.trim(); if (!content || !customer || busy) return;
    const customerId = customer.id, previous = history.filter(item => item.role === 'user' || item.role === 'assistant');
    const greeting = new Set(['hi', 'hello', 'hey', 'hi there', 'hello there', 'hey there', 'good morning', 'good afternoon', 'good evening']).has(content.toLowerCase().replace(/[^a-z\s]/g, '').trim());
    setMessage(''); setBusy(true);
    setHistory([...history, { role: 'user', content }]);
    setActivity(greeting ? null : { customerId, customerBankId: null, recalled: null, stages: { recalled: 'running', responseGenerated: 'waiting', memoryRetained: 'waiting' } });
    try {
      if (greeting) {
        const data = await api('/api/chat', { method: 'POST', body: JSON.stringify({ customerId, message: content, history: previous.slice(-8).map(({ role, content: itemContent }) => ({ role, content: itemContent })) }) });
        setHistory(items => [...items, { role: 'assistant', content: data.answer, result: data }]);
        return;
      }
      // Make Hindsight's actual recall visible before asking Groq to generate a reply.
      const recalled = await api('/api/recall', { method: 'POST', body: JSON.stringify({ customerId, query: content }) });
      setActivity({ customerId, customerBankId: recalled.customerBankId, productBankId: recalled.productBankId,
        customerMemories: recalled.customerMemories || [], productMemories: recalled.productMemories || [],
        stages: { recalled: 'done', responseGenerated: 'running', memoryRetained: 'waiting' } });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const data = await api('/api/chat', { method: 'POST', body: JSON.stringify({ customerId, message: content, history: previous.slice(-8).map(({ role, content: itemContent }) => ({ role, content: itemContent })), recallToken: recalled.recallToken }) });
      setHistory(items => [...items, { role: 'assistant', content: data.answer, result: data }]);
      setActivity({ customerId, customerBankId: data.customerBankId, productBankId: data.productBankId,
        customerMemories: data.customerMemories || [], productMemories: data.productMemories || [],
        stages: { recalled: 'done', responseGenerated: 'done', memoryRetained: data.stages?.memoryRetained ? 'done' : 'failed' },
        retainError: data.retainError || '' });
      if (data.stages?.memoryRetained) loadMemories(customerId);
    } catch (error) {
      setHistory(items => [...items, { role: 'error', content: error.message }]);
      setActivity(current => ({ ...current, stages: { ...(current?.stages || {}),
        recalled: current?.stages?.recalled === 'done' ? 'done' : 'failed',
        responseGenerated: 'failed', memoryRetained: 'waiting' }, error: error.message }));
      notify(error.message);
    } finally { setBusy(false); }
  }

  const date = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const hour = now.getHours();
  const greeting = hour >= 5 && hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const filtered = customers.filter(c => `${c.name} ${c.email}`.toLowerCase().includes(query.toLowerCase()));
  const customerMemoryCount = selectedId ? memories.length : 0;

  return <div className="layout">
    <aside className="sidebar"><a className="brand" href="#"><span className="brand-mark">✳</span><span>supportmind<small>AI CUSTOMER CARE</small></span></a><div className="workspace-label">WORKSPACE</div>
      <button className={`nav ${view === 'chat' ? 'active' : ''}`} onClick={() => setView('chat')}><span>◷</span> Support inbox <i>{customers.length}</i></button>
      <button className={`nav ${view === 'memories' ? 'active' : ''}`} onClick={() => setView('memories')}><span>◈</span> Memory explorer</button>
      <div className="side-bottom"><div className="service-card"><span className="pulse" style={{ background: status.memory ? '' : '#e0a545' }}></span><div><b>Hindsight memory</b><small>{status.memory ? 'Credential configured' : 'Setup required'}</small></div></div>
        <div className="account-wrap" ref={accountRef}>
          {menuOpen && <div className="account-menu" role="menu"><div className="account-menu-user"><span className="account-avatar initials compact">SM</span><div><b>Support team</b><small>Demo workspace</small></div></div>
            <button role="menuitem" onClick={() => { setMenuOpen(false); setDialog('profile'); }}><span>♙</span> Profile</button>
            <button role="menuitem" onClick={() => { setMenuOpen(false); setDialog('settings'); }}><span>⚙</span> Settings</button>
          </div>}
          <button className="user-chip" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen(open => !open)}>
            <span className="avatar mini">SM</span><span className="team-label"><b>Support team</b><small>Workspace admin</small></span><span className="dots">···</span>
          </button>
        </div>
      </div>
    </aside>
    <main className="main"><header className="topbar"><div className="crumb">Workspace <span>/</span> <b>{view === 'chat' ? 'Support inbox' : 'Memory explorer'}</b></div><div className="top-right"><span className="today">{date}</span><span className="avatar agent">SM</span></div></header>
      <div className="content"><section className="heading"><div><div className="eyebrow">CUSTOMER CARE · LIVE WORKSPACE</div><h1>{greeting}, team <span>✳</span></h1><p>Customer context that carries forward between conversations.</p></div><button className="outline-button" onClick={() => loadMemories()}>↻ <span>Refresh memories</span></button></section>
        <section className="stats"><div className="stat"><span>DEMO CUSTOMERS</span><b>{String(customers.length).padStart(2, '0')}</b><small>Maya, James and Priya</small></div><div className="stat"><span>ACTIVE CUSTOMER</span><b className="stat-name">{customer?.name || '—'}</b><small>{customer?.plan || 'Select a customer'}</small></div><div className="stat"><span>STORED CUSTOMER MEMORIES</span><b>{loadingMemories ? '…' : customerMemoryCount}</b><small>{customer ? `From ${customer.id}'s Hindsight bank` : 'Select a customer'}</small></div></section>
        {view === 'memories' ? <section className="memory-view"><div className="memory-toolbar"><div><h2>Customer Memory Explorer</h2><p>Persisted memories returned by Hindsight for the selected customer.</p></div><button className="outline-button" onClick={() => loadMemories()}>↻ Refresh</button></div>
          <div className="memory-customer-tabs">{customers.map(c => <button key={c.id} disabled={busy} className={c.id === selectedId ? 'selected' : ''} onClick={() => selectCustomer(c.id)}>{c.initials} <span>{c.name}</span></button>)}</div>
          <div className="memory-summary">{customer ? <>Private bank: <code>{`supportmind_${customer.id}`}</code> <span>·</span> {memories.length} stored memories <span>·</span> Live Hindsight data</> : 'Select a customer'}</div>
          {loadingMemories ? <div className="loading">Loading this customer's memories from Hindsight…</div> : memoriesError ? <div className="error-state"><b>Hindsight could not list memories</b><p>{memoriesError}</p></div> : memories.length ? memories.map((m, i) => <article className="memory-item" key={`${m.created_at}-${i}`}><p>{m.text}</p><small>{m.type || 'Hindsight memory'} {m.created_at ? `· ${m.created_at}` : ''}</small></article>) : <div className="empty">No memories are currently returned for this customer by Hindsight.<br />Run the returning customer demo to add a real conversation memory.</div>}
        </section> : <section className="workspace">
          <aside className="customers-panel"><div className="panel-title"><div><h2>Customers</h2><small>Three synthetic demo profiles</small></div><button className="icon-btn" title="Search">⌕</button></div><label className="search"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search customers…" /></label><div className="customer-list">{filtered.map(c => <button key={c.id} disabled={busy} className={`customer-row ${c.id === selectedId ? 'selected' : ''}`} onClick={() => selectCustomer(c.id)}><span className="avatar" style={{ background: c.color }}>{c.initials || initials(c.name)}</span><span><b>{c.name}</b><small>{c.email}</small></span><span className="row-last">{c.plan}</span></button>)}</div><div className="privacy-note"><span>◈</span><div><b>Private by design</b><small>Each customer's private memories use a separate bank.</small></div></div></aside>
          <section className="conversation"><div className="conversation-head"><div className="customer-info">{customer && <><span className="avatar" style={{ background: customer.color }}>{customer.initials || initials(customer.name)}</span><span><b>{customer.name}</b><small>{customer.email} · {customer.plan} plan · {memories.length} saved memories</small></span><span className={`customer-status ${busy ? 'responding' : memories.length ? 'returning' : 'ready'}`}>{busy ? 'AI replying' : memories.length ? 'Returning customer' : 'No saved history'}</span></>}</div><button className="soft-button" onClick={() => setView('memories')}>◈ <span>Explore memories</span></button></div>
            {activity?.customerId === selectedId && <details className="activity-panel"><summary className="activity-summary">
              <span className="activity-summary-label"><i>◈</i>Memory activity</span>
              <span className="activity-summary-stages"><StageInline label="Recalled" state={activity.stages?.recalled} /><StageInline label="Response generated" state={activity.stages?.responseGenerated} /><StageInline label="Memory retained" state={activity.stages?.memoryRetained} /></span>
              <span className="activity-summary-meta"><b>{activity.customerMemories ? activity.customerMemories.length : '—'} memories</b><code>{activity.customerBankId || 'Resolving bank…'}</code><i className="activity-chevron">⌄</i></span>
            </summary><div className="activity-details"><div className="activity-details-inner">
              <div className="activity-details-head"><b>Hindsight context used for this reply</b>{activity.productBankId && <span>Shared bank: <code>{activity.productBankId}</code></span>}</div>
              <div className="stage-list"><Stage label="Recalled" state={activity.stages?.recalled} /><Stage label="Response Generated" state={activity.stages?.responseGenerated} /><Stage label="Memory Retained" state={activity.stages?.memoryRetained} /></div>
              {activity.customerMemories && <div className="recalled-context">
                <section className="memory-context-group"><b>Customer memories used ({activity.customerMemories.length})</b>{activity.customerMemories.length ? <>
                  {activity.customerMemories.slice(0, 2).map((m, i) => <p className="memory-snippet" key={i}>{m.text}</p>)}
                  {activity.customerMemories.length > 2 && <details><summary>Show {activity.customerMemories.length - 2} more customer memories</summary>{activity.customerMemories.slice(2).map((m, i) => <p className="memory-snippet" key={i}>{m.text}</p>)}</details>}
                </> : <p>No relevant private customer memories were returned by Hindsight.</p>}</section>
                <section className="memory-context-group"><b>Shared product memories ({activity.productMemories?.length || 0})</b>{activity.productMemories?.length ? <>
                  {activity.productMemories.slice(0, 1).map((m, i) => <p className="memory-snippet" key={i}>{m.text}</p>)}
                  {activity.productMemories.length > 1 && <details><summary>Show {activity.productMemories.length - 1} more product memories</summary>{activity.productMemories.slice(1).map((m, i) => <p className="memory-snippet" key={i}>{m.text}</p>)}</details>}
                </> : <p>No shared product memories were returned by Hindsight.</p>}</section>
              </div>}
              {activity.error && <div className="activity-error">{activity.error}</div>}{activity.retainError && <div className="activity-error">Reply was generated, but Hindsight retention failed: {activity.retainError}</div>}
            </div></div></details>}
            <div className="messages">{history.length === 0 ? <div className="welcome"><div className="welcome-icon">✳</div><h3>Try the returning customer demo</h3><p>First tell a customer about a non-urgent issue. Then send another message in this conversation, or return later and start again: the agent recalls only that customer's stored history.</p><div className="suggestions"><button onClick={() => send('My notification emails stopped arriving after I changed my settings yesterday. Please help me troubleshoot.')}>Report an email issue</button><button onClick={() => send('I already tried refreshing, but it did not help. What did we discuss about my email issue?')}>Ask as a returning customer</button></div></div> : history.map((m, i) => <div key={i} className={`bubble ${m.role === 'user' ? 'user' : m.role === 'error' ? 'error-bubble' : 'assistant'}`}>{m.content}{m.role === 'assistant' && <div className="bubble-meta">{m.result?.responseSource === 'quick_greeting' ? 'Simple greeting · no memories recalled or saved' : `Groq generated · ${m.result?.stages?.memoryRetained ? 'Hindsight retained' : 'Hindsight retention failed'} · ${m.result?.recalled ?? 0} recalled private memories`}</div>}</div>)}{busy && <div className="bubble assistant">{activity?.stages?.recalled === 'done' ? 'Generating a reply with recalled context…' : activity ? 'Recalling this customer’s context…' : 'Replying…'}</div>}<div ref={messageEnd} /></div>
            <form className="composer" onSubmit={event => { event.preventDefault(); send(); }}><textarea rows="1" value={message} onChange={event => setMessage(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } }} maxLength={4000} placeholder={`Reply to ${customer?.name || 'customer'}…`} /><div className="compose-bottom"><span>Demo data only. The assistant will say when it cannot verify a live account action.</span><button disabled={busy || !message.trim() || !customer} type="submit">{busy ? 'Working…' : <>Send <span>↑</span></>}</button></div></form>
          </section></section>}
        <footer>SupportMind AI <span>·</span> Persistent memory, thoughtful support <span className="footer-right">Built for Hack with Hyderabad 4.0</span></footer>
      </div></main>{toast && <div className="toast">{toast}</div>}
    <AccountDialog type={dialog} status={status} onClose={() => setDialog(null)} />
  </div>;
}
