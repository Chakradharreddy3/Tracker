import { Card } from '../components/common/Card.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { useApp, useTheme } from '../context/contexts.js';
import { formatTimestampDisplay } from '../domain/dates.js';

export function SettingsPage({ onNavigate }) {
  const { themePreference, resolvedTheme, setTheme } = useTheme();
  const { settings } = useApp();

  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage appearance preferences and review local data ownership details."
      />

      <Card title="Appearance">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="field-hint">
            Choose Light or Dark theme, or follow your operating system preference (currently{' '}
            <strong>{resolvedTheme}</strong>). Your choice is saved locally across sessions.
          </p>
          <div className="segmented-group" role="group" aria-label="Theme selection">
            {[
              { id: 'system', label: 'System Default' },
              { id: 'light', label: 'Light' },
              { id: 'dark', label: 'Dark' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-btn ${
                  themePreference === opt.id ? 'is-active' : ''
                }`.trim()}
                aria-pressed={themePreference === opt.id}
                onClick={() => setTheme(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="two-col-grid">
        <Card title="Application Information">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
            <div>
              <strong>Application:</strong> Personal Expense Tracker
            </div>
            <div>
              <strong>Currency &amp; Locale:</strong> Indian Rupee (₹ / INR) · Indian numbering
            </div>
            <div>
              <strong>Financial Year:</strong> January – December · Displayed as DD-MM-YYYY
            </div>
            <div>
              <strong>Monetary Precision:</strong> Stored strictly as integer paise (1 INR = 100 paise)
            </div>
            <div>
              <strong>Last Successful Backup:</strong>{' '}
              {formatTimestampDisplay(settings?.lastBackupAt)}
            </div>
          </div>
        </Card>

        <Card title="Data Management & Privacy">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
            <p>
              <strong>Local-Only Personal Data:</strong> All transactions, custom categories,
              budgets, and preferences are stored exclusively inside this browser profile on your
              device. No data is sent to any external server or cloud service.
            </p>
            <p>
              <strong>Browser Profile Access Notice:</strong> There is no login or PIN lock. Anyone
              who can open this browser profile on this device can view or modify your financial
              records.
            </p>
            <p>
              <strong>No Automatic Sync:</strong> Opening this site from another browser or device
              starts an independent empty ledger. To move or safeguard your records, export a{' '}
              <code>.db</code> backup from{' '}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '0 4px', textDecoration: 'underline' }}
                onClick={() => onNavigate('backup')}
              >
                Backup &amp; Restore
              </button>
              .
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
