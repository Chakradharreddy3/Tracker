import { isValidTheme } from '../../domain/validation.js';

/**
 * Read persisted application settings.
 *
 * @param {object} db
 * @returns {{ theme: string, lastBackupAt: string }}
 */
export function getSettings(db) {
  const map = new Map();
  db.exec({
    sql: 'SELECT key, value FROM app_settings;',
    rowMode: 'object',
    callback: (row) => map.set(row.key, row.value),
  });

  return {
    theme: map.get('theme') || 'system',
    lastBackupAt: map.get('last_backup_at') || '',
  };
}

/**
 * Persist user theme preference.
 *
 * @param {object} db
 * @param {{ theme: string }} payload
 */
export function updateTheme(db, { theme }) {
  if (!isValidTheme(theme)) {
    const err = new Error('Theme must be system, light, or dark.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const nowIso = new Date().toISOString();
  db.exec({
    sql: `INSERT INTO app_settings (key, value, updated_at)
          VALUES ('theme', ?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
    bind: [theme, nowIso],
  });

  return { theme };
}

/**
 * Record timestamp of the most recent successful .db backup export.
 *
 * @param {object} db
 * @param {{ timestampIso?: string }} [payload]
 */
export function markBackupSuccess(db, payload = {}) {
  const timestampIso = payload.timestampIso || new Date().toISOString();
  const nowIso = new Date().toISOString();

  db.exec({
    sql: `INSERT INTO app_settings (key, value, updated_at)
          VALUES ('last_backup_at', ?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
    bind: [timestampIso, nowIso],
  });

  return { lastBackupAt: timestampIso };
}
