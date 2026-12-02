import { useRef, useState } from 'react';
import { callDbWorker } from '../db/workerClient.js';
import { useApp } from '../context/contexts.js';
import { serializeTransactionsToCsv } from '../domain/csvExport.js';
import { formatIsoToDisplay, formatTimestampDisplay } from '../domain/dates.js';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function BackupRestorePage() {
  const { settings, setSettings, bumpDataVersion, pushToast } = useApp();
  const fileInputRef = useRef(null);

  const [isExportingDb, setIsExportingDb] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingRestore, setPendingRestore] = useState(null); // { fileName, buffer, summary }

  const handleExportDb = async () => {
    setErrorMsg('');
    setIsExportingDb(true);
    try {
      const { bytes, filename } = await callDbWorker('backup:exportDb');
      const blob = new Blob([bytes], { type: 'application/x-sqlite3' });
      triggerBlobDownload(blob, filename);

      const updated = await callDbWorker('backup:markSuccess', {
        timestampIso: new Date().toISOString(),
      });
      setSettings((prev) => ({ ...prev, lastBackupAt: updated.lastBackupAt }));
      pushToast({
        variant: 'success',
        title: 'Database Backup Exported',
        message: `Saved ${filename}.`,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to export database backup.');
    } finally {
      setIsExportingDb(false);
    }
  };

  const handleExportCsv = async () => {
    setErrorMsg('');
    setIsExportingCsv(true);
    try {
      const { transactions } = await callDbWorker('backup:exportCsv');
      const csvText = serializeTransactionsToCsv(transactions);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
      const today = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(blob, `expense-tracker-transactions-${today}.csv`);
      pushToast({
        variant: 'success',
        title: 'CSV Exported',
        message: `Exported ${transactions.length} transaction(s).`,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to export CSV.');
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsValidating(true);
    try {
      const buffer = await file.arrayBuffer();
      const validation = await callDbWorker('backup:validateFile', { buffer });
      setPendingRestore({
        fileName: file.name,
        buffer,
        summary: validation.summary,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Invalid backup file. Current data was not modified.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setIsRestoring(true);
    setErrorMsg('');
    try {
      const res = await callDbWorker('backup:restoreFile', {
        buffer: pendingRestore.buffer,
      });
      if (res.settings) {
        setSettings(res.settings);
      }
      setPendingRestore(null);
      bumpDataVersion();
      pushToast({
        variant: 'success',
        title: 'Backup Restored',
        message: 'Your database has been restored safely.',
      });
    } catch (err) {
      setPendingRestore(null);
      setErrorMsg(err?.message || 'Restore failed. Your existing data remains untouched.');
    } finally {
      setIsRestoring(false);
    }
  };

  const summary = pendingRestore?.summary;

  return (
    <>
      <PageHeader
        title="Backup & Restore"
        description="Export your full SQLite database or CSV transactions, and safely restore from a verified .db backup."
      />

      {errorMsg && <ErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Last Successful Backup</span>
          <span className="kpi-value" style={{ fontSize: 19 }}>
            {formatTimestampDisplay(settings?.lastBackupAt)}
          </span>
          <span className="kpi-meta">
            Updates only after a SQLite (.db) database backup export completes.
          </span>
        </div>
      </div>

      <div className="two-col-grid">
        <Card title="Export Data">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p className="field-hint">
              Download a complete portable SQLite database backup (<code>.db</code>) containing all
              transactions, custom categories, budgets, and settings—or export transactions as CSV
              for spreadsheets.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <Button onClick={handleExportDb} disabled={isExportingDb}>
                {isExportingDb ? 'Exporting .db…' : 'Export Database Backup (.db)'}
              </Button>
              <Button
                variant="secondary"
                onClick={handleExportCsv}
                disabled={isExportingCsv}
              >
                {isExportingCsv ? 'Exporting CSV…' : 'Export Transactions as CSV'}
              </Button>
            </div>
          </div>
        </Card>

        <Card title="Import & Restore Backup">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p className="field-hint">
              Select a previously exported <code>.db</code> backup file. Every file is verified for
              SQLite integrity, schema compatibility, and data constraints before your current data
              is replaced.
            </p>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".db,.sqlite,.sqlite3,application/x-sqlite3"
                className="sr-only"
                aria-label="Select SQLite backup file"
                onChange={handleFileSelected}
              />
              <Button
                variant="secondary"
                disabled={isValidating || isRestoring}
                onClick={() => fileInputRef.current?.click()}
              >
                {isValidating ? 'Validating Backup…' : 'Select Backup File (.db) to Restore'}
              </Button>
            </div>
            <p className="field-hint">
              <strong>Note:</strong> Local data is browser- and device-specific and never syncs
              automatically. Use <code>.db</code> Backup &amp; Restore to transfer your ledger
              between devices. CSV import is not supported.
            </p>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingRestore)}
        title="Replace Current Database?"
        message={`Restore "${pendingRestore?.fileName}"? This will permanently overwrite all current transactions, custom categories, and budgets in this browser.`}
        details={
          summary
            ? `Verified backup contains ${summary.transactionCount} transaction(s), ${summary.categoryCount} category(s), and ${summary.budgetCount} budget(s)${
                summary.earliestDate
                  ? ` (${formatIsoToDisplay(summary.earliestDate)} to ${formatIsoToDisplay(
                      summary.latestDate
                    )})`
                  : ''
              }.`
            : undefined
        }
        confirmLabel="Yes, Replace Database"
        isBusy={isRestoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </>
  );
}
