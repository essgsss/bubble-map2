/* Startup: decides what this visit is.
 *   #view-<id>-<key>  → a share link: Explore-only viewer, no sign-in
 *   #status           → connection check (works signed in or out)
 *   anything else     → the owner's app: sign-in screen, or home page / map when signed in
 */
import { startBubbleMap } from './engine/bubbleMap';
import { parseViewHash } from './lib/shareLinks';
import { configProblem } from './lib/supabase';
import { loadUser, sendMagicLink, onSignedOut } from './lib/auth';
import { runChecks, type Check } from './lib/health';

const $ = (s: string): any => document.querySelector(s);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function loading(on: boolean, text = 'Loading…') {
  $('#gate').hidden = !on; $('#gT').textContent = text; $('#gP').textContent = ''; $('#gSpin').hidden = !on;
}

export async function boot() {
  if (parseViewHash(location.hash)) { startBubbleMap('viewer'); return; }
  if (location.hash === '#status' || configProblem()) { showStatus(); return; }
  loading(true);
  const { user, error } = await loadUser();
  if (!user) { loading(false); showSignIn(error); return; }
  onSignedOut(() => location.replace(location.pathname));
  startBubbleMap('owner');
  // The engine shows the home page or a map; drop the loading screen once it has.
  const done = () => document.body.classList.contains('home') || !!document.querySelector('#L .node') || !$('#home').hidden;
  const t0 = Date.now(); const wait = () => (done() || Date.now() - t0 > 15000) ? loading(false) : setTimeout(wait, 60); wait();
}

/* ---------- sign-in screen ---------- */
/* Before the editor starts, following a #status or share link means a different screen. */
const reloadOnHashChange = () => addEventListener('hashchange', () => location.reload());

function showSignIn(error: string | null) {
  $('#signin').hidden = false; reloadOnHashChange();
  const err = (t: string | null) => { $('#siErr').hidden = !t; $('#siErr').textContent = t || ''; };
  err(error);
  const email = $('#siEmail'); email.focus();
  $('#siForm').addEventListener('submit', async (e: Event) => {
    e.preventDefault();
    const v = String(email.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { err('Enter a valid email address.'); email.focus(); return; }
    const btn = $('#siSend'); btn.disabled = true; btn.textContent = 'Sending…'; err(null);
    try {
      await sendMagicLink(v);
      $('#siSentTo').textContent = v; $('#siAsk').hidden = true; $('#siSent').hidden = false;
    } catch (x: any) { err(x?.message || 'The link couldn’t be sent. Please try again.'); }
    finally { btn.disabled = false; btn.textContent = 'Send link'; }
  });
  $('#siAgain').onclick = () => { $('#siSent').hidden = true; $('#siAsk').hidden = false; err(null); email.focus(); email.select(); };
}

/* ---------- connection check ---------- */
const MARK: Record<string, string> = { ok: '✓', fail: '!', warn: '!', info: 'i', wait: '…' };
function showStatus() {
  $('#status').hidden = false; reloadOnHashChange();
  document.title = 'Connection check — Interactive Bubble Map';
  const list = $('#stList'), sub = $('#stSub');
  const draw = (items: (Check | { label: string; state: 'wait'; detail: string })[]) => {
    list.innerHTML = items.map(c => `<li class="${c.state}"><span class="dot" aria-hidden="true">${MARK[c.state]}</span><div><b>${esc(c.label)}</b><p>${c.detail}</p></div></li>`).join('');
  };
  const run = async () => {
    $('#stRun').disabled = true; draw([{ label: 'Checking…', state: 'wait', detail: '' }]);
    try {
      const items = await runChecks(); draw(items);
      const bad = items.filter(c => c.state === 'fail').length;
      sub.textContent = bad ? `${bad} problem${bad > 1 ? 's' : ''} found. Fix ${bad > 1 ? 'them' : 'it'}, then run the check again.` : 'Everything this site needs from Supabase is in place.';
    } catch (e: any) { draw([{ label: 'The check stopped', state: 'fail', detail: esc(e?.message || String(e)) }]); }
    finally { $('#stRun').disabled = false; }
  };
  $('#stRun').onclick = run;
  $('#stBack').onclick = (e: Event) => { e.preventDefault(); location.replace(location.pathname); };
  run();
}
