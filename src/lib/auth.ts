/* Owner sign-in with an email magic link (Supabase Auth, PKCE flow).
 * Visitors who open a share link never sign in. */
import type { User } from '@supabase/supabase-js';
import { supabase, explain } from './supabase';

/** Where the magic link brings the owner back to: this page, without any #… address. */
export const redirectTarget = () => location.origin + location.pathname;

let current: User | null = null;
export const currentUser = () => current;

/** The signed-in owner, or null. Also completes a magic-link sign-in when the page was
 *  opened from the email (the ?code=… in the address is exchanged automatically). */
export async function loadUser(): Promise<{ user: User | null; error: string | null }> {
  const linkError = takeLinkError();
  const hadCode = new URLSearchParams(location.search).has('code');
  const sb = supabase();
  const { data, error } = await sb.auth.getSession();
  current = data.session?.user ?? null;
  let message = linkError;
  if (!current && error) message = friendlyAuthError(error);
  if (!current && hadCode) {
    /* The link's code could not be exchanged: opened in another browser, already used, or expired. */
    message = message || 'That sign-in link couldn’t be used here. Open it in the same browser where you requested it, or request a new link.';
    const q = new URLSearchParams(location.search); [...q.keys()].filter(k => k === 'code' || k.startsWith('sb_') || k.includes('flow')).forEach(k => q.delete(k));
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  }
  return { user: current, error: message };
}

export async function sendMagicLink(email: string): Promise<void> {
  const { error } = await supabase().auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: redirectTarget(), shouldCreateUser: true },
  });
  if (error) throw new Error(friendlyAuthError(error));
}

export async function signOut(): Promise<void> {
  await supabase().auth.signOut({ scope: 'local' });
  current = null;
}

/** Calls `fn` when the session ends (signed out in another tab, or the session was revoked). */
export function onSignedOut(fn: () => void) {
  supabase().auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') fn(); });
}

/** The user's id; throws a readable error when not signed in. */
export async function requireUserId(): Promise<string> {
  if (current) return current.id;
  const { data } = await supabase().auth.getSession();
  if (!data.session) throw new Error('You are signed out. Reload the page and sign in again.');
  current = data.session.user; return current.id;
}

/* An expired or reused link comes back as ?error=…&error_description=… (or in the #…).
   Read it once, then remove it from the address bar. */
function takeLinkError(): string | null {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const desc = q.get('error_description') || h.get('error_description'), code = q.get('error_code') || h.get('error_code');
  if (!desc && !code && !q.get('error') && !h.get('error')) return null;
  ['error', 'error_code', 'error_description'].forEach(k => q.delete(k));
  const search = q.toString();
  history.replaceState(null, '', location.pathname + (search ? '?' + search : ''));
  if (code === 'otp_expired' || /expired|invalid/i.test(desc || '')) return 'That sign-in link has expired or was already used. Enter your email to get a new one.';
  return 'Sign-in didn’t complete: ' + (desc || code) + '. Please request a new link.';
}

function friendlyAuthError(e: any): string {
  const msg = String(e?.message || e || ''), code = String(e?.code || '');
  if (/code verifier|both auth code and code verifier/i.test(msg) || code === 'pkce_code_verifier_missing' || e?.name === 'AuthPKCECodeVerifierMissingError')
    return 'Open the sign-in link in the same browser where you requested it, or request a new link here.';
  if (/email address not authorized|not authorized/i.test(msg))
    return 'Supabase’s built-in email service only sends to members of your Supabase team. To let other people sign in, set up custom SMTP in Supabase (Authentication → Emails → SMTP Settings).';
  if (/over_email_send_rate_limit|email rate limit/i.test(msg + code))
    return 'The sign-in email limit has been reached (Supabase’s built-in email service sends only a few per hour). Try again later, or set up custom SMTP in Supabase to raise the limit.';
  if (/rate limit|too many|security purposes/i.test(msg + code))
    return 'Too many sign-in emails were requested. Wait a minute, then try again.';
  if (/signups not allowed|signup.*disabled/i.test(msg)) return 'New accounts are turned off for this site. Ask the owner to invite you.';
  if (/email.*(provider|logins).*disabled|email_provider_disabled/i.test(msg + code))
    return 'Email sign-in is turned off in Supabase (Authentication → Sign In / Providers → Email).';
  if (/redirect/i.test(msg) && /not allowed|invalid/i.test(msg))
    return `This site’s address isn’t allowed as a sign-in redirect. Add ${redirectTarget()} under Supabase → Authentication → URL Configuration → Redirect URLs.`;
  if (/invalid.*email|email.*invalid|validation_failed/i.test(msg + code)) return 'That email address doesn’t look right.';
  if (/expired|invalid/i.test(msg)) return 'That sign-in link has expired or was already used. Enter your email to get a new one.';
  return explain(e, 'Sign-in').message;
}
