import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudOff,
  FileImage,
  Info,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { findMatchingIncidents } from '@/domain/algorithms/incidentAggregation';
import type { EvidenceRecord, IssueCategory, OfflineQueuedReport } from '@/domain/entities';
import {
  ISSUE_CATEGORIES,
  ISSUE_CATEGORY_LABELS,
  reportSubmissionSchema,
  sanitizePlainText,
  validateEvidenceFile,
} from '@/domain/schemas';

interface PreparedEvidence {
  fileName: string;
  mimeType: string;
  byteSize: number;
  sha256Hex: string;
  metadataStripped: boolean;
  blurWarning: boolean;
  width: number;
  height: number;
  previewDataUrl: string;
  classification: EvidenceRecord['classification'];
}

interface SubmissionReceipt {
  trackingId: string;
  incidentId: string;
  distinctReporterCount: number;
  groupedWithExisting: boolean;
}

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

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  const bytes = new Uint8Array(buffer);
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i += 1) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return `fallback-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function measureCanvasBlurAndStrip(
  img: HTMLImageElement
): { dataUrl: string; width: number; height: number; blurWarning: boolean } {
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round((img.width || 320) * scale));
  const height = Math.max(1, Math.round((img.height || 200) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', width, height, blurWarning: false };
  }
  // Re-drawing onto canvas strips EXIF/GPS metadata
  ctx.drawImage(img, 0, 0, width, height);

  // Lightweight edge-variance check on a downsampled sample
  let blurWarning = width < 160 || height < 120;
  if (!blurWarning) {
    const sampleW = Math.min(120, width);
    const sampleH = Math.min(90, height);
    const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let diffSum = 0;
    let count = 0;
    for (let y = 0; y < sampleH - 1; y += 1) {
      for (let x = 0; x < sampleW - 1; x += 1) {
        const idx = (y * sampleW + x) * 4;
        const rightIdx = (y * sampleW + (x + 1)) * 4;
        const lum = 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
        const rightLum =
          0.299 * imgData[rightIdx] + 0.587 * imgData[rightIdx + 1] + 0.114 * imgData[rightIdx + 2];
        diffSum += Math.abs(lum - rightLum);
        count += 1;
      }
    }
    const meanEdge = count > 0 ? diffSum / count : 0;
    if (meanEdge < 2.2) {
      blurWarning = true;
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
    blurWarning,
  };
}

function generateSyntheticDemoImage(
  kind: 'fictional_demo_resident_card' | 'non_sensitive_water_evidence'
): Promise<{ blob: Blob; fileName: string; width: number; height: number; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 280;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable'));
      return;
    }

    if (kind === 'fictional_demo_resident_card') {
      ctx.fillStyle = '#1B1C20';
      ctx.fillRect(0, 0, 480, 280);
      ctx.strokeStyle = '#8984D8';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 14, 452, 252);
      ctx.fillStyle = '#8984D8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('AQUAPULSE FICTIONAL DEMO RESIDENT CARD', 32, 52);
      ctx.fillStyle = '#F4F3EF';
      ctx.font = '14px sans-serif';
      ctx.fillText('Holder: Demo Resident (Non-Official Sample)', 32, 98);
      ctx.fillText('Locality: Vijay Nagar · Synthetic Zone A', 32, 128);
      ctx.fillText('Purpose: Safe Upload Verification Test Only', 32, 158);
      ctx.fillStyle = '#AEAFB5';
      ctx.font = '12px sans-serif';
      ctx.fillText('NOT A REAL GOVERNMENT ID · NO AADHAAR DATA', 32, 224);
    } else {
      ctx.fillStyle = '#E9E8E4';
      ctx.fillRect(0, 0, 480, 280);
      ctx.fillStyle = '#62646C';
      ctx.fillRect(40, 110, 400, 32);
      ctx.fillStyle = '#514AA6';
      ctx.beginPath();
      ctx.ellipse(240, 185, 110, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#17181B';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('SYNTHETIC VALVE LEAK SAMPLE (NO EXIF)', 36, 56);
      ctx.fillStyle = '#62646C';
      ctx.font = '12px sans-serif';
      ctx.fillText('Simulated municipal road junction valve observation', 36, 80);
    }

    const dataUrl = canvas.toDataURL('image/png');
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to render sample image'));
        return;
      }
      resolve({
        blob,
        fileName:
          kind === 'fictional_demo_resident_card'
            ? 'aquapulse-fictional-demo-resident-card.png'
            : 'sample-valve-leak-observation.png',
        width: 480,
        height: 280,
        dataUrl,
      });
    }, 'image/png');
  });
}

export const ManualReportPage: React.FC = () => {
  const {
    user,
    snapshot,
    theme,
    signInDemo,
    submitReport,
    saveDraftRecovery,
    enqueueOfflineReport,
    removeOfflineQueuedReport,
    pushToast,
  } = useApp();

  const isDark = theme === 'dark';
  const isCitizenSignedIn = Boolean(user && user.role !== 'guest');

  const defaultLocalityId = user?.localityId ?? snapshot?.localities[0]?.id ?? 'loc-vijay-nagar';
  const defaultZoneId = user?.zoneId ?? snapshot?.microZones[0]?.id ?? 'zone-vijay-nagar-a';

  const [localityId, setLocalityId] = useState(defaultLocalityId);
  const [zoneId, setZoneId] = useState(defaultZoneId);
  const [category, setCategory] = useState<IssueCategory>('water_shortage');
  const [observedAt, setObservedAt] = useState<string>(() => new Date().toISOString());
  const [landmark, setLandmark] = useState('');
  const [description, setDescription] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    () => `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );
  const [step, setStep] = useState<'edit' | 'review'>('edit');

  const [evidence, setEvidence] = useState<PreparedEvidence | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sendingQueueId, setSendingQueueId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [hasRecoveredDraft, setHasRecoveredDraft] = useState(false);

  const recoveryHydratedForRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate unsent draft recovery when signed-in user & snapshot are ready
  useEffect(() => {
    if (!user || !snapshot) return;
    if (recoveryHydratedForRef.current === user.id) return;
    recoveryHydratedForRef.current = user.id;

    const saved = snapshot.draftRecovery[user.id];
    if (saved) {
      setLocalityId(saved.localityId);
      setZoneId(saved.zoneId);
      setCategory(saved.category);
      setObservedAt(saved.observedAt);
      setDescription(saved.description);
      setLandmark(saved.landmark);
      setHasRecoveredDraft(true);
    } else {
      setLocalityId(user.localityId);
      setZoneId(user.zoneId);
    }
  }, [user, snapshot]);

  // Persist unsent edits to draftRecovery
  useEffect(() => {
    if (!isCitizenSignedIn || !user || receipt) return;
    if (!description.trim() && !landmark.trim()) return;
    const timer = window.setTimeout(() => {
      void saveDraftRecovery({
        ownerId: user.id,
        localityId,
        zoneId,
        category,
        observedAt,
        description,
        landmark,
        updatedAt: new Date().toISOString(),
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    isCitizenSignedIn,
    user,
    receipt,
    localityId,
    zoneId,
    category,
    observedAt,
    description,
    landmark,
    saveDraftRecovery,
  ]);

  const selectedLocality = useMemo(
    () => snapshot?.localities.find((l) => l.id === localityId),
    [snapshot, localityId]
  );

  const zonesForLocality = useMemo(
    () => snapshot?.microZones.filter((z) => z.localityId === localityId) ?? [],
    [snapshot, localityId]
  );

  const selectedZone = useMemo(
    () => zonesForLocality.find((z) => z.id === zoneId) ?? zonesForLocality[0],
    [zonesForLocality, zoneId]
  );

  const matchingIncidents = useMemo(() => {
    if (!snapshot || !zoneId) return [];
    return findMatchingIncidents(
      {
        zoneId,
        category,
        observedAt,
        description: description.trim() || `${ISSUE_CATEGORY_LABELS[category]} observation`,
        landmark: landmark.trim() || undefined,
      },
      snapshot.incidents
    );
  }, [snapshot, zoneId, category, observedAt, description, landmark]);

  const pendingQueueForUser = useMemo(() => {
    if (!snapshot) return [];
    if (!user) return snapshot.offlineQueue;
    return snapshot.offlineQueue.filter((q) => q.ownerId === user.id || q.ownerId === 'guest');
  }, [snapshot, user]);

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
  const accentText = isDark ? 'text-[#8984D8]' : 'text-[#514AA6]';

  const handleLocalityChange = (nextLocId: string) => {
    setLocalityId(nextLocId);
    const nextZones = snapshot?.microZones.filter((z) => z.localityId === nextLocId) ?? [];
    setZoneId(nextZones[0]?.id ?? '');
    setFormError(null);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvidenceError(null);

    const check = validateEvidenceFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!check.valid) {
      setEvidenceError(check.error ?? 'Invalid evidence file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      const arrayBuf = await file.arrayBuffer();
      const sha256Hex = await computeSha256Hex(arrayBuf);
      const objUrl = URL.createObjectURL(file);

      const img = new Image();
      img.onload = () => {
        const processed = measureCanvasBlurAndStrip(img);
        URL.revokeObjectURL(objUrl);
        setEvidence({
          fileName: file.name,
          mimeType: file.type,
          byteSize: file.size,
          sha256Hex,
          metadataStripped: true,
          blurWarning: processed.blurWarning,
          width: processed.width,
          height: processed.height,
          previewDataUrl: processed.dataUrl,
          classification: 'non_sensitive_water_evidence',
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        setEvidenceError('Unable to decode selected image file.');
      };
      img.src = objUrl;
    } catch {
      setEvidenceError('Failed to process selected image.');
    }
  };

  const handleAttachDemoSample = async (
    kind: 'fictional_demo_resident_card' | 'non_sensitive_water_evidence'
  ) => {
    setEvidenceError(null);
    try {
      const generated = await generateSyntheticDemoImage(kind);
      const buf = await generated.blob.arrayBuffer();
      const sha256Hex = await computeSha256Hex(buf);
      setEvidence({
        fileName: generated.fileName,
        mimeType: 'image/png',
        byteSize: generated.blob.size,
        sha256Hex,
        metadataStripped: true,
        blurWarning: false,
        width: generated.width,
        height: generated.height,
        previewDataUrl: generated.dataUrl,
        classification: kind,
      });
    } catch {
      setEvidenceError('Unable to generate sample test image.');
    }
  };

  const validateCurrentForm = () => {
    const parsed = reportSubmissionSchema.safeParse({
      localityId,
      zoneId,
      category,
      observedAt,
      description: sanitizePlainText(description),
      landmark: landmark ? sanitizePlainText(landmark) : undefined,
      idempotencyKey,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check the form fields.');
      return null;
    }
    setFormError(null);
    return parsed.data;
  };

  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = validateCurrentForm();
    if (!valid) return;
    setStep('review');
  };

  const handleFinalSubmit = async () => {
    if (!isCitizenSignedIn || !user) {
      setFormError('Please sign in as Citizen A or Citizen B before submitting.');
      return;
    }
    const valid = validateCurrentForm();
    if (!valid) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const result = await submitReport({
        localityId: valid.localityId,
        zoneId: valid.zoneId,
        category: valid.category,
        observedAt: valid.observedAt,
        description: valid.description,
        landmark: valid.landmark,
        idempotencyKey: valid.idempotencyKey,
        source: 'manual',
        targetIncidentId: matchingIncidents[0]?.incident.id,
        evidence: evidence
          ? {
              uploaderId: user.id,
              fileName: evidence.fileName,
              mimeType: evidence.mimeType,
              byteSize: evidence.byteSize,
              sha256Hex: evidence.sha256Hex,
              metadataStripped: evidence.metadataStripped,
              blurWarning: evidence.blurWarning,
              previewDataUrl: evidence.previewDataUrl,
              storagePath: `local-idb://evidence/${evidence.sha256Hex.slice(0, 12)}`,
              classification: evidence.classification,
            }
          : undefined,
      });

      setReceipt({
        trackingId: result.report.trackingId,
        incidentId: result.incident.id,
        distinctReporterCount: result.incident.distinctReporterIds.length,
        groupedWithExisting: result.groupedWithExisting,
      });
      setHasRecoveredDraft(false);
      pushToast({
        title: `Report ${result.report.trackingId} submitted`,
        description: `Linked to ${result.incident.id}.`,
        variant: 'success',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQueueOffline = async () => {
    const valid = validateCurrentForm();
    if (!valid) return;

    const item: OfflineQueuedReport = {
      id: `off-${Date.now()}`,
      ownerId: user?.id ?? 'guest',
      localityId: valid.localityId,
      zoneId: valid.zoneId,
      category: valid.category,
      observedAt: valid.observedAt,
      description: valid.description,
      landmark: valid.landmark,
      idempotencyKey: valid.idempotencyKey,
      approvedByUser: true,
      queuedAt: new Date().toISOString(),
    };
    await enqueueOfflineReport(item);
    setIdempotencyKey(`manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    pushToast({
      title: 'Saved to Pending Offline Queue',
      description: 'Queued items never auto-submit silently. Click "Send Queued Report" when ready.',
      variant: 'default',
    });
  };

  const handleSendQueuedReport = async (item: OfflineQueuedReport) => {
    if (!isCitizenSignedIn) {
      pushToast({
        title: 'Sign in required',
        description: 'Select Citizen A or Citizen B before sending a queued report.',
        variant: 'error',
      });
      return;
    }
    setSendingQueueId(item.id);
    try {
      const res = await submitReport({
        localityId: item.localityId,
        zoneId: item.zoneId,
        category: item.category,
        observedAt: item.observedAt,
        description: item.description,
        landmark: item.landmark,
        idempotencyKey: item.idempotencyKey,
        source: 'manual',
      });
      await removeOfflineQueuedReport(item.id);
      pushToast({
        title: `Queued report sent as ${res.report.trackingId}`,
        description: `Linked to ${res.incident.id}.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to send queued report',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSendingQueueId(null);
    }
  };

  const handleStartAnother = () => {
    setReceipt(null);
    setStep('edit');
    setDescription('');
    setLandmark('');
    setEvidence(null);
    setEvidenceError(null);
    setFormError(null);
    setIdempotencyKey(`manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  };

  return (
    <WorkspaceShell
      mode="citizen"
      title="Submit Water Observation"
      subtitle="Structured manual reporting with draft recovery, privacy checks, and review confirmation"
    >
      <div className="space-y-6">
        {/* Guest sign-in reminder */}
        {!isCitizenSignedIn && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surfaceCard}`}
          >
            <div className="flex items-start gap-3">
              <UserCheck className={`h-5 w-5 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
              <div>
                <p className="text-sm font-medium">
                  Sign in as Citizen A or Citizen B to submit reports
                </p>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  You can prepare or queue observations below, then choose a demo citizen
                  profile to persist them.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-a')}
                className="rounded-lg bg-[#514AA6] px-3.5 py-2 text-xs font-medium text-white ap-press"
              >
                Use Citizen A
              </button>
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-b')}
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium ap-press ${
                  isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                }`}
              >
                Use Citizen B
              </button>
            </div>
          </div>
        )}

        {/* Draft recovery notice */}
        {hasRecoveredDraft && !receipt && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${subtleCard}`}
          >
            <span>Restored your unsent report draft from local IndexedDB storage.</span>
            <button
              type="button"
              onClick={async () => {
                setDescription('');
                setLandmark('');
                setHasRecoveredDraft(false);
                await saveDraftRecovery(null);
              }}
              className="font-medium underline underline-offset-4"
            >
              Discard saved draft
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Form / Review / Success Column */}
          <div className="lg:col-span-8 space-y-6">
            {receipt ? (
              <section
                aria-label="Submission confirmation"
                className={`rounded-2xl border p-6 space-y-4 ${surfaceCard}`}
              >
                <div className="flex items-center gap-2.5 text-[#2F7A5B] dark:text-[#55B68D]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  <h2 className="font-editorial text-xl font-medium">
                    Observation Submitted
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className={`rounded-xl border p-3 ${subtleCard}`}>
                    <p className={mutedText}>Tracking ID</p>
                    <p className="font-tech text-base font-semibold mt-0.5">{receipt.trackingId}</p>
                  </div>
                  <div className={`rounded-xl border p-3 ${subtleCard}`}>
                    <p className={mutedText}>Linked Incident</p>
                    <p className="font-tech text-base font-semibold mt-0.5">{receipt.incidentId}</p>
                  </div>
                  <div className={`rounded-xl border p-3 ${subtleCard}`}>
                    <p className={mutedText}>Distinct Reporters</p>
                    <p className="font-tech text-base font-semibold mt-0.5">
                      {receipt.distinctReporterCount}
                    </p>
                  </div>
                </div>
                <p className={`text-sm ${mutedText}`}>
                  {receipt.groupedWithExisting
                    ? 'Your report was corroborated with an existing compatible micro-zone incident.'
                    : 'Your report opened a new unverified incident in this micro-zone for administrator review.'}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    to="/citizen/reports"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#514AA6] px-4 py-2 text-xs font-medium text-white ap-press"
                  >
                    Go to My Reports
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    to={`/citizen/incidents/${receipt.incidentId}`}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-medium ap-press ${
                      isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                    }`}
                  >
                    View Incident {receipt.incidentId}
                  </Link>
                  <button
                    type="button"
                    onClick={handleStartAnother}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-medium ap-press ${
                      isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                    }`}
                  >
                    Submit Another Observation
                  </button>
                </div>
              </section>
            ) : step === 'edit' ? (
              <form
                onSubmit={handleProceedToReview}
                className={`rounded-2xl border p-6 space-y-5 ${surfaceCard}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className={`font-tech text-[11px] uppercase tracking-wider ${accentText}`}>
                      Step 1 of 2 · Observation Details
                    </p>
                    <h2 className="font-editorial text-lg font-medium mt-0.5">
                      Describe What You Observed
                    </h2>
                  </div>
                  <Link
                    to="/citizen/copilot"
                    className={`inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 ${accentText}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Prefer guided chat? Open Pulse Copilot
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="manual-locality" className="block text-xs font-medium mb-1.5">
                      Locality
                    </label>
                    <select
                      id="manual-locality"
                      value={localityId}
                      onChange={(e) => handleLocalityChange(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                    >
                      {(snapshot?.localities ?? []).map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name} ({loc.postalCode})
                          {loc.coordinates === null ? ' — coords pending' : ''}
                        </option>
                      ))}
                    </select>
                    {selectedLocality?.coordinates === null && (
                      <p className={`mt-1.5 text-[11px] ${mutedText}`}>
                        Registry note: {selectedLocality.name} coordinates are pending validation,
                        but reporting and micro-zone assignment are fully active.
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="manual-zone" className="block text-xs font-medium mb-1.5">
                      Micro-Zone (Synthetic Grid)
                    </label>
                    <select
                      id="manual-zone"
                      value={selectedZone?.id ?? ''}
                      onChange={(e) => setZoneId(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                    >
                      {zonesForLocality.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="manual-category" className="block text-xs font-medium mb-1.5">
                      Observation Category
                    </label>
                    <select
                      id="manual-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as IssueCategory)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                    >
                      {ISSUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {ISSUE_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="manual-observed" className="block text-xs font-medium mb-1.5">
                      Observed Date &amp; Time
                    </label>
                    <input
                      id="manual-observed"
                      type="datetime-local"
                      value={toLocalDateTimeValue(observedAt)}
                      onChange={(e) => setObservedAt(fromLocalDateTimeValue(e.target.value))}
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm font-tech ${inputClass}`}
                    />
                  </div>
                </div>

                {category === 'suspected_contamination' && (
                  <div
                    role="note"
                    className="flex items-start gap-2.5 rounded-xl border border-[#B7791F]/60 bg-[#B7791F]/10 p-3 text-xs"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[#B7791F] mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">
                      <strong>Observation Notice:</strong> Suspected contamination reports are
                      recorded strictly as citizen sensory observations (colour, odour, turbidity)
                      — never as a laboratory-verified water-quality diagnosis.
                    </p>
                  </div>
                )}

                <div>
                  <label htmlFor="manual-landmark" className="block text-xs font-medium mb-1.5">
                    Coarse Landmark (Optional — do not include house numbers)
                  </label>
                  <input
                    id="manual-landmark"
                    type="text"
                    maxLength={120}
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="e.g., Near community overhead tank or junction valve"
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                  />
                </div>

                <div>
                  <label htmlFor="manual-description" className="block text-xs font-medium mb-1.5">
                    Observation Description (10–1,200 characters)
                  </label>
                  <textarea
                    id="manual-description"
                    rows={4}
                    maxLength={1200}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe what you noticed, when supply stopped or pressure dropped, and any visible street-level details."
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm leading-relaxed ${inputClass}`}
                  />
                  <div className={`mt-1 flex justify-between text-[11px] ${mutedText}`}>
                    <span>Do not enter Aadhaar numbers or private personal IDs.</span>
                    <span className="font-tech">{description.trim().length} / 1200</span>
                  </div>
                </div>

                {/* Optional Safe Evidence Upload */}
                <div className={`rounded-xl border p-4 space-y-3 ${subtleCard}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider font-tech">
                        Optional Safe Evidence Upload
                      </h3>
                      <p className={`text-xs mt-0.5 ${mutedText}`}>
                        JPEG, PNG, or WebP up to 2 MB. Real Aadhaar/government ID files are
                        strictly blocked; EXIF/GPS metadata is stripped locally via canvas
                        re-encoding.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="evidence-file-input"
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${surfaceCard}`}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Choose Image
                    </label>
                    <input
                      ref={fileInputRef}
                      id="evidence-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleFileSelected(e)}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAttachDemoSample('fictional_demo_resident_card')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${surfaceCard}`}
                    >
                      <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                      Attach Fictional Demo Resident Card
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAttachDemoSample('non_sensitive_water_evidence')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${surfaceCard}`}
                    >
                      <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                      Attach Sample Leak Image
                    </button>
                  </div>

                  {evidenceError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-[#B83B3B]/60 bg-[#B83B3B]/10 p-2.5 text-xs text-[#B83B3B] dark:text-[#E06D6D]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{evidenceError}</span>
                    </div>
                  )}

                  {evidence && (
                    <div className={`rounded-xl border p-3 flex flex-col sm:flex-row gap-3 ${surfaceCard}`}>
                      {evidence.previewDataUrl && (
                        <img
                          src={evidence.previewDataUrl}
                          alt="Stripped local evidence preview"
                          className="h-24 w-36 rounded-lg object-cover border border-inherit shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium truncate">{evidence.fileName}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setEvidence(null);
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            aria-label="Remove attached evidence"
                            className="rounded p-1 text-[#B83B3B] hover:bg-[#B83B3B]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <p className={`font-tech text-[11px] ${mutedText}`}>
                          {evidence.width}×{evidence.height}px ·{' '}
                          {(evidence.byteSize / 1024).toFixed(1)} KB · Metadata stripped:{' '}
                          {evidence.metadataStripped ? 'Yes' : 'No'}
                        </p>
                        <p className={`font-tech text-[11px] break-all ${mutedText}`}>
                          SHA-256: {evidence.sha256Hex}
                        </p>
                        {evidence.blurWarning && (
                          <p className="text-[11px] text-[#B7791F]">
                            Blur / low-detail check flagged: consider attaching a sharper photo.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[#B83B3B]/60 bg-[#B83B3B]/10 p-3 text-xs text-[#B83B3B] dark:text-[#E06D6D]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleQueueOffline()}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-medium ap-press ${
                      isDark
                        ? 'border-[#34363C] hover:bg-[#28292E]'
                        : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                    }`}
                  >
                    <CloudOff className="h-4 w-4" aria-hidden="true" />
                    Queue Offline (Demo)
                  </button>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#514AA6] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#433C91] ap-press"
                  >
                    Review Report
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            ) : (
              /* Step 2: Editable Review Step before Final Submit */
              <section
                aria-label="Review Report Before Submission"
                className={`rounded-2xl border p-6 space-y-5 ${surfaceCard}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className={`font-tech text-[11px] uppercase tracking-wider ${accentText}`}>
                      Step 2 of 2 · Explicit Review
                    </p>
                    <h2 className="font-editorial text-lg font-medium mt-0.5">
                      Review &amp; Confirm Observation
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                      isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                    }`}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit Details
                  </button>
                </div>

                <dl className={`grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border p-4 text-xs ${subtleCard}`}>
                  <div>
                    <dt className={mutedText}>Locality</dt>
                    <dd className="font-medium mt-0.5">
                      {selectedLocality?.name} ({selectedLocality?.postalCode})
                    </dd>
                  </div>
                  <div>
                    <dt className={mutedText}>Micro-Zone</dt>
                    <dd className="font-medium mt-0.5">{selectedZone?.label}</dd>
                  </div>
                  <div>
                    <dt className={mutedText}>Category</dt>
                    <dd className="font-medium mt-0.5">{ISSUE_CATEGORY_LABELS[category]}</dd>
                  </div>
                  <div>
                    <dt className={mutedText}>Observed At</dt>
                    <dd className="font-tech mt-0.5">{new Date(observedAt).toLocaleString()}</dd>
                  </div>
                  {landmark.trim() && (
                    <div className="sm:col-span-2">
                      <dt className={mutedText}>Coarse Landmark</dt>
                      <dd className="font-medium mt-0.5">{sanitizePlainText(landmark)}</dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className={mutedText}>Description</dt>
                    <dd className="mt-1 leading-relaxed">{sanitizePlainText(description)}</dd>
                  </div>
                  {evidence && (
                    <div className="sm:col-span-2">
                      <dt className={mutedText}>Attached Evidence</dt>
                      <dd className="font-tech mt-0.5">
                        {evidence.fileName} · Metadata stripped · SHA-256:{' '}
                        {evidence.sha256Hex.slice(0, 16)}…
                      </dd>
                    </div>
                  )}
                </dl>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#B83B3B]/60 bg-[#B83B3B]/10 p-3 text-xs text-[#B83B3B] dark:text-[#E06D6D]"
                  >
                    {formError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    className={`rounded-xl border px-4 py-2.5 text-xs font-medium ap-press ${
                      isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                    }`}
                  >
                    Back to Edit
                  </button>
                  <button
                    type="button"
                    disabled={!isCitizenSignedIn || submitting}
                    onClick={() => void handleFinalSubmit()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#514AA6] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#433C91] disabled:opacity-50 ap-press"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {submitting ? 'Submitting…' : 'Confirm & Submit Report'}
                  </button>
                </div>
              </section>
            )}

            {/* Pending Offline Queue */}
            <section
              aria-label="Pending Offline Queue"
              className={`rounded-2xl border p-5 space-y-3 ${surfaceCard}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CloudOff className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
                  <h2 className="font-editorial text-base font-medium">
                    Pending Offline Queue ({pendingQueueForUser.length})
                  </h2>
                </div>
                <span className={`text-[11px] font-tech ${mutedText}`}>
                  Explicit send required · never auto-submits
                </span>
              </div>

              {pendingQueueForUser.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  No queued offline reports. Use &ldquo;Queue Offline (Demo)&rdquo; above to stage
                  an observation for manual dispatch later.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {pendingQueueForUser.map((item) => {
                    const locName =
                      snapshot?.localities.find((l) => l.id === item.localityId)?.name ??
                      item.localityId;
                    const zoneName =
                      snapshot?.microZones.find((z) => z.id === item.zoneId)?.name ?? item.zoneId;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${subtleCard}`}
                      >
                        <div className="min-w-0 space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">
                              {ISSUE_CATEGORY_LABELS[item.category]}
                            </span>
                            <span className={`font-tech text-[11px] ${mutedText}`}>
                              {locName} · {zoneName}
                            </span>
                          </div>
                          <p className={`truncate ${mutedText}`}>{item.description}</p>
                          <p className={`font-tech text-[10px] ${mutedText}`}>
                            Queued: {new Date(item.queuedAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={sendingQueueId === item.id || !isCitizenSignedIn}
                            onClick={() => void handleSendQueuedReport(item)}
                            className="rounded-lg bg-[#514AA6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#433C91] disabled:opacity-50 ap-press"
                          >
                            {sendingQueueId === item.id ? 'Sending…' : 'Send Queued Report'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeOfflineQueuedReport(item.id)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                              isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                            }`}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right Rail: Live Matching Incident Preview */}
          <aside className="lg:col-span-4 space-y-4">
            <section
              aria-label="Matching Micro-Zone Incidents"
              className={`rounded-2xl border p-5 space-y-3 ${surfaceCard}`}
            >
              <p className={`font-tech text-[11px] uppercase tracking-wider ${accentText}`}>
                Live Aggregation Check
              </p>
              <h2 className="font-editorial text-base font-medium">
                Active Incidents in {selectedZone?.name ?? 'Selected Zone'}
              </h2>

              {matchingIncidents.length === 0 ? (
                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  No compatible active incident found in this micro-zone within 24 hours.
                  Submitting will create a new unverified incident for review.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <p className={`text-xs ${mutedText}`}>
                    Your observation matches {matchingIncidents.length} existing incident(s) in
                    the same micro-zone and may be grouped automatically:
                  </p>
                  {matchingIncidents.map((m) => (
                    <div key={m.incident.id} className={`rounded-xl border p-3 text-xs space-y-1.5 ${subtleCard}`}>
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/citizen/incidents/${m.incident.id}`}
                          className={`font-tech font-semibold underline underline-offset-4 ${accentText}`}
                        >
                          {m.incident.id}
                        </Link>
                        <span className="font-tech text-[11px] uppercase">
                          {m.incident.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="font-medium">{m.incident.title}</p>
                      <p className={mutedText}>{m.rationale}</p>
                      <p className="font-tech text-[11px]">
                        Distinct accounts: {m.incident.distinctReporterIds.length} · Accepted
                        reports: {m.incident.acceptedReportIds.length}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className={`rounded-2xl border p-4 text-xs flex items-start gap-2.5 ${surfaceCard}`}>
              <Info className={`h-4 w-4 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
              <div className={`space-y-1 leading-relaxed ${mutedText}`}>
                <p className="font-medium text-current">Micro-Zone &amp; Privacy Rules</p>
                <p>
                  Separate micro-zones never auto-merge into one local incident. Never upload
                  Aadhaar cards, PAN cards, or exact residential coordinates.
                </p>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </WorkspaceShell>
  );
};
