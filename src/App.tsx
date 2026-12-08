import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { AppProvider } from '@/app/AppContext';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { PageTransition } from '@/components/motion/PageTransition';

// Eagerly load landing page for fast initial paint
import { LandingPage } from '@/features/landing/LandingPage';

// Route-level code splitting for secondary and specialist workspaces
const PasswordPage = lazy(() => import('@/features/auth/PasswordPage').then((m) => ({ default: m.PasswordPage })));
const AccountPage = lazy(() => import('@/features/auth/AccountPage').then((m) => ({ default: m.AccountPage })));

const ExplorePage = lazy(() =>
  import('@/features/landing/PublicPages').then((m) => ({ default: m.ExplorePage }))
);
const ResearchPage = lazy(() =>
  import('@/features/landing/PublicPages').then((m) => ({ default: m.ResearchPage }))
);
const MethodologyPage = lazy(() =>
  import('@/features/landing/PublicPages').then((m) => ({ default: m.MethodologyPage }))
);
const PrivacyPage = lazy(() =>
  import('@/features/landing/PublicPages').then((m) => ({ default: m.PrivacyPage }))
);
const AuthDemoPage = lazy(() =>
  import('@/features/landing/PublicPages').then((m) => ({ default: m.AuthDemoPage }))
);

const CopilotPage = lazy(() =>
  import('@/features/copilot/CopilotPage').then((m) => ({ default: m.CopilotPage }))
);
const ManualReportPage = lazy(() =>
  import('@/features/reports/ManualReportPage').then((m) => ({ default: m.ManualReportPage }))
);
const MyReportsPage = lazy(() =>
  import('@/features/reports/MyReportsPage').then((m) => ({ default: m.MyReportsPage }))
);
const IncidentDetailPage = lazy(() =>
  import('@/features/incidents/IncidentDetailPage').then((m) => ({ default: m.IncidentDetailPage }))
);
const CitizenLocalityPage = lazy(() =>
  import('@/features/localities/CitizenLocalityPage').then((m) => ({
    default: m.CitizenLocalityPage,
  }))
);
const WaterBudgetPage = lazy(() =>
  import('@/features/water-budget/WaterBudgetPage').then((m) => ({ default: m.WaterBudgetPage }))
);
const CitizenNotificationsPage = lazy(() =>
  import('@/features/notifications/CitizenNotificationsPage').then((m) => ({
    default: m.CitizenNotificationsPage,
  }))
);
const CitizenSettingsPage = lazy(() =>
  import('@/features/notifications/CitizenNotificationsPage').then((m) => ({
    default: m.CitizenSettingsPage,
  }))
);

const CommunityFeedPage = lazy(() =>
  import('@/features/community/CommunityFeedPage').then((m) => ({ default: m.CommunityFeedPage }))
);
const NewCommunityPostPage = lazy(() =>
  import('@/features/community/NewCommunityPostPage').then((m) => ({
    default: m.NewCommunityPostPage,
  }))
);
const CommunityPostDetailPage = lazy(() =>
  import('@/features/community/CommunityPostDetailPage').then((m) => ({
    default: m.CommunityPostDetailPage,
  }))
);

const AdminDashboardPage = lazy(() =>
  import('@/features/administration/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminLocalitiesPage = lazy(() =>
  import('@/features/administration/AdminLocalitiesPage').then((m) => ({
    default: m.AdminLocalitiesPage,
  }))
);
const AdminLocalityDetailPage = lazy(() =>
  import('@/features/administration/AdminLocalitiesPage').then((m) => ({
    default: m.AdminLocalityDetailPage,
  }))
);
const AdminIncidentsPage = lazy(() =>
  import('@/features/administration/AdminIncidentsPage').then((m) => ({
    default: m.AdminIncidentsPage,
  }))
);
const AdminVerificationPage = lazy(() =>
  import('@/features/administration/AdminVerificationPage').then((m) => ({
    default: m.AdminVerificationPage,
  }))
);
const AdminAnalyticsPage = lazy(() =>
  import('@/features/analytics/AdminAnalyticsPage').then((m) => ({
    default: m.AdminAnalyticsPage,
  }))
);
const DigitalTwinPage = lazy(() =>
  import('@/features/digital-twin/DigitalTwinPage').then((m) => ({
    default: m.DigitalTwinPage,
  }))
);
const TankerAllocationPage = lazy(() =>
  import('@/features/allocation/TankerAllocationPage').then((m) => ({
    default: m.TankerAllocationPage,
  }))
);
const DemandForecastPage = lazy(() =>
  import('@/features/forecasting/DemandForecastPage').then((m) => ({
    default: m.DemandForecastPage,
  }))
);
const AdminNotificationsPage = lazy(() =>
  import('@/features/administration/AdminGovernancePages').then((m) => ({
    default: m.AdminNotificationsPage,
  }))
);
const AdminAssignmentsPage = lazy(() =>
  import('@/features/administration/AdminGovernancePages').then((m) => ({
    default: m.AdminAssignmentsPage,
  }))
);
const AdminAuditPage = lazy(() =>
  import('@/features/administration/AdminGovernancePages').then((m) => ({
    default: m.AdminAuditPage,
  }))
);
const AdminResourcesPage = lazy(() =>
  import('@/features/administration/AdminGovernancePages').then((m) => ({
    default: m.AdminResourcesPage,
  }))
);
const AdminScenariosPage = lazy(() =>
  import('@/features/administration/AdminGovernancePages').then((m) => ({
    default: m.AdminScenariosPage,
  }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#111214] text-[#F4F3EF]">
    <div className="flex flex-col items-center gap-3">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#34363C] border-t-[#8984D8]" />
      <p className="font-tech text-xs uppercase tracking-widest text-[#AEAFB5]">
        Loading AquaPulse workspace
      </p>
    </div>
  </div>
);

const NotFoundPage: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#111214] p-6 text-[#F4F3EF]">
    <div className="w-full max-w-md rounded-2xl border border-[#34363C] bg-[#1B1C20] p-8 text-center">
      <p className="font-tech text-xs uppercase tracking-widest text-[#8984D8]">404</p>
      <h1 className="mt-2 font-editorial text-2xl font-medium">Page not found</h1>
      <p className="mt-2 text-sm text-[#AEAFB5]">
        This route is not part of the AquaPulse workspace. Return to the main interface or open the Jabalpur explorer.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="rounded-lg bg-[#F4F3EF] px-4 py-2 text-sm font-medium text-[#111214] ap-press"
        >
          Landing Page
        </Link>
        <Link
          to="/citizen/copilot"
          className="rounded-lg border border-[#34363C] px-4 py-2 text-sm font-medium text-[#F4F3EF] hover:bg-[#28292E] ap-press"
        >
          Pulse Copilot
        </Link>
      </div>
    </div>
  </div>
);

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <CommandPalette />
          <ToastViewport />
          <Suspense fallback={<RouteLoadingFallback />}>
            <PageTransition>
              <Routes>
              {/* Public Experience */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/research" element={<ResearchPage />} />
              <Route path="/methodology" element={<MethodologyPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/auth" element={<Navigate to="/sign-in" replace />} />
              <Route path="/demo" element={<AuthDemoPage />} />
              <Route path="/sign-in" element={<AccountPage />} />
              <Route path="/sign-up" element={<AccountPage />} />
              <Route path="/forgot-password" element={<PasswordPage key="forgot" />} />
              <Route path="/reset-password" element={<PasswordPage key="reset" />} />

              {/* Citizen Experience */}
              <Route path="/citizen" element={<Navigate to="/citizen/copilot" replace />} />
              <Route path="/citizen/copilot" element={<CopilotPage />} />
              <Route path="/citizen/locality" element={<CitizenLocalityPage />} />
              <Route path="/citizen/report" element={<ManualReportPage />} />
              <Route path="/citizen/reports" element={<MyReportsPage />} />
              <Route path="/citizen/incidents/:id" element={<IncidentDetailPage />} />
              <Route path="/citizen/water-budget" element={<WaterBudgetPage />} />
              <Route path="/citizen/notifications" element={<CitizenNotificationsPage />} />
              <Route path="/citizen/settings" element={<CitizenSettingsPage />} />

              {/* Community */}
              <Route path="/community" element={<CommunityFeedPage />} />
              <Route path="/community/new" element={<NewCommunityPostPage />} />
              <Route path="/community/post/:id" element={<CommunityPostDetailPage />} />

              {/* Administration & Intelligence */}
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/localities" element={<AdminLocalitiesPage />} />
              <Route path="/admin/localities/:id" element={<AdminLocalityDetailPage />} />
              <Route path="/admin/incidents" element={<AdminIncidentsPage />} />
              <Route path="/admin/verification" element={<AdminVerificationPage />} />
              <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
              <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
              <Route path="/admin/network" element={<DigitalTwinPage />} />
              <Route path="/admin/resources" element={<AdminResourcesPage />} />
              <Route path="/admin/allocation" element={<TankerAllocationPage />} />
              <Route path="/admin/forecast" element={<DemandForecastPage />} />
              <Route path="/admin/scenarios" element={<AdminScenariosPage />} />
              <Route path="/admin/assignments" element={<AdminAssignmentsPage />} />
              <Route path="/admin/audit" element={<AdminAuditPage />} />

              {/* Fallback */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            </PageTransition>
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
