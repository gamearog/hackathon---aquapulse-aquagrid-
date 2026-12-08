import { useMemo, useState } from 'react';
import { Activity, BarChart3, CheckCircle2, Clock3, Table2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '@/app/AppContext';
import { AdminAccessBoundary } from '../administration/AdminGovernancePages';
import { summarizeWaterReports } from './waterAnalytics';
import './analytics.css';

interface Measure { key: string; name: string; color: string }
type ChartRow = { label: string; date?: string } & Record<string, string | number | undefined>;

const periods = [{ days: 7, label: '7 days' }, { days: 30, label: '30 days' }, { days: 0, label: 'All time' }];

const issueColors = ['#b64c21', '#db885d', '#478478', '#8e759b', '#aa8548', '#71859a'];

function AnalyticsChart({ title, description, rows, measures, table, line = false, horizontal = false, histogram = false, donut = false }: {
  title: string;
  description: string;
  rows: ChartRow[];
  measures: Measure[];
  table: boolean;
  line?: boolean;
  horizontal?: boolean;
  histogram?: boolean;
  donut?: boolean;
}) {
  const chartRows = horizontal ? rows.slice(0, 8) : rows;
  const pieRows = donut ? rows.filter(row => Number(row.observed) > 0) : [];
  const shared = {
    accessibilityLayer: true,
    data: chartRows,
    margin: { top: 9, right: 14, bottom: histogram ? 9 : 3, left: horizontal ? 0 : -13 },
  };
  const tick = { fontSize: 11, fill: 'var(--surface-ink-muted)' };
  const grid = <CartesianGrid stroke="var(--surface-border)" vertical={horizontal} horizontal={!horizontal} strokeDasharray="3 5" />;
  const xAxis = horizontal
    ? <XAxis type="number" allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
    : <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} minTickGap={22} />;
  const yAxis = horizontal
    ? <YAxis type="category" dataKey="label" tick={tick} tickLine={false} axisLine={false} width={105}
        tickFormatter={(label: string) => label.length > 15 ? label.slice(0, 14) + '…' : label} />
    : <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />;
  const tooltip = <Tooltip contentStyle={{ background: 'var(--surface-card)', borderColor: 'var(--surface-border)', borderRadius: 12 }}
    labelStyle={{ color: 'var(--surface-ink)' }} cursor={{ fill: 'var(--workspace-accent-soft)' }} />;
  const legend = measures.length > 1 ? <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} /> : null;

  return (
    <section className={'analytics-panel' + (line ? ' analytics-panel-wide' : '')} aria-label={title}>
      <h2>{title}</h2>
      <p>{description}</p>
      {rows.length ? (
        table ? (
          <div className="analytics-table-wrap">
            <table className="analytics-table" aria-label={title}>
              <thead><tr><th scope="col">{line ? 'Period starting' : histogram ? 'Reports per day' : 'Group'}</th>
                {measures.map(series => <th key={series.key} scope="col">{series.name}</th>)}
              </tr></thead>
              <tbody>{rows.map((row) => (
                <tr key={row.date ?? row.label}><th scope="row">{row.date ?? row.label}</th>
                  {measures.map(series => <td key={series.key}>{row[series.key]}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : donut ? (
          pieRows.length ? (
            <div className="analytics-donut-layout">
              <div className="analytics-donut">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart accessibilityLayer>
                    {tooltip}
                    <Pie data={pieRows} dataKey="observed" nameKey="label" innerRadius="62%" outerRadius="94%"
                      stroke="var(--surface-card)" strokeWidth={2} isAnimationActive={false}>
                      {pieRows.map((row, index) => <Cell key={row.label} fill={issueColors[index]} aria-label={row.label + ": " + row.observed + " reports"} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul aria-label="Report counts by category">
                {pieRows.map((row, index) => (
                  <li key={row.label}>
                    <span className="analytics-swatch" style={{ background: issueColors[index] }} aria-hidden="true" />
                    <span>{row.label}</span><strong>{row.observed}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : <p className="analytics-empty">No observations in this period.</p>
        ) : (
          <div className="analytics-chart" style={horizontal ? { height: Math.max(250, chartRows.length * 35 + 50) } : undefined}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              {line ? (
                <LineChart {...shared}>{grid}{xAxis}{yAxis}{tooltip}{legend}
                  {measures.map(series => <Line key={series.key} type="linear" dataKey={series.key}
                    name={series.name} stroke={series.color} strokeWidth={2.7}
                    dot={rows.length <= 14 ? { r: 2.5, strokeWidth: 1 } : false} isAnimationActive={false} />)}
                </LineChart>
              ) : (
                <BarChart {...shared} layout={horizontal ? 'vertical' : 'horizontal'}
                  barCategoryGap={histogram ? '5%' : '19%'} barGap={histogram ? 0 : 4}>
                  {grid}{xAxis}{yAxis}{tooltip}{legend}
                  {measures.map(series => <Bar key={series.key} dataKey={series.key} name={series.name}
                    fill={series.color} maxBarSize={histogram ? undefined : 25} radius={histogram ? 0 : 5}
                    isAnimationActive={false} />)}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )
      ) : <p className="analytics-empty">No observations in this period.</p>}
    </section>
  );
}

export function AdminAnalyticsPage() {
  const { user, snapshot, assignedZoneIdsForUser, theme } = useApp();
  const [period, setPeriod] = useState(30);
  const [table, setTable] = useState(false);

  const summary = useMemo(() => {
    const scope = new Set(assignedZoneIdsForUser);
    const zones = snapshot?.microZones.filter(zone => scope.has(zone.id)) ?? [];
    return summarizeWaterReports(snapshot?.reports ?? [], zones, period, Date.now());
  }, [snapshot, assignedZoneIdsForUser, period]);

  const colors = theme === 'dark'
    ? { primary: '#ffad7d', secondary: '#8ccebd', muted: '#bba9a5', danger: '#ee9b9b' }
    : { primary: '#a04017', secondary: '#23715b', muted: '#7d6d66', danger: '#a64646' };
  const observations = [
    { key: 'observed', name: 'Observed', color: colors.primary },
    { key: 'verified', name: 'Verified', color: colors.secondary },
  ];

  return (
    <AdminAccessBoundary title="Water analytics" subtitle="Reporting and verification across your assigned area.">
      <div className="analytics-page">
        <header className="analytics-intro">
          <div><h2>Reporting overview</h2><p>{user?.role === 'coordinator' ? 'Jabalpur · All demo zones' : 'Your assigned demo zones'} · India Standard Time</p></div>
          <div className="analytics-actions">
            <div className="analytics-segment" role="group" aria-label="Reporting period">
              {periods.map(item => <button key={item.days} type="button" aria-pressed={period === item.days}
                onClick={() => setPeriod(item.days)}>{item.label}</button>)}
            </div>
            <button type="button" className="analytics-mode" aria-pressed={table} onClick={() => setTable(!table)}>
              {table ? <BarChart3 size={16} aria-hidden="true" /> : <Table2 size={16} aria-hidden="true" />}
              {table ? 'Charts' : 'Tables'}
            </button>
          </div>
        </header>
        <dl className="analytics-metrics">
          <div><dt><Activity size={15} aria-hidden="true" /> Observed</dt><dd>{summary.total.toLocaleString('en-IN')}</dd></div>
          <div><dt><CheckCircle2 size={15} aria-hidden="true" /> Verified</dt><dd>{summary.verified.toLocaleString('en-IN')}</dd></div>
          <div><dt><Clock3 size={15} aria-hidden="true" /> Awaiting review</dt><dd>{summary.pending.toLocaleString('en-IN')}</dd></div>
        </dl>
        <div className="analytics-grid">
          <AnalyticsChart title="Report activity" description={summary.bucketSize === 1 ? 'Daily submissions and verified reports, grouped by observation date.' : 'Report counts grouped in ' + summary.bucketSize + '-day periods.'}
            rows={summary.trend} measures={observations} table={table} line />
          <AnalyticsChart title="Reports per day" description="Number of days in each reporting-volume band, including days with no reports."
            rows={summary.histogram} measures={[{ key: 'count', name: 'Days', color: colors.primary }]} table={table} histogram />
          <AnalyticsChart title="Issue categories" description="Share of observations by issue type. Tables include verification counts."
            rows={summary.categories} measures={observations} table={table} donut />
          <AnalyticsChart title="Verification by zone" description="Review progress across zones. Charts show up to eight zones."
            rows={summary.zones} measures={[
              { key: 'verified', name: 'Verified', color: colors.secondary },
              { key: 'pending', name: 'Pending', color: colors.primary },
              { key: 'closed', name: 'Other closed', color: colors.danger },
            ]} table={table} horizontal />
          <AnalyticsChart title="Reporting participation" description="Unique accounts per zone. Multiple reports from the same account count once."
            rows={summary.zones} measures={[{ key: 'accounts', name: 'Accounts', color: colors.muted }]} table={table} horizontal />
        </div>
      </div>
    </AdminAccessBoundary>
  );
}

