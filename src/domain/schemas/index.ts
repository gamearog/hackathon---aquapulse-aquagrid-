import { z } from 'zod';
import type { IssueCategory, ReportStatus } from '@/domain/entities';

export const ISSUE_CATEGORIES: readonly IssueCategory[] = [
  'water_shortage',
  'low_pressure',
  'water_leakage',
  'suspected_contamination',
  'supply_interruption',
  'other_observation',
] as const;

export const ISSUE_CATEGORY_LABELS: Record<IssueCategory, string> = {
  water_shortage: 'Water shortage',
  low_pressure: 'Low pressure',
  water_leakage: 'Water leakage',
  suspected_contamination: 'Suspected contamination (observation)',
  supply_interruption: 'Supply interruption',
  other_observation: 'Other water-related observation',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  submitted: 'Submitted',
  corroborated: 'Corroborated',
  under_review: 'Under review',
  verified: 'Verified',
  disputed: 'Disputed',
  resolved: 'Resolved',
  expired: 'Expired',
  rejected: 'Rejected',
};

const AADHAAR_OR_SENSITIVE_ID_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;

export function containsSensitiveIdentityPattern(text: string): boolean {
  return AADHAAR_OR_SENSITIVE_ID_PATTERN.test(text);
}

export function sanitizePlainText(input: string): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const reportSubmissionSchema = z.object({
  localityId: z.string().min(1, 'Please select a locality.'),
  zoneId: z.string().min(1, 'Please select a micro-zone.'),
  category: z.enum([
    'water_shortage',
    'low_pressure',
    'water_leakage',
    'suspected_contamination',
    'supply_interruption',
    'other_observation',
  ]),
  observedAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: 'Please enter a valid observation date and time.',
  }),
  description: z
    .string()
    .trim()
    .min(10, 'Please provide at least 10 characters describing the observation.')
    .max(1200, 'Description must be 1,200 characters or fewer.')
    .refine((val) => !containsSensitiveIdentityPattern(val), {
      message: 'Do not enter 12-digit Aadhaar-like numbers or personal ID strings.',
    }),
  landmark: z
    .string()
    .trim()
    .max(120, 'Landmark must be 120 characters or fewer.')
    .optional(),
  idempotencyKey: z.string().min(8, 'Idempotency key is required.'),
});

export const communityPostSchema = z.object({
  localityId: z.string().min(1, 'Please select a locality.'),
  zoneId: z.string().min(1, 'Please select a micro-zone.'),
  category: z.enum([
    'water_shortage',
    'low_pressure',
    'water_leakage',
    'suspected_contamination',
    'supply_interruption',
    'other_observation',
  ]),
  observedAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: 'Please provide a valid observation time.',
  }),
  title: z
    .string()
    .trim()
    .min(6, 'Title must be at least 6 characters.')
    .max(140, 'Title must be 140 characters or fewer.')
    .refine((val) => !containsSensitiveIdentityPattern(val), {
      message: 'Remove personal ID numbers from post titles.',
    }),
  body: z
    .string()
    .trim()
    .min(12, 'Observation details must be at least 12 characters.')
    .max(1500, 'Post body must be 1,500 characters or fewer.')
    .refine((val) => !containsSensitiveIdentityPattern(val), {
      message: 'Do not include Aadhaar numbers or confidential personal data.',
    }),
});

export const adminReviewSchema = z.object({
  targetType: z.enum(['report', 'incident', 'evidence', 'related_group']),
  targetId: z.string().min(1),
  decision: z.enum([
    'accept',
    'reject',
    'verify',
    'dispute',
    'resolve',
    'merge',
    'split',
    'request_clarification',
  ]),
  reason: z
    .string()
    .trim()
    .min(5, 'A review reason of at least 5 characters is required.')
    .max(500, 'Review reason must be 500 characters or fewer.'),
});

export const ALLOWED_EVIDENCE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_EVIDENCE_BYTES = 2 * 1024 * 1024; // 2 MB

export function validateEvidenceFile(file: { name: string; type: string; size: number }): {
  valid: boolean;
  error?: string;
} {
  const lower = file.name.toLowerCase();
  if (lower.includes('aadhaar') || lower.includes('aadhar') || lower.includes('passport') || lower.includes('pan_card')) {
    return {
      valid: false,
      error:
        'Real government identity documents are strictly disabled. Use non-sensitive water evidence or the fictional AquaPulse demo card only.',
    };
  }
  if (!ALLOWED_EVIDENCE_MIME_TYPES.includes(file.type as (typeof ALLOWED_EVIDENCE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Only JPEG, PNG, or WebP images are permitted.',
    };
  }
  if (file.size <= 0 || file.size > MAX_EVIDENCE_BYTES) {
    return {
      valid: false,
      error: 'Evidence file must be larger than 0 bytes and at most 2 MB.',
    };
  }
  return { valid: true };
}

export const waterBudgetInputSchema = z.object({
  householdSize: z.number().int().min(1).max(25),
  litersPerPersonPerDay: z.number().min(20).max(500),
  storedWaterLiters: z.number().min(0).max(100000),
  planningDays: z.number().int().min(1).max(60),
});
