import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Command, X } from 'lucide-react';
import { useApp } from '@/app/AppContext';

interface CommandItem {
  id: string;
  label: string;
  section: string;
  route: string;
  keywords: string;
}

const STATIC_COMMANDS: CommandItem[] = [
  { id: 'home', label: 'Landing Page', section: 'Public', route: '/', keywords: 'home editorial hero' },
  { id: 'explore', label: 'Interactive Jabalpur Explorer Map', section: 'Public', route: '/explore', keywords: 'map leaflet osm localities' },
  { id: 'research', label: 'Research & Thesis Overview', section: 'Public', route: '/research', keywords: 'thesis provenance' },
  { id: 'methodology', label: 'Methodology & Algorithms', section: 'Public', route: '/methodology', keywords: 'aggregation forecast tanker' },
  { id: 'privacy', label: 'Privacy & Identity Safeguards', section: 'Public', route: '/privacy', keywords: 'aadhaar security rls' },
  { id: 'demo', label: 'Demonstration Role Switcher', section: 'Access', route: '/demo', keywords: 'auth login citizen admin' },
  { id: 'copilot', label: 'Pulse Copilot', section: 'Citizen', route: '/citizen/copilot', keywords: 'assistant chat report' },
  { id: 'report', label: 'Manual Water Report Form', section: 'Citizen', route: '/citizen/report', keywords: 'submit shortage leak' },
  { id: 'reports', label: 'My Reports & Tracking', section: 'Citizen', route: '/citizen/reports', keywords: 'tracking id status' },
  { id: 'locality', label: 'My Locality Overview', section: 'Citizen', route: '/citizen/locality', keywords: 'vijay nagar incidents' },
  { id: 'budget', label: 'Household Water Budget Planner', section: 'Citizen', route: '/citizen/water-budget', keywords: 'calculator stored' },
  { id: 'community', label: 'Community Observations Feed', section: 'Community', route: '/community', keywords: 'posts comments confirm' },
  { id: 'admin', label: 'Admin Locality Operations', section: 'Administration', route: '/admin', keywords: 'dashboard kpis' },
  { id: 'verify', label: 'Incident Verification Queue', section: 'Administration', route: '/admin/verification', keywords: 'accept reject review' },
  { id: 'analytics', label: 'Administrative Analytics', section: 'Administration', route: '/admin/analytics', keywords: 'charts trends' },
  { id: 'network', label: 'Interactive Digital Twin Network', section: 'Intelligence', route: '/admin/network', keywords: 'pipelines simulation failure' },
  { id: 'allocation', label: 'Tanker Resource Allocation', section: 'Intelligence', route: '/admin/allocation', keywords: 'tankers trips' },
  { id: 'forecast', label: 'Water Demand Forecasting', section: 'Intelligence', route: '/admin/forecast', keywords: 'regression mae rmse' },
  { id: 'audit', label: 'Audit Trail & Governance', section: 'Governance', route: '/admin/audit', keywords: 'logs assignments' },
];

export const CommandPalette: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { snapshot } = useApp();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const dynamicItems = useMemo<CommandItem[]>(() => {
    if (!snapshot) return [];
    const incItems = snapshot.incidents.slice(0, 8).map((inc) => ({
      id: `cmd-inc-${inc.id}`,
      label: `${inc.id}: ${inc.title}`,
      section: 'Incidents',
      route: `/citizen/incidents/${inc.id}`,
      keywords: `${inc.id} ${inc.zoneId} ${inc.category}`,
    }));
    const repItems = snapshot.reports.slice(0, 8).map((rep) => ({
      id: `cmd-rep-${rep.id}`,
      label: `${rep.trackingId} (${rep.status.replace(/_/g, ' ')})`,
      section: 'Reports',
      route: `/citizen/reports`,
      keywords: `${rep.trackingId} ${rep.description}`,
    }));
    return [...incItems, ...repItems];
  }, [snapshot]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = [...STATIC_COMMANDS, ...dynamicItems];
    if (!q) return all.slice(0, 10);
    return all
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.section.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, dynamicItems]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 px-4 pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="AquaPulse command palette"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#34363C] bg-[#1B1C20] text-[#F4F3EF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#34363C] px-4 py-3">
          <Search className="h-4 w-4 text-[#AEAFB5]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace, incident ID, or tracking ID..."
            aria-label="Search commands and records"
            className="w-full bg-transparent text-sm text-[#F4F3EF] placeholder:text-[#AEAFB5] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close command palette"
            className="rounded p-1 text-[#AEAFB5] hover:bg-[#28292E] hover:text-[#F4F3EF]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto divide-y divide-[#34363C]/50">
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-[#AEAFB5]">
              No matching pages or records found.
            </li>
          ) : (
            filtered.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(item.route);
                  }}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-[#28292E]"
                >
                  <div>
                    <span className="text-xs font-tech uppercase tracking-wider text-[#8984D8]">
                      {item.section}
                    </span>
                    <p className="font-medium text-[#F4F3EF]">{item.label}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#AEAFB5]" aria-hidden="true" />
                </button>
              </li>
            ))
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-[#34363C] bg-[#111214] px-4 py-2 text-[11px] text-[#AEAFB5]">
          <span className="inline-flex items-center gap-1.5">
            <Command className="h-3 w-3" aria-hidden="true" /> Press Ctrl+K / Cmd+K anytime
          </span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
