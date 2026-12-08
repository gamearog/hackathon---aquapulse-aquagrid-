import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Droplets,
  FileText,
  Home,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Network,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Truck,
  TrendingUp,
  Users,
  X,
  BarChart3,
  ClipboardCheck,
  ClipboardList,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { AquaPulseLogo } from '@/components/brand/AquaPulseLogo';
import './workspace.css';

interface NavItem {
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
}

const CITIZEN_NAV: NavItem[] = [
  { label: 'Pulse Copilot', to: '/citizen/copilot', icon: Sparkles },
  { label: 'My Locality', to: '/citizen/locality', icon: MapPin },
  { label: 'Submit Report', to: '/citizen/report', icon: FileText },
  { label: 'My Reports', to: '/citizen/reports', icon: ClipboardList },
  { label: 'Water Budget', to: '/citizen/water-budget', icon: Droplets },
  { label: 'Community', to: '/community', icon: Users },
  { label: 'Notifications', to: '/citizen/notifications', icon: Bell },
  { label: 'Settings', to: '/citizen/settings', icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Operations', to: '/admin', icon: LayoutDashboard },
  { label: 'Localities', to: '/admin/localities', icon: MapPin },
  { label: 'Incidents', to: '/admin/incidents', icon: ClipboardList },
  { label: 'Verification Queue', to: '/admin/verification', icon: ClipboardCheck },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Digital Twin', to: '/admin/network', icon: Network },
  { label: 'Tanker Allocation', to: '/admin/allocation', icon: Truck },
  { label: 'Forecasting', to: '/admin/forecast', icon: TrendingUp },
  { label: 'Resources', to: '/admin/resources', icon: Sliders },
  { label: 'Scenarios', to: '/admin/scenarios', icon: ShieldCheck },
  { label: 'Assignments', to: '/admin/assignments', icon: Users },
  { label: 'Notifications', to: '/admin/notifications', icon: Bell },
  { label: 'Audit Trail', to: '/admin/audit', icon: FileText },
];

interface WorkspaceShellProps {
  mode: 'citizen' | 'admin' | 'community';
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  mode,
  title,
  subtitle,
  children,
}) => {
  const {
    user,
    demoProfiles,
    signInDemo,
    theme,
    toggleTheme,
    unreadNotifications,
    resetDemo,
  } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const navigate = useNavigate();

  const isDark = theme === 'dark';
  const navItems =
    mode === 'admin'
      ? ADMIN_NAV
      : mode === 'community'
        ? user?.role === 'admin' || user?.role === 'coordinator'
          ? [
              ...CITIZEN_NAV.slice(0, 6),
              { label: 'Admin Console', to: '/admin', icon: LayoutDashboard },
            ]
          : CITIZEN_NAV
        : CITIZEN_NAV;

  const surfaceBg = isDark ? 'bg-[#111214] text-[#F4F3EF]' : 'bg-[#F4F3EF] text-[#17181B]';
  const sidebarBg = isDark
    ? 'bg-[#1B1C20] border-[#34363C]'
    : 'bg-[#FFFFFF] border-[#D9D9D5]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const activeLinkClass = isDark
    ? 'bg-[#28292E] text-[#F4F3EF] border-l-2 border-[#8984D8]'
    : 'bg-[#E9E8E4] text-[#17181B] border-l-2 border-[#514AA6]';
  const idleLinkClass = isDark
    ? 'text-[#AEAFB5] hover:bg-[#28292E]/60 hover:text-[#F4F3EF]'
    : 'text-[#62646C] hover:bg-[#E9E8E4]/60 hover:text-[#17181B]';

  const handleSwitchProfile = async (profileId: string) => {
    const nextUser = await signInDemo(profileId);
    setRoleMenuOpen(false);
    if (mode === 'community') return;
    if (nextUser.role === 'admin' || nextUser.role === 'coordinator') {
      navigate('/admin');
    } else {
      navigate('/citizen/copilot');
    }
  };

  return (
    <div className={`ap-workspace min-h-screen flex ${surfaceBg}`}>
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:flex w-64 shrink-0 flex-col border-r ${sidebarBg} sticky top-0 h-screen`}
        aria-label="Workspace navigation"
      >
        <div className={`flex items-center justify-between border-b px-5 py-4 ${isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'}`}>
          <Link to="/" aria-label="AquaPulse Home">
            <AquaPulseLogo variant={isDark ? 'dark' : 'light'} size="sm" />
          </Link>
          <span className="rounded-full border border-[#8984D8]/40 px-2 py-0.5 font-tech text-[10px] uppercase tracking-wider text-[#514AA6] dark:text-[#8984D8]">
            Demo
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/admin' || item.to === '/community'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive ? activeLinkClass : idleLinkClass
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          <div className={`mt-4 border-t pt-4 ${isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'}`}>
            <Link
              to="/explore"
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${idleLinkClass}`}
            >
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Jabalpur Explorer Map</span>
            </Link>
            <Link
              to="/"
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${idleLinkClass}`}
            >
              <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Editorial Home</span>
            </Link>
          </div>
        </nav>

        <div className={`border-t p-4 space-y-2 ${isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'}`}>
          <div className="text-xs">
            <p className={`font-tech uppercase tracking-wider text-[10px] ${mutedText}`}>
              Active Demonstration Role
            </p>
            <p className="mt-0.5 font-medium truncate">
              {user ? user.accountLabel : 'Guest (Read-only)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/demo"
              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-center text-xs font-medium ap-press ${
                isDark
                  ? 'border-[#34363C] hover:bg-[#28292E]'
                  : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
              }`}
            >
              Switch Role
            </Link>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              title="Reset demonstration dataset"
              aria-label="Reset demonstration dataset"
              className={`rounded-lg border p-1.5 ap-press ${
                isDark
                  ? 'border-[#34363C] hover:bg-[#28292E]'
                  : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Bar */}
        <header
          className={`sticky top-0 z-30 flex items-center justify-between border-b px-4 sm:px-6 py-3 ${
            isDark
              ? 'border-[#34363C] bg-[#111214]'
              : 'border-[#D9D9D5] bg-[#F4F3EF]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className={`lg:hidden rounded-lg border p-2 ${
                isDark ? 'border-[#34363C] bg-[#1B1C20]' : 'border-[#D9D9D5] bg-[#FFFFFF]'
              }`}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-editorial text-base sm:text-xl font-medium truncate">
                {title}
              </h1>
              {subtitle && (
                <p className={`hidden sm:block text-xs truncate ${mutedText}`}>{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Role quick-switcher dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setRoleMenuOpen((o) => !o)}
                aria-expanded={roleMenuOpen}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                  isDark
                    ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                    : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-[#8984D8]" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {user ? user.accountLabel : 'Select Demo Role'}
                </span>
                <span className="sm:hidden">Role</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {roleMenuOpen && (
                <div
                  className={`fixed inset-x-3 top-14 rounded-xl border p-1.5 shadow-xl z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-64 ${
                    isDark
                      ? 'border-[#34363C] bg-[#1B1C20]'
                      : 'border-[#D9D9D5] bg-[#FFFFFF]'
                  }`}
                >
                  <p className={`px-2.5 py-1.5 text-[11px] font-tech uppercase tracking-wider ${mutedText}`}>
                    Demo Accounts (Local Only)
                  </p>
                  {demoProfiles.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => handleSwitchProfile(prof.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        user?.id === prof.id
                          ? isDark
                            ? 'bg-[#28292E] text-[#F4F3EF]'
                            : 'bg-[#E9E8E4] text-[#17181B]'
                          : isDark
                            ? 'hover:bg-[#28292E]/60'
                            : 'hover:bg-[#E9E8E4]/60'
                      }`}
                    >
                      <div>
                        <p className="font-medium">{prof.accountLabel}</p>
                        <p className={`text-[11px] ${mutedText}`}>{prof.alias}</p>
                      </div>
                      <span className="font-tech text-[10px] uppercase text-[#514AA6] dark:text-[#8984D8]">
                        {prof.role}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link
              to={mode === 'admin' ? '/admin/notifications' : '/citizen/notifications'}
              aria-label={`Notifications (${unreadNotifications.length} unread)`}
              className={`relative rounded-lg border p-2 ap-press ${
                isDark
                  ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                  : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
              }`}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadNotifications.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#514AA6] px-1 font-tech text-[10px] font-semibold text-white">
                  {unreadNotifications.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to porcelain light theme' : 'Switch to obsidian dark theme'}
              className={`rounded-lg border p-2 ap-press ${
                isDark
                  ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                  : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
              }`}
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Demo Mode Notice Banner */}
        <div
          className={`border-b px-4 sm:px-6 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            isDark
              ? 'border-[#34363C] bg-[#1B1C20]/70 text-[#AEAFB5]'
              : 'border-[#D9D9D5] bg-[#E9E8E4]/70 text-[#62646C]'
          }`}
        >
          <span>
            Demo workspace · Reports and posts stay on this device.
          </span>
          <span className="hidden sm:inline font-tech">Ctrl+K for quick jump</span>
        </div>

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <nav aria-label="Workspace shortcuts" className="ap-dock lg:hidden">
        {(mode === 'admin'
          ? [
              { label: 'Ops', to: '/admin', icon: LayoutDashboard },
              { label: 'Queue', to: '/admin/verification', icon: ClipboardCheck },
              { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
              { label: 'Tankers', to: '/admin/allocation', icon: Truck },
            ]
          : [
              { label: 'Copilot', to: '/citizen/copilot', icon: MessageSquare },
              { label: 'Report', to: '/citizen/report', icon: FileText },
              { label: 'Locality', to: '/citizen/locality', icon: MapPin },
              { label: 'Community', to: '/community', icon: Users },
            ]).map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/admin'} className="ap-press">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className={`w-72 max-w-[85vw] h-full overflow-y-auto border-r p-4 ${sidebarBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-inherit">
              <AquaPulseLogo variant={isDark ? 'dark' : 'light'} size="sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="mt-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/admin' || item.to === '/community'}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        isActive ? activeLinkClass : idleLinkClass
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="mt-6 pt-4 border-t border-inherit space-y-2">
              <Link
                to="/demo"
                onClick={() => setDrawerOpen(false)}
                className="block w-full rounded-lg border border-inherit px-3 py-2 text-center text-xs font-medium"
              >
                Switch Demo Account
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setConfirmResetOpen(true);
                }}
                className="block w-full rounded-lg border border-inherit px-3 py-2 text-center text-xs font-medium"
              >
                Reset Demo Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmed Reset Demo Dialog */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              isDark
                ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
                : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]'
            }`}
          >
            <h2 id="reset-dialog-title" className="font-editorial text-xl font-medium">
              Reset demonstration dataset?
            </h2>
            <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
              This clears your locally created demonstration reports, posts, reviews, and
              simulations in IndexedDB and restores the isolated seed dataset.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className={`rounded-lg border px-4 py-2 text-sm font-medium ap-press ${
                  isDark ? 'border-[#34363C] hover:bg-[#28292E]' : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resetDemo();
                  setConfirmResetOpen(false);
                }}
                className="rounded-lg bg-[#B83B3B] px-4 py-2 text-sm font-medium text-white hover:bg-[#9E2F2F] ap-press"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
