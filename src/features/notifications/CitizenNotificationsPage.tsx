import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  ExternalLink,
  Save,
  Shield,
  UserCheck,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { containsSensitiveIdentityPattern, sanitizePlainText } from '@/domain/schemas';

export const CitizenNotificationsPage: React.FC = () => {
  const {
    user,
    snapshot,
    theme,
    signInDemo,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const navigate = useNavigate();

  const isDark = theme === 'dark';
  const isSignedIn = Boolean(user && user.role !== 'guest');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const surfaceCard = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const subtleCard = isDark
    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#E9E8E4] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const accentText = isDark ? 'text-[#8984D8]' : 'text-[#514AA6]';

  const notifications = useMemo(() => {
    if (!snapshot || !user) return [];
    return snapshot.notifications
      .filter((n) => n.recipientId === user.id)
      .filter((n) => (unreadOnly ? !n.read : true))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [snapshot, user, unreadOnly]);

  const unreadCount = useMemo(() => {
    if (!snapshot || !user) return 0;
    return snapshot.notifications.filter((n) => n.recipientId === user.id && !n.read).length;
  }, [snapshot, user]);

  const handleOpenNotification = async (id: string, targetRoute: string, isRead: boolean) => {
    if (!isRead) {
      await markNotificationRead(id);
    }
    navigate(targetRoute);
  };

  return (
    <WorkspaceShell
      mode="citizen"
      title="Notifications"
      subtitle="Durable inbox for report status changes, corroborations, and notices"
    >
      <div className="space-y-6">
        {!isSignedIn ? (
          <section className={`rounded-2xl border p-6 space-y-4 ${surfaceCard}`}>
            <div className="flex items-start gap-3">
              <UserCheck className={`h-5 w-5 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
              <div>
                <h2 className="font-editorial text-lg font-medium">
                  Sign in to view account notifications
                </h2>
                <p className={`text-sm mt-1 ${mutedText}`}>
                  Each demonstration account receives its own durable status updates in local
                  IndexedDB.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-a')}
                className="rounded-xl bg-[#514AA6] px-4 py-2 text-xs font-medium text-white ap-press"
              >
                Use Citizen A
              </button>
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-b')}
                className={`rounded-xl border px-4 py-2 text-xs font-medium ap-press ${
                  isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                }`}
              >
                Use Citizen B
              </button>
            </div>
          </section>
        ) : (
          <>
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surfaceCard}`}>
              <div className="flex items-center gap-3">
                <Bell className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
                <span className="text-sm font-medium">
                  {unreadCount} unread notification(s)
                </span>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer ml-2">
                  <input
                    type="checkbox"
                    checked={unreadOnly}
                    onChange={(e) => setUnreadOnly(e.target.checked)}
                    className="h-4 w-4 accent-[#514AA6]"
                  />
                  <span>Unread only</span>
                </label>
              </div>

              <button
                type="button"
                disabled={unreadCount === 0}
                onClick={() => void markAllNotificationsRead()}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-medium disabled:opacity-40 ap-press ${
                  isDark ? 'border-[#34363C] hover:bg-[#28292E]' : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                }`}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            </div>

            {notifications.length === 0 ? (
              <div className={`rounded-2xl border p-8 text-center space-y-2 ${surfaceCard}`}>
                <p className="font-editorial text-lg font-medium">
                  {unreadOnly ? 'No unread notifications' : 'Your inbox is empty'}
                </p>
                <p className={`text-xs ${mutedText}`}>
                  Report updates and administrator review notices for {user?.accountLabel} appear
                  here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((notif) => (
                  <article
                    key={notif.id}
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      notif.read
                        ? surfaceCard
                        : isDark
                          ? 'border-[#8984D8]/60 bg-[#28292E] text-[#F4F3EF]'
                          : 'border-[#514AA6]/50 bg-[#FFFFFF] text-[#17181B]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {!notif.read && (
                          <span
                            aria-label="Unread"
                            className="h-2 w-2 rounded-full bg-[#514AA6] dark:bg-[#8984D8]"
                          />
                        )}
                        <h3 className="text-sm font-medium">{notif.title}</h3>
                        <span className={`rounded-full border px-2 py-0.5 font-tech text-[10px] uppercase ${subtleCard}`}>
                          {notif.eventType.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className={`text-xs leading-relaxed ${mutedText}`}>{notif.message}</p>
                      <p className={`font-tech text-[11px] ${mutedText}`}>
                        {new Date(notif.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!notif.read && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(notif.id)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                            isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                          }`}
                        >
                          Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void handleOpenNotification(
                            notif.id,
                            notif.targetRoute,
                            notif.read
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#514AA6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#433C91] ap-press"
                      >
                        Open
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </WorkspaceShell>
  );
};

export const CitizenSettingsPage: React.FC = () => {
  const { user, snapshot, theme, signInDemo, updateProfile } = useApp();
  const isDark = theme === 'dark';
  const isSignedIn = Boolean(user && user.role !== 'guest');

  const [alias, setAlias] = useState(user?.alias ?? '');
  const [localityId, setLocalityId] = useState(user?.localityId ?? 'loc-vijay-nagar');
  const [zoneId, setZoneId] = useState(user?.zoneId ?? 'zone-vijay-nagar-a');
  const [consent, setConsent] = useState(user?.consentLocalityAttestation ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setAlias(user.alias);
      setLocalityId(user.localityId);
      setZoneId(user.zoneId);
      setConsent(user.consentLocalityAttestation);
    }
  }, [user]);

  const zonesForLocality = useMemo(
    () => snapshot?.microZones.filter((z) => z.localityId === localityId) ?? [],
    [snapshot, localityId]
  );

  const surfaceCard = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const subtleCard = isDark
    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#E9E8E4] text-[#17181B]';
  const inputClass = isDark
    ? 'border-[#34363C] bg-[#111214] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const accentText = isDark ? 'text-[#8984D8]' : 'text-[#514AA6]';

  const handleLocalityChange = (nextLocId: string) => {
    setLocalityId(nextLocId);
    const nextZones = snapshot?.microZones.filter((z) => z.localityId === nextLocId) ?? [];
    setZoneId(nextZones[0]?.id ?? '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAlias = sanitizePlainText(alias);
    if (cleanAlias.length < 2) {
      setError('Display alias must be at least 2 characters.');
      return;
    }
    if (containsSensitiveIdentityPattern(cleanAlias)) {
      setError('Do not enter 12-digit Aadhaar-like numbers in your display alias.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await updateProfile({
        alias: cleanAlias,
        localityId,
        zoneId,
        consentLocalityAttestation: consent,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceShell
      mode="citizen"
      title="Citizen Settings & Privacy"
      subtitle="Manage your demonstration alias, home locality preference, and privacy controls"
    >
      <div className="space-y-6">
        {!isSignedIn ? (
          <section className={`rounded-2xl border p-6 space-y-4 ${surfaceCard}`}>
            <div className="flex items-start gap-3">
              <UserCheck className={`h-5 w-5 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
              <div>
                <h2 className="font-editorial text-lg font-medium">
                  Sign in to configure a demonstration profile
                </h2>
                <p className={`text-sm mt-1 ${mutedText}`}>
                  Choose Citizen A or Citizen B to edit profile settings and home locality.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-a')}
                className="rounded-xl bg-[#514AA6] px-4 py-2 text-xs font-medium text-white ap-press"
              >
                Use Citizen A
              </button>
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-b')}
                className={`rounded-xl border px-4 py-2 text-xs font-medium ap-press ${
                  isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                }`}
              >
                Use Citizen B
              </button>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => void handleSave(e)}
              className={`lg:col-span-7 rounded-2xl border p-6 space-y-5 ${surfaceCard}`}
            >
              <h2 className="font-editorial text-lg font-medium">Profile &amp; Locality Preferences</h2>

              <div>
                <label htmlFor="settings-alias" className="block text-xs font-medium mb-1.5">
                  Public Display Alias
                </label>
                <input
                  id="settings-alias"
                  type="text"
                  maxLength={60}
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                />
                <p className={`mt-1 text-[11px] ${mutedText}`}>
                  Displayed on your reports and community posts instead of personal legal identity.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="settings-locality" className="block text-xs font-medium mb-1.5">
                    Preferred Locality
                  </label>
                  <select
                    id="settings-locality"
                    value={localityId}
                    onChange={(e) => handleLocalityChange(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                  >
                    {(snapshot?.localities ?? []).map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.postalCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="settings-zone" className="block text-xs font-medium mb-1.5">
                    Preferred Micro-Zone
                  </label>
                  <select
                    id="settings-zone"
                    value={zoneId}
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

              <label className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer text-xs ${subtleCard}`}>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#514AA6]"
                />
                <span>
                  <strong>Locality Attestation Consent:</strong> I attest that submitted
                  observations reflect my coarse micro-zone experience without uploading
                  government identity documents or exact home GPS coordinates.
                </span>
              </label>

              {error && (
                <p className="flex items-center gap-1.5 text-xs text-[#E06D6D]">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  {error}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#514AA6] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#433C91] disabled:opacity-50 ap-press"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {saving ? 'Saving…' : 'Save Settings'}
                </button>
              </div>
            </form>

            <aside className="lg:col-span-5 space-y-4">
              <section className={`rounded-2xl border p-5 space-y-3 ${surfaceCard}`}>
                <div className="flex items-center gap-2">
                  <Shield className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
                  <h2 className="font-editorial text-base font-medium">Privacy Summary</h2>
                </div>
                <ul className={`space-y-2 text-xs leading-relaxed ${mutedText}`}>
                  <li>
                    • <strong>Zero Aadhaar / Govt ID Collection:</strong> Identity document
                    uploads and 12-digit ID numbers are blocked by schema and file validators.
                  </li>
                  <li>
                    • <strong>Coarse Micro-Zone Only:</strong> Reports attach to synthetic
                    micro-zones rather than residential street addresses or GPS pins.
                  </li>
                  <li>
                    • <strong>Local EXIF Stripping:</strong> Uploaded images are re-encoded via
                    HTML5 canvas to remove embedded camera/GPS metadata before storage.
                  </li>
                  <li>
                    • <strong>Browser-Local Persistence:</strong> Demonstration records persist
                    only inside your browser&apos;s IndexedDB.
                  </li>
                </ul>
              </section>

              <section className={`rounded-2xl border p-5 space-y-3 text-xs ${surfaceCard}`}>
                <h2 className="font-editorial text-base font-medium">
                  Demonstration Account Info
                </h2>
                <dl className={`space-y-2 rounded-xl border p-3.5 ${subtleCard}`}>
                  <div className="flex justify-between gap-2">
                    <dt className={mutedText}>Account Label</dt>
                    <dd className="font-medium">{user?.accountLabel}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={mutedText}>Profile ID</dt>
                    <dd className="font-tech">{user?.id}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={mutedText}>Role</dt>
                    <dd className="font-tech uppercase">{user?.role}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={mutedText}>Demo Flag</dt>
                    <dd className="font-tech">
                      {user?.isDemoAccount ? 'isDemoAccount = true' : 'false'}
                    </dd>
                  </div>
                </dl>
                <Link
                  to="/demo"
                  className={`inline-block font-medium underline underline-offset-4 ${accentText}`}
                >
                  Switch demonstration account
                </Link>
              </section>
            </aside>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
};
