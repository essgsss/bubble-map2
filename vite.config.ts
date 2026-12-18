import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Build guard: a production build without a working Supabase configuration would deploy a
 * site where sign-in and sharing can't work. So `npm run build` (locally or on Vercel) stops
 * with an explanation when:
 *   - VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing or empty,
 *   - the URL is not a valid http(s) address,
 *   - the key is a secret / service-role key (it would be published inside the website).
 * `npm run dev` is not blocked: the app shows a setup screen instead.
 */
export function supabaseEnvProblems(env: Record<string, string | undefined>): string[] {
  const url = (env.VITE_SUPABASE_URL || '').trim(), key = (env.VITE_SUPABASE_ANON_KEY || '').trim();
  const out: string[] = [];
  if (!url) out.push('VITE_SUPABASE_URL is not set.');
  else { try { const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw 0; } catch { out.push(`VITE_SUPABASE_URL is not a valid address: "${url}". Expected https://<project-ref>.supabase.co`); } }
  if (!key) out.push('VITE_SUPABASE_ANON_KEY is not set.');
  else if (/^sb_secret_/.test(key)) out.push('VITE_SUPABASE_ANON_KEY is a SECRET key (sb_secret_…). Use the publishable / anon key instead, and rotate the secret key in Supabase if it was shared.');
  else if (key.split('.').length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8'));
      if (payload.role === 'service_role') out.push('VITE_SUPABASE_ANON_KEY is the SERVICE ROLE key. Use the anon key instead, and rotate the service role key in Supabase if it was shared.');
      else if (payload.role && payload.role !== 'anon') out.push(`VITE_SUPABASE_ANON_KEY has role "${payload.role}"; expected the anon key.`);
    } catch { out.push('VITE_SUPABASE_ANON_KEY is not a valid Supabase key.'); }
  } else if (!/^sb_publishable_/.test(key)) out.push('VITE_SUPABASE_ANON_KEY does not look like a Supabase anon or publishable key.');
  return out;
}

function requireSupabaseEnv(): Plugin {
  return {
    name: 'require-supabase-env',
    config(_config, { command, mode }) {
      if (command !== 'build') return;
      const problems = supabaseEnvProblems(loadEnv(mode, process.cwd(), 'VITE_'));
      if (problems.length) throw new Error([
        '', 'Build stopped: Supabase is not configured correctly.', ...problems.map(p => '  • ' + p), '',
        'Locally: put both values in .env.local (see .env.example).',
        'On Vercel: Project → Settings → Environment Variables → add both for Production AND Preview, then redeploy.', '',
      ].join('\n'));
    },
  };
}

// base: './' makes the built site work from any folder or sub-path.
export default defineConfig({
  plugins: [requireSupabaseEnv(), react()],
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
