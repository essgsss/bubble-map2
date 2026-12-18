/* Supabase connection.
 *
 * Configured by two build-time variables (in .env.local, or Vercel → Environment Variables):
 *   VITE_SUPABASE_URL       https://<project-ref>.supabase.co
 *   VITE_SUPABASE_ANON_KEY  the anon / publishable key
 * `npm run build` refuses to build without them, or with a secret / service-role key
 * (see vite.config.ts), so a deployment can never go live half-configured.
 *
 * Only the public key is used here. Every read and write is checked by Row Level
 * Security in the database (supabase/migrations/), so no secret key is ever needed.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || '').trim().replace(/\/+$/, '');
export const SUPABASE_KEY = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '').trim();
export const MIGRATION_FILE = 'supabase/migrations/20261217130000_bubble_map_initial.sql';
export const SCHEMA_VERSION = 1;
/** Private bucket: owners' photos and reference images, at <user id>/<image id>. */
export const BUCKET_MAP = 'map-assets';
/** Public bucket: photo copies for share links, at <user id>/<random name>. */
export const BUCKET_SHARED = 'shared-assets';

/** What is wrong with the configuration, or null when it looks usable. (Dev server only:
 *  production builds fail before this can happen.) */
export function configProblem(): string | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) return 'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are not set. Add them to .env.local and restart `npm run dev`.';
  try { const u = new URL(SUPABASE_URL); if (!/^https?:$/.test(u.protocol)) throw 0; } catch { return 'VITE_SUPABASE_URL is not a valid address. It should look like https://<project-ref>.supabase.co'; }
  return null;
}

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      // PKCE: the magic link returns with ?code=… (exchanged automatically), which leaves the
      // app's own #map-… / #view-… addresses untouched.
      flowType: 'pkce',
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
      storageKey: 'bubble-map-auth',
    },
  });
  return client;
}

/** Turns Supabase errors into messages that say what to fix. */
export function explain(err: any, action = 'Supabase request'): Error {
  const code = String(err?.code ?? ''), msg = String(err?.message ?? err ?? '');
  if (code === 'PGRST205' || code === '42P01' || code === 'PGRST202' || /schema cache|does not exist/i.test(msg))
    return new Error(`The database isn’t set up yet. Run ${MIGRATION_FILE} in the Supabase SQL Editor, then reload.`);
  if (/bucket not found/i.test(msg))
    return new Error(`The storage buckets are missing. Run ${MIGRATION_FILE} in the Supabase SQL Editor, then reload.`);
  if (/invalid api key|no api key/i.test(msg))
    return new Error('Supabase rejected the key. Check VITE_SUPABASE_ANON_KEY (the anon / publishable key).');
  if (/jwt expired|invalid jwt|PGRST301|PGRST303/i.test(msg + code))
    return new Error('Your session has expired. Reload the page and sign in again.');
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg))
    return new Error('Could not reach Supabase. Check your internet connection.');
  return new Error(`${action} failed: ${msg || 'unknown error'}`);
}

export const randomName = (bytes = 16) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('');
