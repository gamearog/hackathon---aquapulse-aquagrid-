import type { Profile } from '@/domain/entities';
import { DEMO_PROFILES } from '@/data/demo/seedData';

export interface AuthSession {
  user: Profile | null;
  mode: 'demo';
  authenticatedAt: string | null;
}

export interface AuthAdapter {
  readonly mode: 'demo' | 'supabase';
  getSession(): Promise<AuthSession>;
  listDemoProfiles(): Profile[];
  signInAsDemoProfile(profileId: string): Promise<AuthSession>;
  updateCurrentProfile(patch: Partial<Pick<Profile, 'alias' | 'localityId' | 'zoneId' | 'consentLocalityAttestation'>>): Promise<Profile | null>;
  signOut(): Promise<void>;
}

const DEMO_SESSION_KEY = 'aquapulse_demo_session_v1';

export class LocalDemoAuthAdapter implements AuthAdapter {
  readonly mode = 'demo' as const;

  listDemoProfiles(): Profile[] {
    return DEMO_PROFILES;
  }

  async getSession(): Promise<AuthSession> {
    try {
      const raw = localStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) {
        return { user: null, mode: 'demo', authenticatedAt: null };
      }
      const parsed = JSON.parse(raw) as AuthSession;
      if (!parsed.user) {
        return { user: null, mode: 'demo', authenticatedAt: null };
      }
      return parsed;
    } catch {
      return { user: null, mode: 'demo', authenticatedAt: null };
    }
  }

  async signInAsDemoProfile(profileId: string): Promise<AuthSession> {
    const profile = DEMO_PROFILES.find((p) => p.id === profileId);
    if (!profile) {
      throw new Error(`Unknown demonstration profile: ${profileId}`);
    }
    const session: AuthSession = {
      user: { ...profile },
      mode: 'demo',
      authenticatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Storage may be restricted in private mode; session still active in memory
    }
    return session;
  }

  async updateCurrentProfile(
    patch: Partial<Pick<Profile, 'alias' | 'localityId' | 'zoneId' | 'consentLocalityAttestation'>>
  ): Promise<Profile | null> {
    const current = await this.getSession();
    if (!current.user) return null;
    const updated: Profile = {
      ...current.user,
      ...patch,
    };
    const nextSession: AuthSession = {
      ...current,
      user: updated,
    };
    try {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // Ignore storage write error
    }
    return updated;
  }

  async signOut(): Promise<void> {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // Ignore
    }
  }
}

export const demoAuthAdapter: AuthAdapter = new LocalDemoAuthAdapter();
