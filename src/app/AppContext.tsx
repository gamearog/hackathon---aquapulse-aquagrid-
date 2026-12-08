import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AIActionDraft,
  AppNotification,
  DraftRecoveryState,
  ForecastModelRun,
  MicroZone,
  NetworkScenario,
  OfflineQueuedReport,
  Profile,
  ReviewRecord,
  TankerAllocationResult,
  WaterReport,
} from '@/domain/entities';
import {
  appRepository,
  type AquaPulseSnapshot,
  type SubmitReportInput,
  type SubmitReportResult,
} from '@/services/repositories/appRepository';
import { demoAuthAdapter } from '@/services/auth/authAdapter';
import { getSupabase, hostedAuthConfigured, toCitizenProfile } from '@/services/auth/supabaseAuth';
import { localNotificationBus } from '@/services/notifications/notificationService';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'default' | 'success' | 'error';
}

export interface GuestPromptDraft {
  text: string;
  kind?: 'chat' | 'report';
  localityId?: string;
  createdAt: string;
}

interface AppContextValue {
  user: Profile | null;
  demoProfiles: Profile[];
  snapshot: AquaPulseSnapshot | null;
  loading: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  reducedMotion: boolean;
  guestPromptDraft: GuestPromptDraft | null;
  setGuestPromptDraft: (draft: GuestPromptDraft | null) => void;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  signInDemo: (profileId: string) => Promise<Profile>;
  updateProfile: (patch: Partial<Pick<Profile, 'alias' | 'localityId' | 'zoneId' | 'consentLocalityAttestation'>>) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSnapshot: () => Promise<void>;
  resetDemo: () => Promise<void>;
  submitReport: (input: Omit<SubmitReportInput, 'actor'>) => Promise<SubmitReportResult>;
  updateReport: (
    reportId: string,
    patch: { description?: string; correctionNote?: string; resolutionFeedback?: string }
  ) => Promise<WaterReport>;
  confirmIncident: (incidentId: string) => Promise<{ alreadyConfirmed: boolean }>;
  reviewTarget: (input: {
    targetType: ReviewRecord['targetType'];
    targetId: string;
    decision: ReviewRecord['decision'];
    reason: string;
  }) => Promise<void>;
  createCommunityPost: (input: {
    localityId: string;
    zoneId: string;
    category: WaterReport['category'];
    observedAt: string;
    title: string;
    body: string;
    linkedIncidentId?: string;
    postType?: 'observation' | 'restoration_update' | 'official_notice';
  }) => Promise<void>;
  addComment: (postId: string, body: string) => Promise<void>;
  togglePostHelpful: (postId: string) => Promise<void>;
  togglePostFollow: (postId: string) => Promise<void>;
  flagCommunityPost: (postId: string, reason: string) => Promise<void>;
  moderateCommunityPost: (
    postId: string,
    status: 'visible' | 'flagged' | 'redacted' | 'removed',
    reason: string
  ) => Promise<void>;
  markPostConverted: (postId: string, reportId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  addMicroZone: (input: { localityId: string; name: string; label: string }) => Promise<MicroZone>;
  assignAdminZone: (input: { adminId: string; zoneId: string }) => Promise<void>;
  saveDraftRecovery: (draft: DraftRecoveryState | null) => Promise<void>;
  enqueueOfflineReport: (item: OfflineQueuedReport) => Promise<void>;
  removeOfflineQueuedReport: (id: string) => Promise<void>;
  saveAIActionDraft: (draft: AIActionDraft) => Promise<void>;
  saveSimulationScenario: (scenario: NetworkScenario) => Promise<void>;
  saveTankerAllocation: (result: TankerAllocationResult) => Promise<void>;
  saveForecastRun: (run: ForecastModelRun) => Promise<void>;
  unreadNotifications: AppNotification[];
  assignedZoneIdsForUser: string[];
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const THEME_STORAGE_KEY = 'aquapulse_theme_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Profile | null>(null);
  const [snapshot, setSnapshot] = useState<AquaPulseSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [guestPromptDraft, setGuestPromptDraft] = useState<GuestPromptDraft | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [reducedMotion, setReducedMotion] = useState(false);

  const demoProfiles = useMemo(() => demoAuthAdapter.listDemoProfiles(), []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const refreshSnapshot = useCallback(async () => {
    try {
      const data = await appRepository.loadSnapshot();
      setSnapshot(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local demonstration data.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [session, data] = await Promise.all([
          demoAuthAdapter.getSession(),
          appRepository.loadSnapshot(),
        ]);
        if (!active) return;
        setUser((current) => current && !current.isDemoAccount ? current : session.user);
        setSnapshot(data);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to initialize AquaPulse.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hostedAuthConfigured) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void getSupabase().then((client) => {
      if (!active) return;
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (session?.user) {
          setUser(toCitizenProfile(session.user));
        } else if (event === 'SIGNED_OUT') {
          setUser((current) => current?.isDemoAccount ? current : null);
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();
    }).catch(() => undefined);
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    return localNotificationBus.subscribe(user.id, (incoming) => {
      if (incoming.length > 0) {
        pushToast({
          title: incoming[0].title,
          description: incoming[0].message,
          variant: 'default',
        });
      }
    });
  }, [user, pushToast]);

  const requireUser = useCallback((): Profile => {
    if (!user) {
      throw new Error('Please choose a demonstration account first.');
    }
    return user;
  }, [user]);

  const signInDemo = useCallback(
    async (profileId: string) => {
      if (user && !user.isDemoAccount) {
        const { error } = await (await getSupabase()).auth.signOut({ scope: 'local' });
        if (error) throw error;
      }
      const session = await demoAuthAdapter.signInAsDemoProfile(profileId);
      if (!session.user) throw new Error('Unable to sign into demo profile.');
      setUser(session.user);
      await refreshSnapshot();
      pushToast({
        title: `Signed in as ${session.user.accountLabel}`,
        description: 'Demonstration mode active (local IndexedDB persistence).',
        variant: 'success',
      });
      return session.user;
    },
    [refreshSnapshot, pushToast, user]
  );

  const updateProfile = useCallback(
    async (patch: Partial<Pick<Profile, 'alias' | 'localityId' | 'zoneId' | 'consentLocalityAttestation'>>) => {
      if (user && !user.isDemoAccount) {
        const { data, error } = await (await getSupabase()).auth.updateUser({
          data: {
            display_name: patch.alias ?? user.alias,
            locality_id: patch.localityId ?? user.localityId,
            zone_id: patch.zoneId ?? user.zoneId,
            consent_locality: patch.consentLocalityAttestation ?? user.consentLocalityAttestation,
          },
        });
        if (error) throw error;
        if (data.user) setUser(toCitizenProfile(data.user));
        pushToast({ title: 'Profile updated', variant: 'success' });
        return;
      }
      const updated = await demoAuthAdapter.updateCurrentProfile(patch);
      if (updated) {
        setUser(updated);
        pushToast({ title: 'Profile updated', variant: 'success' });
      }
    },
    [pushToast, user]
  );

  const signOut = useCallback(async () => {
    if (user && !user.isDemoAccount) {
      const { error } = await (await getSupabase()).auth.signOut({ scope: 'local' });
      if (error) throw error;
    }
    await demoAuthAdapter.signOut();
    setUser(null);
    pushToast({ title: 'Signed out', variant: 'default' });
  }, [pushToast, user]);

  const resetDemo = useCallback(async () => {
    const fresh = await appRepository.resetDemoData(user ?? undefined);
    setSnapshot(fresh);
    pushToast({
      title: 'Demo dataset restored',
      description: 'Isolated seed data restored without stale user records.',
      variant: 'success',
    });
  }, [user, pushToast]);

  const submitReport = useCallback(
    async (input: Omit<SubmitReportInput, 'actor'>) => {
      const actor = requireUser();
      const result = await appRepository.submitReport({ ...input, actor });
      await refreshSnapshot();
      return result;
    },
    [requireUser, refreshSnapshot]
  );

  const updateReport = useCallback(
    async (
      reportId: string,
      patch: { description?: string; correctionNote?: string; resolutionFeedback?: string }
    ) => {
      const actor = requireUser();
      const updated = await appRepository.updateReport(actor, reportId, patch);
      await refreshSnapshot();
      return updated;
    },
    [requireUser, refreshSnapshot]
  );

  const confirmIncident = useCallback(
    async (incidentId: string) => {
      const actor = requireUser();
      const res = await appRepository.confirmIncident(actor, incidentId);
      await refreshSnapshot();
      return { alreadyConfirmed: res.alreadyConfirmed };
    },
    [requireUser, refreshSnapshot]
  );

  const reviewTarget = useCallback(
    async (input: {
      targetType: ReviewRecord['targetType'];
      targetId: string;
      decision: ReviewRecord['decision'];
      reason: string;
    }) => {
      const actor = requireUser();
      const updated = await appRepository.reviewTarget(actor, input);
      setSnapshot(updated);
    },
    [requireUser]
  );

  const createCommunityPost = useCallback(
    async (input: {
      localityId: string;
      zoneId: string;
      category: WaterReport['category'];
      observedAt: string;
      title: string;
      body: string;
      linkedIncidentId?: string;
      postType?: 'observation' | 'restoration_update' | 'official_notice';
    }) => {
      const actor = requireUser();
      await appRepository.createCommunityPost(actor, input);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const addComment = useCallback(
    async (postId: string, body: string) => {
      const actor = requireUser();
      await appRepository.addComment(actor, postId, body);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const togglePostHelpful = useCallback(
    async (postId: string) => {
      const actor = requireUser();
      await appRepository.togglePostHelpful(actor, postId);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const togglePostFollow = useCallback(
    async (postId: string) => {
      const actor = requireUser();
      await appRepository.togglePostFollow(actor, postId);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const flagCommunityPost = useCallback(
    async (postId: string, reason: string) => {
      const actor = requireUser();
      await appRepository.flagCommunityPost(actor, postId, reason);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const moderateCommunityPost = useCallback(
    async (
      postId: string,
      status: 'visible' | 'flagged' | 'redacted' | 'removed',
      reason: string
    ) => {
      const actor = requireUser();
      await appRepository.moderateCommunityPost(actor, postId, status, reason);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const markPostConverted = useCallback(
    async (postId: string, reportId: string) => {
      const actor = requireUser();
      await appRepository.markPostConverted(actor, postId, reportId);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!user) return;
      await appRepository.markNotificationRead(user, notificationId);
      await refreshSnapshot();
    },
    [user, refreshSnapshot]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    await appRepository.markAllNotificationsRead(user);
    await refreshSnapshot();
  }, [user, refreshSnapshot]);

  const addMicroZone = useCallback(
    async (input: { localityId: string; name: string; label: string }) => {
      const actor = requireUser();
      const zone = await appRepository.addMicroZone(actor, input);
      await refreshSnapshot();
      return zone;
    },
    [requireUser, refreshSnapshot]
  );

  const assignAdminZone = useCallback(
    async (input: { adminId: string; zoneId: string }) => {
      const actor = requireUser();
      await appRepository.assignAdminZone(actor, input);
      await refreshSnapshot();
    },
    [requireUser, refreshSnapshot]
  );

  const saveDraftRecovery = useCallback(
    async (draft: DraftRecoveryState | null) => {
      if (!user) return;
      await appRepository.saveDraftRecovery(user.id, draft);
      await refreshSnapshot();
    },
    [user, refreshSnapshot]
  );

  const enqueueOfflineReport = useCallback(
    async (item: OfflineQueuedReport) => {
      await appRepository.enqueueOfflineReport(item);
      await refreshSnapshot();
    },
    [refreshSnapshot]
  );

  const removeOfflineQueuedReport = useCallback(
    async (id: string) => {
      await appRepository.removeOfflineQueuedReport(id);
      await refreshSnapshot();
    },
    [refreshSnapshot]
  );

  const saveAIActionDraft = useCallback(
    async (draft: AIActionDraft) => {
      await appRepository.saveAIActionDraft(draft);
      await refreshSnapshot();
    },
    [refreshSnapshot]
  );

  const saveSimulationScenario = useCallback(
    async (scenario: NetworkScenario) => {
      await appRepository.saveSimulationScenario(scenario);
      await refreshSnapshot();
    },
    [refreshSnapshot]
  );

  const saveTankerAllocation = useCallback(
    async (result: TankerAllocationResult) => {
      await appRepository.saveTankerAllocation(result);
      await refreshSnapshot();
    },
    [refreshSnapshot]
  );

  const saveForecastRun = useCallback(
    async (run: ForecastModelRun) => {
      await appRepository.saveForecastRun(run);
      await refreshSnapshot();
    },
    [refreshSnapshot]
  );

  const unreadNotifications = useMemo(() => {
    if (!user || !snapshot) return [];
    return snapshot.notifications.filter((n) => n.recipientId === user.id && !n.read);
  }, [user, snapshot]);

  const assignedZoneIdsForUser = useMemo(() => {
    if (!user || !snapshot) return [];
    if (user.role === 'coordinator') {
      return snapshot.microZones.map((z) => z.id);
    }
    return snapshot.adminAssignments
      .filter((a) => a.adminId === user.id)
      .map((a) => a.zoneId);
  }, [user, snapshot]);

  const value: AppContextValue = {
    user,
    demoProfiles,
    snapshot,
    loading,
    error,
    theme,
    toggleTheme,
    reducedMotion,
    guestPromptDraft,
    setGuestPromptDraft,
    toasts,
    pushToast,
    dismissToast,
    signInDemo,
    updateProfile,
    signOut,
    refreshSnapshot,
    resetDemo,
    submitReport,
    updateReport,
    confirmIncident,
    reviewTarget,
    createCommunityPost,
    addComment,
    togglePostHelpful,
    togglePostFollow,
    flagCommunityPost,
    moderateCommunityPost,
    markPostConverted,
    markNotificationRead,
    markAllNotificationsRead,
    addMicroZone,
    assignAdminZone,
    saveDraftRecovery,
    enqueueOfflineReport,
    removeOfflineQueuedReport,
    saveAIActionDraft,
    saveSimulationScenario,
    saveTankerAllocation,
    saveForecastRun,
    unreadNotifications,
    assignedZoneIdsForUser,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
