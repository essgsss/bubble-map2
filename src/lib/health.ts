/* Connection check: everything this deployment needs from Supabase, tested from the browser
 * with the public key only (the same access a visitor has), plus the signed-in owner's
 * access when someone is signed in. */
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY, MIGRATION_FILE, SCHEMA_VERSION, BUCKET_MAP, BUCKET_SHARED, configProblem, supabase } from './supabase';
import { redirectTarget } from './auth';

export type CheckState = 'ok' | 'fail' | 'warn' | 'info';
export interface Check { label: string; state: CheckState; detail: string }

const runSql = `Run <code>${MIGRATION_FILE}</code> in Supabase → SQL Editor.`;

export async function runChecks(): Promise<Check[]> {
  const out: Check[] = [];
  const problem = configProblem();
  if (problem) { out.push({ label: 'Configuration', state: 'fail', detail: problem }); return out; }
  const host = new URL(SUPABASE_URL).host;
  const keyKind = SUPABASE_KEY.startsWith('sb_publishable_') ? 'publishable key' : 'anon key';
  out.push({ label: 'Configuration', state: 'ok', detail: `Supabase project <code>${host}</code>, using the ${keyKind}.` });

  // 1. Reachable, key accepted, email sign-in enabled
  let settings: any = null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    if (r.status === 401 || r.status === 403) { out.push({ label: 'Supabase connection', state: 'fail', detail: 'Supabase rejected the key. Copy the anon / publishable key again from Project Settings → API Keys, update VITE_SUPABASE_ANON_KEY and rebuild.' }); return out; }
    settings = await r.json();
    out.push({ label: 'Supabase connection', state: 'ok', detail: 'Reached the project and the key was accepted.' });
  } catch {
    out.push({ label: 'Supabase connection', state: 'fail', detail: `Could not reach ${host}. Check VITE_SUPABASE_URL, and that the project isn’t paused (Supabase pauses inactive free projects).` });
    return out;
  }
  if (settings?.external?.email === false) out.push({ label: 'Email sign-in', state: 'fail', detail: 'Email sign-in is turned off. Turn it on under Authentication → Sign In / Providers → Email.' });
  else if (settings?.disable_signup) out.push({ label: 'Email sign-in', state: 'warn', detail: 'Email sign-in is on, but new sign-ups are turned off: only existing users can sign in.' });
  else out.push({ label: 'Email sign-in', state: 'ok', detail: 'Email (magic link) sign-in is enabled.' });

  // 2. Database set up (migration run), using a separate client with no session = a visitor
  const visitor = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'bubble-map-check' } });
  const v = await visitor.rpc('bubble_map_schema_version');
  if (v.error) {
    out.push({ label: 'Database setup', state: 'fail', detail: /PGRST202|schema cache|does not exist/i.test(v.error.code + v.error.message) ? `Not set up yet. ${runSql}` : `Couldn’t check: ${v.error.message}` });
    return out;
  }
  out.push({ label: 'Database setup', state: v.data === SCHEMA_VERSION ? 'ok' : 'warn', detail: v.data === SCHEMA_VERSION ? 'Tables, sharing function and policies are installed.' : `Database is at version ${v.data}; this app expects ${SCHEMA_VERSION}. ${runSql}` });

  const s = await visitor.rpc('get_shared_map', { p_id: '000000000000000000000000' });
  out.push(s.error ? { label: 'Share links', state: 'fail', detail: `The sharing function isn’t working: ${s.error.message}. ${runSql}` }
    : { label: 'Share links', state: 'ok', detail: 'Visitors can open share links without signing in.' });

  // 3. Visitors are locked out of the tables (Row Level Security / grants)
  const [mt, st] = await Promise.all([visitor.from('maps').select('id').limit(1), visitor.from('map_shares').select('id').limit(1)]);
  const locked = (r: any) => !!r.error && (r.error.code === '42501' || /permission denied/i.test(r.error.message));
  if (locked(mt) && locked(st)) out.push({ label: 'Visitor access', state: 'ok', detail: 'Visitors can’t read, list or change maps or links (refused by the database).' });
  else if (!mt.error || !st.error) out.push({ label: 'Visitor access', state: 'fail', detail: `Visitors can read a table directly. The security rules are not as expected. ${runSql}` });
  else out.push({ label: 'Visitor access', state: 'warn', detail: `Unexpected answer: ${(mt.error || st.error).message}` });

  // 4. Shared photos bucket (public)
  try {
    const r = await fetch(`${SUPABASE_URL}/storage/v1/object/public/${BUCKET_SHARED}/__connection_check__.png`);
    const t = await r.text();
    if (/bucket not found/i.test(t)) out.push({ label: 'Photo storage', state: 'fail', detail: `The storage buckets are missing. ${runSql}` });
    else out.push({ label: 'Photo storage', state: 'ok', detail: 'The public bucket for shared photos exists.' });
  } catch { out.push({ label: 'Photo storage', state: 'warn', detail: 'Couldn’t check the storage buckets.' }); }

  // 5. Sign-in return address: can't be read from the browser, so say what to set
  out.push({ label: 'Sign-in return address', state: 'info', detail: `In Supabase → Authentication → URL Configuration, the <b>Redirect URLs</b> list must include <code>${redirectTarget()}</code> (and the <b>Site URL</b> should be your live site’s address). Otherwise sign-in links take people to the wrong place.` });

  // 6. Signed-in owner (only when someone is signed in in this browser)
  const { data } = await supabase().auth.getSession();
  const u = data.session?.user;
  if (u) {
    const m = await supabase().from('maps').select('id').limit(1);
    const f = await supabase().storage.from(BUCKET_MAP).download(`${u.id}/__connection_check__`);
    const bucketMissing = !!f.error && /bucket not found/i.test(f.error.message + JSON.stringify((f.error as any).originalError || ''));
    out.push(m.error || bucketMissing
      ? { label: `Signed in as ${u.email}`, state: 'fail', detail: m.error ? `Your maps couldn’t be read: ${m.error.message}` : `The private photo bucket is missing. ${runSql}` }
      : { label: `Signed in as ${u.email}`, state: 'ok', detail: 'Your account can read and save maps and photos.' });
  } else out.push({ label: 'Owner access', state: 'info', detail: 'Not signed in in this browser, so owner access wasn’t checked. Sign in, then run the check again.' });
  return out;
}
