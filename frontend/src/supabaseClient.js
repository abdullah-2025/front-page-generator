/**
 * Frontend Supabase client.
 *
 * Uses only the PUBLIC anon key — the service-role key must NEVER be imported
 * or referenced in any frontend file.
 */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || '';
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY || '';

const missingVariables = [
  !supabaseUrl && 'REACT_APP_SUPABASE_URL',
  !supabaseAnonKey && 'REACT_APP_SUPABASE_ANON_KEY',
].filter(Boolean);

let invalidUrl = false;
try {
  const parsedUrl = new URL(supabaseUrl);
  const isLocal = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
  invalidUrl = (!isLocal && parsedUrl.protocol !== 'https:') || !parsedUrl.hostname;
} catch {
  invalidUrl = Boolean(supabaseUrl);
}

const hasPlaceholder = supabaseUrl.includes('your-project-id')
  || supabaseAnonKey.startsWith('your-');

export const supabaseConfigError = missingVariables.length
  ? `Missing ${missingVariables.join(' and ')}. Restart or rebuild the frontend after setting them.`
  : (invalidUrl || hasPlaceholder)
    ? 'The Supabase URL or public key still contains an invalid/example value. Restart or rebuild the frontend after replacing it.'
    : '';

export const supabase = !supabaseConfigError
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
