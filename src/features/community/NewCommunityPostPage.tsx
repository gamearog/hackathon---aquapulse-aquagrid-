import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import type { CommunityPost, IssueCategory } from '@/domain/entities';
import {
  ISSUE_CATEGORIES,
  ISSUE_CATEGORY_LABELS,
  communityPostSchema,
  containsSensitiveIdentityPattern,
  sanitizePlainText,
} from '@/domain/schemas';

const PHONE_NUMBER_WARNING_PATTERN = /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/;
const ADDRESS_HINT_PATTERN = /\b(?:house\s*no\.?|h\.?\s*no\.?|flat\s*no\.?|plot\s*no\.?)\s*\d+/i;

function getDefaultLocalDateTime(): string {
  const now = new Date();
  const tzOffsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

export const NewCommunityPostPage: React.FC = () => {
  const { user, snapshot, createCommunityPost, pushToast } = useApp();
  const navigate = useNavigate();

  const localities = snapshot?.localities ?? [];
  const microZones = snapshot?.microZones ?? [];
  const incidents = snapshot?.incidents ?? [];

  const isPrivileged = user?.role === 'admin' || user?.role === 'coordinator';
  const canPost = Boolean(user && user.role !== 'guest');

  const [localityId, setLocalityId] = useState<string>(
    user?.localityId || localities[0]?.id || 'loc-vijay-nagar'
  );
  const [zoneId, setZoneId] = useState<string>(user?.zoneId || '');
  const [category, setCategory] = useState<IssueCategory>('low_pressure');
  const [observedAt, setObservedAt] = useState<string>(getDefaultLocalDateTime);
  const [postType, setPostType] = useState<CommunityPost['postType']>('observation');
  const [linkedIncidentId, setLinkedIncidentId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const localityZones = useMemo(
    () => microZones.filter((z) => z.localityId === localityId),
    [microZones, localityId]
  );

  // Sync zoneId whenever locality changes
  useEffect(() => {
    if (localityZones.length > 0) {
      if (!localityZones.some((z) => z.id === zoneId)) {
        setZoneId(localityZones[0].id);
      }
    } else if (localityId) {
      setZoneId(`zone-${localityId}-general`);
    }
  }, [localityId, localityZones, zoneId]);

  // Prevent non-admin from keeping official_notice selected after role switch
  useEffect(() => {
    if (!isPrivileged && postType === 'official_notice') {
      setPostType('observation');
    }
  }, [isPrivileged, postType]);

  const localityIncidents = useMemo(
    () => incidents.filter((inc) => inc.localityId === localityId),
    [incidents, localityId]
  );

  const selectedLocality = useMemo(
    () => localities.find((l) => l.id === localityId) ?? null,
    [localities, localityId]
  );

  const hasAadhaarPattern =
    containsSensitiveIdentityPattern(title) || containsSensitiveIdentityPattern(body);
  const hasPhoneWarning =
    PHONE_NUMBER_WARNING_PATTERN.test(title) || PHONE_NUMBER_WARNING_PATTERN.test(body);
  const hasAddressHint =
    ADDRESS_HINT_PATTERN.test(title) || ADDRESS_HINT_PATTERN.test(body);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (!canPost) {
      setFormError('Please select a Citizen or Admin demo account before publishing.');
      return;
    }

    if (hasAadhaarPattern) {
      setFormError(
        'Submission blocked: 12-digit Aadhaar-like numbers or personal ID strings are strictly prohibited.'
      );
      return;
    }

    const parsedObservedIso = observedAt ? new Date(observedAt).toISOString() : '';
    const candidate = {
      localityId,
      zoneId,
      category,
      observedAt: parsedObservedIso,
      title: sanitizePlainText(title),
      body: sanitizePlainText(body),
    };

    const result = communityPostSchema.safeParse(candidate);
    if (!result.success) {
      const errors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errors[key]) {
          errors[key] = issue.message;
        }
      }
      setFieldErrors(errors);
      setFormError('Please correct the highlighted fields below.');
      return;
    }

    setSubmitting(true);
    try {
      await createCommunityPost({
        ...result.data,
        linkedIncidentId: linkedIncidentId || undefined,
        postType:
          postType === 'official_notice' && !isPrivileged ? 'observation' : postType,
      });
      pushToast({
        title: 'Observation published',
        description: 'Your community note is now visible in the Jabalpur discussion feed.',
        variant: 'success',
      });
      navigate('/community');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to publish community post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell
      mode="community"
      title="New Community Observation"
      subtitle="Share locality-level supply observations, restoration updates, or verified demo notices."
    >
      <div className="max-w-3xl space-y-6">
        <Link
          to="/community"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Community Observations</span>
        </Link>

        {/* Privacy Safeguard Callout */}
        <section
          aria-label="Privacy and identity safeguards"
          className="rounded-2xl border border-[#A13A0D]/30 bg-[#A13A0D]/5 p-4 space-y-1.5"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#A13A0D] dark:text-[#FF9960]" aria-hidden="true" />
            <h2 className="text-sm font-medium">Privacy &amp; Safety Guardrails</h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--surface-ink-muted)]">
            Do not share personal phone numbers, exact house or flat numbers, or Aadhaar / 12-digit government ID numbers. Keep observations anchored to public landmarks and synthetic micro-zones.
          </p>
        </section>

        {!canPost ? (
          <div className="rounded-2xl border border-[#B7791F]/40 bg-[#B7791F]/10 p-5 space-y-3">
            <p className="font-editorial text-base font-medium">
              Sign in to post
            </p>
            <p className="text-xs text-[var(--surface-ink-muted)]">
              Use your AquaPulse account to publish an observation.
            </p>
            <Link
              to="/sign-in?return=community"
              className="inline-flex items-center rounded-lg bg-[#A13A0D] px-4 py-2 text-xs font-medium text-white ap-press"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 sm:p-6 space-y-5"
          >
            {/* Post Type */}
            <div>
              <label className="block text-xs font-medium mb-2">Post Classification</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPostType('observation')}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                    postType === 'observation'
                      ? 'border-[#A13A0D] bg-[#A13A0D]/10 font-medium'
                      : 'border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--surface-ink-muted)]'
                  }`}
                >
                  <p className="text-[var(--surface-ink)] font-medium">Citizen Observation</p>
                  <p className="text-[11px] text-[var(--surface-ink-muted)] mt-0.5">
                    Supply timing, pressure, or local notes
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPostType('restoration_update')}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                    postType === 'restoration_update'
                      ? 'border-[#2F7A5B] bg-[#2F7A5B]/10 font-medium'
                      : 'border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--surface-ink-muted)]'
                  }`}
                >
                  <p className="text-[var(--surface-ink)] font-medium">Restoration Update</p>
                  <p className="text-[11px] text-[var(--surface-ink-muted)] mt-0.5">
                    Report flow or pressure returning
                  </p>
                </button>

                {isPrivileged && (
                  <button
                    type="button"
                    onClick={() => setPostType('official_notice')}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                      postType === 'official_notice'
                        ? 'border-[#A13A0D] bg-[#A13A0D]/15 font-medium'
                        : 'border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--surface-ink-muted)]'
                    }`}
                  >
                    <p className="text-[var(--surface-ink)] font-medium">Official Demo Notice</p>
                    <p className="text-[11px] text-[var(--surface-ink-muted)] mt-0.5">
                      Admin / coordinator advisory
                    </p>
                  </button>
                )}
              </div>
            </div>

            {/* Locality & Micro-Zone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="post-locality" className="block text-xs font-medium mb-1">
                  Jabalpur Locality
                </label>
                <select
                  id="post-locality"
                  value={localityId}
                  onChange={(e) => setLocalityId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
                >
                  {localities.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} — PIN {loc.postalCode}
                      {loc.validationStatus !== 'reviewed' ? ' (Pending Pin)' : ''}
                    </option>
                  ))}
                </select>
                {selectedLocality?.validationStatus !== 'reviewed' && (
                  <p className="mt-1 text-[11px] text-[var(--status-warning-text)]">
                    Locality coordinates are pending validation; selectable without fabricated map placement.
                  </p>
                )}
                {fieldErrors.localityId && (
                  <p className="mt-1 text-[11px] text-[var(--status-danger-text)]">{fieldErrors.localityId}</p>
                )}
              </div>

              <div>
                <label htmlFor="post-zone" className="block text-xs font-medium mb-1">
                  Micro-Zone (Synthetic Demo Zone)
                </label>
                <select
                  id="post-zone"
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
                >
                  {localityZones.length > 0 ? (
                    localityZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.label}
                      </option>
                    ))
                  ) : (
                    <option value={`zone-${localityId}-general`}>
                      General Locality Area (Synthetic Demo Zone)
                    </option>
                  )}
                </select>
                {fieldErrors.zoneId && (
                  <p className="mt-1 text-[11px] text-[var(--status-danger-text)]">{fieldErrors.zoneId}</p>
                )}
              </div>
            </div>

            {/* Category, Observed At, Linked Incident */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="post-category" className="block text-xs font-medium mb-1">
                  Water Issue Category
                </label>
                <select
                  id="post-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IssueCategory)}
                  className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
                >
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {ISSUE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                {fieldErrors.category && (
                  <p className="mt-1 text-[11px] text-[var(--status-danger-text)]">{fieldErrors.category}</p>
                )}
              </div>

              <div>
                <label htmlFor="post-observed-at" className="block text-xs font-medium mb-1">
                  Observed Date &amp; Time
                </label>
                <input
                  id="post-observed-at"
                  type="datetime-local"
                  value={observedAt}
                  onChange={(e) => setObservedAt(e.target.value)}
                  className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs font-tech"
                />
                {fieldErrors.observedAt && (
                  <p className="mt-1 text-[11px] text-[var(--status-danger-text)]">{fieldErrors.observedAt}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="post-linked-incident" className="block text-xs font-medium mb-1">
                Link to Existing Incident (Optional)
              </label>
              <select
                id="post-linked-incident"
                value={linkedIncidentId}
                onChange={(e) => setLinkedIncidentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
              >
                <option value="">No linked incident</option>
                {localityIncidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.id} — {inc.title} ({inc.status.replace(/_/g, ' ')})
                  </option>
                ))}
                {incidents
                  .filter((inc) => inc.localityId !== localityId)
                  .map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.id} — {inc.title} (Other locality)
                    </option>
                  ))}
              </select>
            </div>

            {/* Title */}
            <div>
              <label htmlFor="post-title" className="block text-xs font-medium mb-1">
                Observation Title
              </label>
              <input
                id="post-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
                placeholder="e.g., Delayed morning supply near Zero Degree Road junction"
                className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm"
              />
              {fieldErrors.title && (
                <p className="mt-1 text-[11px] text-[var(--status-danger-text)]">{fieldErrors.title}</p>
              )}
            </div>

            {/* Body */}
            <div>
              <label htmlFor="post-body" className="block text-xs font-medium mb-1">
                Observation Details
              </label>
              <textarea
                id="post-body"
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={1500}
                placeholder="Describe timing, flow pressure, or restoration status using approximate public landmarks only..."
                className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm leading-relaxed"
              />
              <div className="mt-1 flex justify-between text-[11px] text-[var(--surface-ink-muted)]">
                <span>{fieldErrors.body ? <span className="text-[var(--status-danger-text)]">{fieldErrors.body}</span> : '12–1,500 characters'}</span>
                <span className="font-tech tabular-nums">{body.length} / 1500</span>
              </div>
            </div>

            {/* Live Privacy Alerts */}
            {hasAadhaarPattern && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#B83B3B]/40 bg-[#B83B3B]/10 p-3 text-xs text-[var(--status-danger-text)]"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  12-digit Aadhaar-like ID numbers are blocked by AquaPulse privacy safeguards. Remove the number to publish.
                </span>
              </div>
            )}

            {(hasPhoneWarning || hasAddressHint) && !hasAadhaarPattern && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-[#B7791F]/40 bg-[#B7791F]/10 p-3 text-xs text-[var(--status-warning-text)]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Privacy reminder: your text appears to contain a personal phone number or exact house/flat number. Please keep details at the neighbourhood landmark level.
                </span>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#B83B3B]/40 bg-[#B83B3B]/10 p-3 text-xs text-[var(--status-danger-text)]"
              >
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--surface-border)]">
              <Link
                to="/community"
                className="rounded-xl border border-[var(--surface-border)] px-4 py-2 text-xs font-medium hover:bg-[var(--surface-subtle)] ap-press"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting || hasAadhaarPattern}
                className="rounded-xl bg-[#A13A0D] px-5 py-2 text-xs font-medium text-white hover:bg-[#7C2B0A] disabled:opacity-50 ap-press"
              >
                {submitting ? 'Publishing...' : 'Publish Observation'}
              </button>
            </div>
          </form>
        )}
      </div>
    </WorkspaceShell>
  );
};
