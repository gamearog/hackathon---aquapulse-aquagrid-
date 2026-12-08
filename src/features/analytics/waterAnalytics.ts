import type { MicroZone, WaterReport } from '@/domain/entities';
import { ISSUE_CATEGORIES, ISSUE_CATEGORY_LABELS } from '@/domain/schemas';

const dayMs = 86_400_000;
const indiaOffset = 330 * 60_000;
const reportDay = (iso: string) => Math.floor((Date.parse(iso) + indiaOffset) / dayMs);

export function summarizeWaterReports(reports: WaterReport[], zones: MicroZone[], period: number, now: number) {
  const today = Math.floor((now + indiaOffset) / dayMs);
  const days = new Map<number, { observed: number; verified: number }>();
  const categories = new Map(ISSUE_CATEGORIES.map(category =>
    [category, { label: ISSUE_CATEGORY_LABELS[category].replace(' (observation)', ''), observed: 0, verified: 0 }]
  ));
  const byZone = new Map(zones.map(zone =>
    [zone.id, { label: zone.name, verified: 0, pending: 0, closed: 0, accounts: new Set<string>() }]
  ));
  let oldest = today;
  let total = 0;
  let verified = 0;
  let pending = 0;

  for (const report of reports) {
    const day = reportDay(report.observedAt);
    const zone = byZone.get(report.zoneId);
    if (!zone || !Number.isFinite(day) || day > today || (period && day <= today - period)) continue;
    oldest = Math.min(oldest, day);
    total += 1;
    const point = days.get(day) ?? { observed: 0, verified: 0 };
    point.observed += 1;
    days.set(day, point);
    const category = categories.get(report.category);
    if (category) category.observed += 1;
    zone.accounts.add(report.reporterId);
    if (report.status === 'verified' || report.status === 'resolved') {
      verified += 1;
      point.verified += 1;
      if (category) category.verified += 1;
      zone.verified += 1;
    } else if (report.status === 'submitted' || report.status === 'corroborated' || report.status === 'under_review') {
      pending += 1;
      zone.pending += 1;
    } else {
      zone.closed += 1;
    }
  }

  const firstDay = period ? today - period + 1 : oldest;
  const histogram = [0, 0, 0, 0, 0, 0].map((count, i) => ({ label: i === 5 ? '5+' : String(i), count }));
  histogram[0].count = total || period ? Math.max(0, today - firstDay + 1 - days.size) : 0;
  for (const { observed } of days.values()) histogram[Math.min(observed, 5)].count += 1;

  const bucketSize = Math.max(1, Math.ceil((today - firstDay + 1) / 90));
  const formatDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const trend: { label: string; date: string; observed: number; verified: number }[] = [];
  for (let day = firstDay; (total || period) && day <= today; day += bucketSize) {
    const start = new Date(day * dayMs);
    trend.push({ date: start.toISOString().slice(0, 10), label: formatDay.format(start), observed: 0, verified: 0 });
  }
  for (const [day, point] of days) {
    const bucket = trend[Math.floor((day - firstDay) / bucketSize)];
    bucket.observed += point.observed;
    bucket.verified += point.verified;
  }

  return {
    total, verified, pending, trend, histogram, bucketSize,
    categories: [...categories.values()].sort((a, b) => b.observed - a.observed),
    zones: [...byZone.values()].map(({ accounts, ...zone }) => ({ ...zone, accounts: accounts.size }))
      .sort((a, b) => b.verified + b.pending + b.closed - a.verified - a.pending - a.closed),
  };
}

