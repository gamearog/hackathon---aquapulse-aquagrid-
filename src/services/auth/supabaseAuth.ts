import type { User, SupabaseClient } from '@supabase/supabase-js';
import type { Profile } from '@/domain/entities';

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const hostedAuthConfigured = Boolean(url && publishableKey);
let clientPromise: Promise<SupabaseClient> | undefined;

export function getSupabase() {
  if (!hostedAuthConfigured) throw new Error('Account sign-in is currently unavailable.');
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, publishableKey, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  );
  return clientPromise;
}

export function toCitizenProfile(user: User): Profile {
  const metadata = user.user_metadata;
  const displayName = typeof metadata.display_name === 'string' ? metadata.display_name.trim().slice(0, 48) : '';
  return {
    id: user.id,
    alias: displayName || 'AquaPulse resident',
    accountLabel: displayName || 'My account',
    role: 'citizen',
    localityId: typeof metadata.locality_id === 'string' ? metadata.locality_id : 'loc-vijay-nagar',
    zoneId: typeof metadata.zone_id === 'string' ? metadata.zone_id : 'zone-vijay-nagar-a',
    assignedZoneIds: [],
    emailVerified: Boolean(user.email_confirmed_at),
    consentLocalityAttestation: metadata.consent_locality === true,
    createdAt: user.created_at,
    isDemoAccount: false,
  };
}

