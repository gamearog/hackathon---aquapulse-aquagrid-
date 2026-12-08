import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Info,
  Lock,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { findMatchingIncidents } from '@/domain/algorithms/incidentAggregation';
import type {
  AIActionDraft,
  Incident,
  IssueCategory,
  Profile,
} from '@/domain/entities';
import {
  containsSensitiveIdentityPattern,
  ISSUE_CATEGORIES,
  ISSUE_CATEGORY_LABELS,
  reportSubmissionSchema,
  sanitizePlainText,
} from '@/domain/schemas';
import {
  computeDraftHash,
  copilotEngine,
  type CopilotToolName,
} from '@/services/ai/copilotEngine';

import { streamHostedCopilot } from '@/services/ai/hostedCopilot';
import { PromptBox } from '@/components/ui/PromptBox';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolUsed?: CopilotToolName;
  matchingIncidents?: Incident[];
  suggestedQuestions?: string[];
  isError?: boolean;
  hostedFallbackPrompt?: string;
  createdAt: string;
}

interface SubmissionReceipt {
  trackingId: string;
  incidentId: string;
  distinctReporterCount: number;
  groupedWithExisting: boolean;
  deduplicated: boolean;
}

const GUEST_PREVIEW_PROFILE: Profile = {
  id: 'guest-preview',
  alias: 'Guest Preview',
  role: 'guest',
  accountLabel: 'Guest',
  localityId: 'loc-vijay-nagar',
  zoneId: 'zone-vijay-nagar-a',
  assignedZoneIds: [],
  emailVerified: false,
  consentLocalityAttestation: false,
  createdAt: '2026-12-08T00:00:00Z',
  isDemoAccount: true,
};

function toLocalDateTimeValue(iso: string): string {
  const ms = Date.parse(iso);
  const base = Number.isNaN(ms) ? new Date() : new Date(ms);
  const local = new Date(base.getTime() - base.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function fromLocalDateTimeValue(val: string): string {
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export const CopilotPage: React.FC = () => {
  const {
    user,
    snapshot,
    theme,
    reducedMotion,
    signInDemo,
    submitReport,
    saveAIActionDraft,
    guestPromptDraft,
    setGuestPromptDraft,
    pushToast,
  } = useApp();

  const isDark = theme === 'dark';
  const isCitizenSignedIn = Boolean(user && user.role !== 'guest');

  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome-turn',
      role: 'assistant',
      content:
        'Describe a water observation in Jabalpur (e.g., dry taps, low pressure, leakage, or cloudiness), ask about locality incidents, or calculate a household water budget. Any report draft stays unsubmitted until you explicitly review and approve it.',
      createdAt: new Date().toISOString(),
    },
  ]);

  const [inputText, setInputText] = useState('');
  const [hostedMode, setHostedMode] = useState(true);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  const [processing, setProcessing] = useState(false);
  const [activeDraft, setActiveDraft] = useState<AIActionDraft | null>(null);
  const [draftModifiedNotice, setDraftModifiedNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [mobileDraftOpen, setMobileDraftOpen] = useState(false);

  const hydratedDraftRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const effectiveProfile = user ?? GUEST_PREVIEW_PROFILE;

  const surfaceCard = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const subtleCard = isDark
    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#E9E8E4] text-[#17181B]';
  const inputClass = isDark
    ? 'border-[#34363C] bg-[#111214] text-[#F4F3EF] placeholder:text-[#AEAFB5]/60'
    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B] placeholder:text-[#62646C]/70';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const accentText = 'text-[var(--surface-accent)]';

  const processLocalPrompt = useCallback(
    async (trimmed: string, localityId: string) => {
      if (!snapshot) return;
      const result = await copilotEngine.processMessage({
        message: trimmed,
        user: effectiveProfile,
        snapshot,
        selectedLocalityId: localityId,
        selectedZoneId: effectiveProfile.zoneId,
      });

      const assistantTurn: ChatTurn = {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        role: 'assistant',
        content: result.assistantMessage,
        toolUsed: result.toolUsed,
        matchingIncidents: result.matchingIncidents,
        suggestedQuestions: result.suggestedQuestions,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantTurn]);

      if (result.draft) {
        const freshDraft: AIActionDraft = {
          ...result.draft,
          approved: false,
        };
        setActiveDraft(freshDraft);
        setDraftModifiedNotice(false);
        setReceipt(null);
        setMobileDraftOpen(true);
        if (isCitizenSignedIn) {
          await saveAIActionDraft(freshDraft);
        }
      }
    },
    [snapshot, effectiveProfile, isCitizenSignedIn, saveAIActionDraft]
  );

  const sendPrompt = useCallback(
    async (rawText: string, overrideLocalityId?: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || !snapshot || processing || requestRef.current) return;
      const request = new AbortController();
      requestRef.current = request;
      const hostedTurnId = 'hosted-' + crypto.randomUUID();

      const userTurn: ChatTurn = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userTurn]);
      setInputText('');
      setProcessing(true);
      setSubmitError(null);

      try {
        if (!overrideLocalityId) {
          if (containsSensitiveIdentityPattern(trimmed)) {
            throw new Error('Remove personal ID numbers before using NVIDIA chat.');
          }
          setMessages((prev) => [...prev, {
            id: hostedTurnId,
            role: 'assistant',
            content: 'Connecting to NVIDIA…',
            createdAt: new Date().toISOString(),
          }]);
          await streamHostedCopilot(trimmed, (content) => {
            setMessages((prev) => prev.map((turn) => turn.id === hostedTurnId ? { ...turn, content } : turn));
          }, request.signal);
          return;
        }
        await processLocalPrompt(trimmed, overrideLocalityId);
      } catch (err) {
        if (request.signal.aborted) return;
        const msg = err instanceof Error ? err.message : 'Unable to process message.';
        const isIdentityError = !overrideLocalityId && containsSensitiveIdentityPattern(trimmed);
        const canOfferLocalFallback = !overrideLocalityId && !isIdentityError;
        setMessages((prev) => [
          ...prev.filter((turn) => turn.id !== hostedTurnId),
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: `Error: ${msg}`,
            isError: true,
            hostedFallbackPrompt: canOfferLocalFallback ? trimmed : undefined,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        requestRef.current = null;
        if (!request.signal.aborted) setProcessing(false);
      }
    },
    [snapshot, processing, processLocalPrompt]
  );

  const fallbackToLocalAssistant = useCallback(
    async (errorTurnId: string, promptText: string) => {
      const trimmed = promptText.trim();
      if (!trimmed || !snapshot || processing || requestRef.current) return;
      setHostedMode(false);
      setProcessing(true);
      setSubmitError(null);
      setMessages((prev) => prev.filter((turn) => turn.id !== errorTurnId));
      try {
        await processLocalPrompt(trimmed, effectiveProfile.localityId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to process message.';
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: `Error: ${msg}`,
            isError: true,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setProcessing(false);
      }
    },
    [snapshot, processing, effectiveProfile.localityId, processLocalPrompt]
  );

  // Hydrate prompt entered on the landing page if present
  useEffect(() => {
    if (hydratedDraftRef.current || !snapshot || !guestPromptDraft?.text.trim()) return;
    hydratedDraftRef.current = true;
    const text = guestPromptDraft.text;
    const locId = guestPromptDraft.localityId;
    setGuestPromptDraft(null);
    const reporting = guestPromptDraft.kind !== 'chat';
    setHostedMode(!reporting);
    void sendPrompt(text, reporting ? locId ?? effectiveProfile.localityId : undefined);
  }, [snapshot, guestPromptDraft, setGuestPromptDraft, sendPrompt, effectiveProfile.localityId]);

  useEffect(() => {
    if (!processing && typeof chatEndRef.current?.scrollIntoView === 'function') {
      chatEndRef.current.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  }, [messages.length, processing, reducedMotion]);

  const draftZones = useMemo(() => {
    if (!snapshot || !activeDraft) return [];
    return snapshot.microZones.filter((z) => z.localityId === activeDraft.localityId);
  }, [snapshot, activeDraft]);

  const draftLocality = useMemo(() => {
    if (!snapshot || !activeDraft) return undefined;
    return snapshot.localities.find((l) => l.id === activeDraft.localityId);
  }, [snapshot, activeDraft]);

  const liveMatches = useMemo(() => {
    if (!snapshot || !activeDraft) return [];
    return findMatchingIncidents(
      {
        zoneId: activeDraft.zoneId,
        category: activeDraft.category,
        observedAt: activeDraft.observedAt,
        description: activeDraft.description,
        landmark: activeDraft.landmark,
      },
      snapshot.incidents
    );
  }, [snapshot, activeDraft]);

  const draftValidation = useMemo(() => {
    if (!activeDraft) return { success: false as const, errors: [] as string[] };
    const res = reportSubmissionSchema.safeParse({
      localityId: activeDraft.localityId,
      zoneId: activeDraft.zoneId,
      category: activeDraft.category,
      observedAt: activeDraft.observedAt,
      description: sanitizePlainText(activeDraft.description),
      landmark: activeDraft.landmark ? sanitizePlainText(activeDraft.landmark) : undefined,
      idempotencyKey: activeDraft.idempotencyKey,
    });
    if (res.success) return { success: true as const, errors: [] as string[] };
    return {
      success: false as const,
      errors: res.error.issues.map((i) => i.message),
    };
  }, [activeDraft]);

  /**
   * CRITICAL INVARIANT: Editing ANY field in the draft immediately invalidates
   * prior approval (`approved = false`) and recomputes `computeDraftHash`.
   */
  const updateDraftField = (
    patch: Partial<
      Pick<
        AIActionDraft,
        'localityId' | 'zoneId' | 'category' | 'observedAt' | 'description' | 'landmark'
      >
    >
  ) => {
    if (!activeDraft) return;
    const wasApproved = activeDraft.approved;

    let nextZoneId = patch.zoneId ?? activeDraft.zoneId;
    const nextLocalityId = patch.localityId ?? activeDraft.localityId;
    if (patch.localityId && patch.localityId !== activeDraft.localityId && snapshot) {
      const zonesForNext = snapshot.microZones.filter((z) => z.localityId === nextLocalityId);
      nextZoneId = zonesForNext[0]?.id ?? '';
    }

    const nextPayload = {
      localityId: nextLocalityId,
      zoneId: nextZoneId,
      category: patch.category ?? activeDraft.category,
      observedAt: patch.observedAt ?? activeDraft.observedAt,
      description: patch.description ?? activeDraft.description,
      landmark: patch.landmark ?? activeDraft.landmark ?? '',
    };

    const nextMatches = snapshot
      ? findMatchingIncidents(
          {
            zoneId: nextPayload.zoneId,
            category: nextPayload.category,
            observedAt: nextPayload.observedAt,
            description: nextPayload.description,
            landmark: nextPayload.landmark,
          },
          snapshot.incidents
        )
      : [];

    const nextDraft: AIActionDraft = {
      ...activeDraft,
      ...nextPayload,
      candidateIncidentId: nextMatches[0]?.incident.id,
      draftHash: computeDraftHash(nextPayload),
      approved: false,
      outcome: 'pending',
    };

    setActiveDraft(nextDraft);
    setSubmitError(null);
    if (wasApproved) {
      setDraftModifiedNotice(true);
    }
  };

  const handleToggleExplicitApproval = async (checked: boolean) => {
    if (!activeDraft) return;
    if (checked && !draftValidation.success) {
      setSubmitError(draftValidation.errors[0] ?? 'Fix validation errors before approving.');
      return;
    }
    const currentHash = computeDraftHash({
      localityId: activeDraft.localityId,
      zoneId: activeDraft.zoneId,
      category: activeDraft.category,
      observedAt: activeDraft.observedAt,
      description: activeDraft.description,
      landmark: activeDraft.landmark ?? '',
    });
    const updated: AIActionDraft = {
      ...activeDraft,
      draftHash: currentHash,
      approved: checked,
    };
    setActiveDraft(updated);
    setDraftModifiedNotice(false);
    setSubmitError(null);
    if (isCitizenSignedIn) {
      await saveAIActionDraft(updated);
    }
  };

  const handleApproveAndSubmit = async () => {
    if (!activeDraft || !isCitizenSignedIn) return;
    if (!activeDraft.approved) {
      setSubmitError('Explicit approval is required before submitting this draft.');
      return;
    }
    const expectedHash = computeDraftHash({
      localityId: activeDraft.localityId,
      zoneId: activeDraft.zoneId,
      category: activeDraft.category,
      observedAt: activeDraft.observedAt,
      description: activeDraft.description,
      landmark: activeDraft.landmark ?? '',
    });
    if (expectedHash !== activeDraft.draftHash) {
      setActiveDraft({ ...activeDraft, approved: false, draftHash: expectedHash });
      setSubmitError('Draft changed since approval. Please re-approve before submitting.');
      return;
    }
    if (!draftValidation.success) {
      setSubmitError(draftValidation.errors[0] ?? 'Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const result = await submitReport({
        localityId: activeDraft.localityId,
        zoneId: activeDraft.zoneId,
        category: activeDraft.category,
        observedAt: activeDraft.observedAt,
        description: activeDraft.description,
        landmark: activeDraft.landmark || undefined,
        idempotencyKey: activeDraft.idempotencyKey,
        source: 'copilot',
        targetIncidentId: activeDraft.candidateIncidentId,
      });

      const submittedDraft: AIActionDraft = {
        ...activeDraft,
        approved: true,
        outcome: 'submitted',
        submittedReportId: result.report.id,
      };
      setActiveDraft(submittedDraft);
      await saveAIActionDraft(submittedDraft);

      setReceipt({
        trackingId: result.report.trackingId,
        incidentId: result.incident.id,
        distinctReporterCount: result.incident.distinctReporterIds.length,
        groupedWithExisting: result.groupedWithExisting,
        deduplicated: result.deduplicated,
      });

      pushToast({
        title: `Report ${result.report.trackingId} saved`,
        description: `Linked to ${result.incident.id} (${result.incident.distinctReporterIds.length} distinct reporter(s)).`,
        variant: 'success',
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderDraftPanel = () => (
    <section
      aria-label="Structured Report Preview"
      className={`rounded-2xl border p-5 space-y-4 ${surfaceCard}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`font-tech text-[11px] uppercase tracking-wider ${accentText}`}>
            Human-in-the-Loop Gate
          </p>
          <h2 className="font-editorial text-lg font-medium mt-0.5">
            Structured Report Preview
          </h2>
        </div>
        {activeDraft && (
          <span
            className={`rounded-full border px-2.5 py-0.5 font-tech text-[11px] ${
              activeDraft.outcome === 'submitted'
                ? 'border-[#2F7A5B]/50 text-[var(--status-success-text)] dark:text-[#55B68D]'
                : activeDraft.approved
                  ? 'border-[#514AA6]/50 text-[#514AA6] dark:text-[#8984D8]'
                  : 'border-[#B7791F]/50 text-[var(--status-warning-text)]'
            }`}
          >
            {activeDraft.outcome === 'submitted'
              ? 'Submitted'
              : activeDraft.approved
                ? 'Approved'
                : 'Needs Approval'}
          </span>
        )}
      </div>

      {!activeDraft && !receipt && (
        <div className={`rounded-xl border p-4 text-sm space-y-2 ${subtleCard}`}>
          <p className="font-medium">No active report draft yet</p>
          <p className={`text-xs leading-relaxed ${mutedText}`}>
            Describe a water shortage, pressure drop, leak, or contamination observation in the
            chat. Pulse Copilot will prepare an editable draft here without saving anything
            until you approve it.
          </p>
          <Link
            to="/citizen/report"
            className={`inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 ${accentText}`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Switch to Manual Form
          </Link>
        </div>
      )}

      {receipt && (
        <div
          role="status"
          className="rounded-xl border border-[#2F7A5B]/60 bg-[#2F7A5B]/10 p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-[var(--status-success-text)] dark:text-[#55B68D]">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h3 className="font-medium text-sm">
              {receipt.deduplicated
                ? 'Report already persisted (idempotency matched)'
                : 'Report persisted to local registry'}
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className={`rounded-lg border p-2.5 ${surfaceCard}`}>
              <p className={mutedText}>Tracking ID</p>
              <p className="font-tech font-semibold text-sm mt-0.5">{receipt.trackingId}</p>
            </div>
            <div className={`rounded-lg border p-2.5 ${surfaceCard}`}>
              <p className={mutedText}>Linked Incident</p>
              <p className="font-tech font-semibold text-sm mt-0.5">{receipt.incidentId}</p>
            </div>
          </div>
          <p className={`text-xs ${mutedText}`}>
            {receipt.groupedWithExisting
              ? 'Grouped with an existing compatible micro-zone incident.'
              : 'Opened a new unverified micro-zone incident for review.'}{' '}
            Distinct reporting accounts on incident:{' '}
            <span className="font-tech font-semibold">{receipt.distinctReporterCount}</span>.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              to="/citizen/reports"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#514AA6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#433C91] ap-press"
            >
              View My Reports
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to={`/citizen/incidents/${receipt.incidentId}`}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                isDark
                  ? 'border-[#34363C] hover:bg-[#28292E]'
                  : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
              }`}
            >
              View Incident {receipt.incidentId}
            </Link>
          </div>
        </div>
      )}

      {activeDraft && activeDraft.outcome !== 'submitted' && (
        <div className="space-y-3">
          {draftModifiedNotice && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#B7791F]/60 bg-[#B7791F]/10 p-2.5 text-xs"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[var(--status-warning-text)] mt-0.5" aria-hidden="true" />
              <span>
                Draft edited — prior approval has been cleared and hash updated to{' '}
                <code className="font-tech">{activeDraft.draftHash}</code>. Please re-approve
                before submitting.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="copilot-locality"
                className={`block text-xs font-medium mb-1 ${mutedText}`}
              >
                Locality
              </label>
              <select
                id="copilot-locality"
                value={activeDraft.localityId}
                onChange={(e) => updateDraftField({ localityId: e.target.value })}
                className={`w-full rounded-lg border px-3 py-2 text-xs ${inputClass}`}
              >
                {(snapshot?.localities ?? []).map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.postalCode})
                    {loc.coordinates === null ? ' — coords pending' : ''}
                  </option>
                ))}
              </select>
              {draftLocality?.coordinates === null && (
                <p className={`mt-1 text-[11px] ${mutedText}`}>
                  Coordinates pending review — locality remains fully reportable.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="copilot-zone"
                className={`block text-xs font-medium mb-1 ${mutedText}`}
              >
                Micro-Zone (Synthetic Grid)
              </label>
              <select
                id="copilot-zone"
                value={activeDraft.zoneId}
                onChange={(e) => updateDraftField({ zoneId: e.target.value })}
                className={`w-full rounded-lg border px-3 py-2 text-xs ${inputClass}`}
              >
                {draftZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="copilot-category"
                className={`block text-xs font-medium mb-1 ${mutedText}`}
              >
                Category
              </label>
              <select
                id="copilot-category"
                value={activeDraft.category}
                onChange={(e) =>
                  updateDraftField({ category: e.target.value as IssueCategory })
                }
                className={`w-full rounded-lg border px-3 py-2 text-xs ${inputClass}`}
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ISSUE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="copilot-observed"
                className={`block text-xs font-medium mb-1 ${mutedText}`}
              >
                Observed Time
              </label>
              <input
                id="copilot-observed"
                type="datetime-local"
                value={toLocalDateTimeValue(activeDraft.observedAt)}
                onChange={(e) =>
                  updateDraftField({
                    observedAt: fromLocalDateTimeValue(e.target.value),
                  })
                }
                className={`w-full rounded-lg border px-3 py-2 text-xs font-tech ${inputClass}`}
              />
            </div>
          </div>

          {activeDraft.category === 'suspected_contamination' && (
            <div className="flex items-start gap-2 rounded-lg border border-[#B7791F]/50 bg-[#B7791F]/10 p-2.5 text-xs">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--status-warning-text)] mt-0.5" aria-hidden="true" />
              <span>
                Recorded strictly as a citizen observation — not a lab-verified water-quality
                diagnosis.
              </span>
            </div>
          )}

          <div>
            <label
              htmlFor="copilot-landmark"
              className={`block text-xs font-medium mb-1 ${mutedText}`}
            >
              Coarse Landmark (Optional — avoid house numbers)
            </label>
            <input
              id="copilot-landmark"
              type="text"
              maxLength={120}
              placeholder="e.g., Near community overhead tank or main road valve"
              value={activeDraft.landmark ?? ''}
              onChange={(e) => updateDraftField({ landmark: e.target.value })}
              className={`w-full rounded-lg border px-3 py-2 text-xs ${inputClass}`}
            />
          </div>

          <div>
            <label
              htmlFor="copilot-description"
              className={`block text-xs font-medium mb-1 ${mutedText}`}
            >
              Observation Description
            </label>
            <textarea
              id="copilot-description"
              rows={3}
              maxLength={1200}
              value={activeDraft.description}
              onChange={(e) => updateDraftField({ description: e.target.value })}
              className={`w-full rounded-lg border px-3 py-2 text-xs leading-relaxed ${inputClass}`}
            />
          </div>

          {liveMatches.length > 0 && (
            <div className={`rounded-xl border p-3 text-xs space-y-1 ${subtleCard}`}>
              <p className="font-medium">
                Matching active incident in zone: {liveMatches[0].incident.id}
              </p>
              <p className={mutedText}>
                {liveMatches[0].incident.title} · Status:{' '}
                {liveMatches[0].incident.status.replace(/_/g, ' ')} ·{' '}
                {liveMatches[0].incident.distinctReporterIds.length} distinct reporter(s)
              </p>
            </div>
          )}

          {!draftValidation.success && (
            <div className="rounded-lg border border-[#B83B3B]/60 bg-[#B83B3B]/10 p-2.5 text-xs text-[var(--status-danger-text)]">
              {draftValidation.errors[0]}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-[#B83B3B]/60 bg-[#B83B3B]/10 p-2.5 text-xs text-[var(--status-danger-text)] dark:text-[#E06D6D]"
            >
              {submitError}
            </div>
          )}

          <div className={`rounded-xl border p-3 space-y-2.5 ${subtleCard}`}>
            <div className="flex items-center justify-between text-[11px] font-tech">
              <span className={mutedText}>Draft Hash: {activeDraft.draftHash}</span>
              <span className={mutedText}>Key: {activeDraft.idempotencyKey.slice(0, 16)}…</span>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={activeDraft.approved}
                onChange={(e) => void handleToggleExplicitApproval(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#514AA6]"
              />
              <span>
                I have reviewed every field above and explicitly approve submitting this report
                under my demonstration account.
              </span>
            </label>

            {!isCitizenSignedIn ? (
              <div className="rounded-lg border border-[#B7791F]/50 p-2.5 text-xs space-y-2">
                <p className="font-medium">Sign in to approve &amp; submit</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void signInDemo('demo-citizen-a')}
                    className="rounded-lg bg-[#514AA6] px-3 py-1.5 text-xs font-medium text-white ap-press"
                  >
                    Sign in as Citizen A
                  </button>
                  <button
                    type="button"
                    onClick={() => void signInDemo('demo-citizen-b')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                      isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                    }`}
                  >
                    Sign in as Citizen B
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={!activeDraft.approved || !draftValidation.success || submitting}
                onClick={() => void handleApproveAndSubmit()}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ap-press ${
                  activeDraft.approved && draftValidation.success && !submitting
                    ? 'bg-[#514AA6] text-white hover:bg-[#433C91]'
                    : 'bg-[#34363C]/40 text-[#AEAFB5] cursor-not-allowed'
                }`}
              >
                {activeDraft.approved ? (
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
                {submitting ? 'Submitting…' : 'Approve & Submit Report'}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );

  return (
    <WorkspaceShell
      mode="citizen"
      title="Pulse Copilot"
      subtitle="Structured water issue intake, locality lookup, and household guidance"
    >
      <div className="space-y-4">
        {/* Deterministic Provider Transparency Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${surfaceCard}`}
        >
          <div className="flex items-center gap-2">
            <Sparkles className={`h-4 w-4 shrink-0 ${accentText}`} aria-hidden="true" />
            <span className="font-medium">
              {hostedMode ? 'NVIDIA chat · General water questions' : 'Guided reporting · Local demo'}
            </span>
          </div>
          <Link
            to="/citizen/report"
            className={`inline-flex items-center gap-1.5 font-medium underline underline-offset-4 ${accentText}`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Switch to Manual Form
          </Link>
        </div>

        {/* Guest / Sign-In Banner */}
        {!hostedMode && !isCitizenSignedIn && (
          <div
            role="region"
            aria-label="Demonstration account sign-in prompt"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
              isDark
                ? 'border-[#8984D8]/40 bg-[#1B1C20]'
                : 'border-[#514AA6]/30 bg-[#FFFFFF]'
            }`}
          >
            <div className="flex items-start gap-3">
              <UserCheck className={`h-5 w-5 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
              <div>
                <p className="text-sm font-medium">
                  Previewing as Guest — sign in to persist reports and track submissions
                </p>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  You can test sample prompts below right away. Choose Citizen A or Citizen B
                  to approve and submit reports to your local IndexedDB registry.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-a')}
                className="rounded-lg bg-[#514AA6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#433C91] ap-press"
              >
                Use Citizen A
              </button>
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-b')}
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium ap-press ${
                  isDark
                    ? 'border-[#34363C] hover:bg-[#28292E]'
                    : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                }`}
              >
                Use Citizen B
              </button>
            </div>
          </div>
        )}

        {/* Mobile Drawer Toggle when draft exists */}
        {activeDraft && (
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileDraftOpen((o) => !o)}
              className="w-full flex items-center justify-between rounded-xl border border-[#514AA6]/50 bg-[#514AA6]/10 px-4 py-2.5 text-xs font-medium"
            >
              <span>
                {mobileDraftOpen ? 'Hide Report Preview Panel' : 'Open Report Preview & Approval Panel'}
              </span>
              <span className="font-tech">
                {activeDraft.approved ? 'Approved' : 'Review Required'}
              </span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Conversational Pane */}
          <section
            aria-label="Copilot Conversation"
            className={`${hostedMode && !activeDraft ? 'lg:col-span-12' : 'lg:col-span-7'} min-w-0 flex flex-col rounded-2xl border overflow-hidden ${surfaceCard}`}
          >
            {/* Messages Thread */}
            <div
              className="flex-1 space-y-4 overflow-y-auto p-4 max-h-[520px] min-h-[180px]"
              aria-live="polite"
            >
              {messages.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    role={turn.isError ? 'alert' : undefined}
                    className={`max-w-[90%] rounded-2xl border px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      turn.role === 'user'
                        ? isDark
                          ? 'border-[#8984D8]/40 bg-[#28292E] text-[#F4F3EF]'
                          : 'border-[#514AA6]/30 bg-[#514AA6] text-white'
                        : turn.isError
                          ? isDark
                            ? 'border-[#B83B3B]/60 bg-[#B83B3B]/15 text-[#F4F3EF]'
                            : 'border-[#B83B3B]/50 bg-[#B83B3B]/10 text-[#17181B]'
                          : subtleCard
                    }`}
                  >
                    {turn.toolUsed && (
                      <p className={`mb-1.5 font-tech text-[10px] uppercase tracking-wider ${accentText}`}>
                        Tool: {turn.toolUsed}
                      </p>
                    )}
                    <p>{turn.id === 'welcome-turn' && hostedMode
                      ? 'Ask NVIDIA Nemotron a question. Thinking is enabled, and the answer streams here as it is generated.'
                      : turn.content}</p>

                    {turn.hostedFallbackPrompt && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-current/15 pt-2.5">
                        <button
                          type="button"
                          disabled={processing}
                          onClick={() => {
                            if (turn.hostedFallbackPrompt) {
                              void fallbackToLocalAssistant(turn.id, turn.hostedFallbackPrompt);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#514AA6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#433C91] disabled:cursor-not-allowed disabled:opacity-50 ap-press"
                        >
                          Use Guided Local Assistant instead
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {turn.matchingIncidents && turn.matchingIncidents.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-current/15 pt-2.5">
                        {turn.matchingIncidents.slice(0, 3).map((inc) => (
                          <Link
                            key={inc.id}
                            to={`/citizen/incidents/${inc.id}`}
                            className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs hover:underline ${surfaceCard}`}
                          >
                            <span className="truncate font-medium">
                              {inc.id}: {inc.title}
                            </span>
                            <span className="font-tech ml-2 shrink-0">
                              {inc.distinctReporterIds.length} rep.
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {turn.suggestedQuestions && turn.suggestedQuestions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {turn.suggestedQuestions.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => { setHostedMode(false); void sendPrompt(q, effectiveProfile.localityId); }}
                            className={`rounded-lg border px-2.5 py-1 text-xs text-left ap-press ${
                              isDark
                                ? 'border-[#34363C] bg-[#1B1C20] hover:border-[#8984D8]'
                                : 'border-[#D9D9D5] bg-[#FFFFFF] hover:border-[#514AA6]'
                            }`}
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <div className="px-3 pb-3 sm:px-4 sm:pb-4">
              <PromptBox
                inputId="copilot-input"
                label="Message Pulse Copilot"
                submitLabel="Send message to Pulse Copilot"
                placeholder={hostedMode ? 'Ask about water, pressure or supply…' : 'Add to your water observation…'}
                value={inputText}
                onChange={setInputText}
                onSubmit={() => void sendPrompt(inputText, hostedMode ? undefined : effectiveProfile.localityId)}
                busy={processing}
                disabled={!snapshot}
                footer={!hostedMode ? 'Your observation stays in this browser.' : undefined}
                className={`rounded-xl! bg-none! backdrop-blur-none! shadow-none! ${
                  isDark
                    ? 'bg-[#111214]! border-[#34363C]! focus-within:border-[#8984D8]! text-[#F4F3EF]'
                    : 'bg-[#F4F3EF]! border-[#D9D9D5]! focus-within:border-[#514AA6]! text-[#17181B]'
                }`}
              />
            </div>
          </section>

          {/* Right Column: Structured Report Preview */}
          <div className={`lg:col-span-5 ${hostedMode && !activeDraft ? 'hidden' : mobileDraftOpen ? 'block' : 'hidden lg:block'}`}>
            {renderDraftPanel()}

            <div className={`mt-4 rounded-2xl border p-4 text-xs flex items-start gap-2.5 ${surfaceCard}`}>
              <Info className={`h-4 w-4 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
              <p className={`leading-relaxed ${mutedText}`}>
                Privacy &amp; Safety: Do not enter 12-digit Aadhaar numbers or exact residential
                door coordinates. Guided reporting stays in this browser. NVIDIA chat is optional and answers general water questions.
              </p>
            </div>
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
};
