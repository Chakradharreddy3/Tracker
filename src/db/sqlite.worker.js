import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { DB_PATH } from '../domain/constants.js';
import { validateBackupBuffer } from './backupValidator.js';
import { ensureSchema } from './schema.js';
import { getAnalyticsReport } from './repositories/analyticsRepo.js';
import {
  deleteBudget,
  getBudgetsForMonth,
  upsertBudget,
} from './repositories/budgetsRepo.js';
import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from './repositories/categoriesRepo.js';
import {
  getSettings,
  markBackupSuccess,
  updateTheme,
} from './repositories/settingsRepo.js';
import {
  createTransaction,
  deleteTransaction,
  getDashboardSummary,
  listTransactions,
  updateTransaction,
} from './repositories/transactionsRepo.js';

let sqlite3 = null;
let poolUtil = null;
let db = null;

function mapError(err) {
  if (err?.code) {
    return {
      code: err.code,
      message: err.message || 'Operation failed.',
      details: err.details || undefined,
    };
  }

  const msg = String(err?.message || err || 'Unknown database error');
  const lower = msg.toLowerCase();

  if (err?.name === 'QuotaExceededError' || lower.includes('quota')) {
    return {
      code: 'STORAGE_QUOTA_EXCEEDED',
      message: 'Browser storage quota exceeded. Export a backup and free local space.',
      details: msg,
    };
  }

  if (
    lower.includes('sqlite_busy') ||
    lower.includes('nomodificationallowederror') ||
    lower.includes('access handle') ||
    lower.includes('createSyncAccessHandle'.toLowerCase())
  ) {
    return {
      code: 'TAB_LOCK_CONFLICT',
      message: 'Database is currently open in another browser tab or locked by the browser.',
      details: msg,
    };
  }

  if (lower.includes('constraint') || lower.includes('unique') || lower.includes('abort')) {
    return {
      code: 'CONSTRAINT_ERROR',
      message: msg,
    };
  }

  return {
    code: 'INTERNAL_DB_ERROR',
    message: msg,
  };
}

function makeCodedError(code, message, details) {
  const err = new Error(message);
  err.code = code;
  if (details) err.details = details;
  return err;
}

function openPoolDatabase() {
  const instance = new poolUtil.OpfsSAHPoolDb(DB_PATH);
  instance.exec('PRAGMA foreign_keys = ON;');
  return instance;
}

async function initDatabase() {
  if (db) {
    return {
      schemaVersion: db.selectValue('PRAGMA user_version;'),
      settings: getSettings(db),
    };
  }

  if (!self.isSecureContext) {
    throw makeCodedError(
      'OPFS_UNSUPPORTED',
      'Local persistent storage requires a secure context (HTTPS or localhost).'
    );
  }

  if (!self.navigator?.storage?.getDirectory) {
    throw makeCodedError(
      'OPFS_UNSUPPORTED',
      'This browser does not support Origin Private File System (OPFS) storage.'
    );
  }

  try {
    await self.navigator.storage.getDirectory();
  } catch (err) {
    throw makeCodedError(
      'PRIVATE_BROWSING_RESTRICTED',
      'Browser storage is disabled (for example in Private Browsing mode). Open this app in a standard browser window to persist data.',
      err?.message
    );
  }

  try {
    sqlite3 = await sqlite3InitModule({
      print: () => {},
      printErr: () => {},
    });
  } catch (err) {
    throw makeCodedError(
      'WASM_LOAD_FAILED',
      'Failed to load the SQLite WebAssembly engine.',
      err?.message
    );
  }

  try {
    poolUtil = await sqlite3.installOpfsSAHPoolVfs({});
  } catch (err) {
    const msg = String(err?.message || err);
    if (err?.name === 'NoModificationAllowedError' || msg.includes('AccessHandle')) {
      throw makeCodedError(
        'TAB_LOCK_CONFLICT',
        'Expense Tracker is already open in another tab using this browser profile.',
        msg
      );
    }
    if (err?.name === 'SecurityError') {
      throw makeCodedError(
        'PRIVATE_BROWSING_RESTRICTED',
        'OPFS synchronous storage is blocked in this browsing session.',
        msg
      );
    }
    throw makeCodedError(
      'OPFS_UNSUPPORTED',
      'Failed to initialize OPFS persistent database storage.',
      msg
    );
  }

  db = openPoolDatabase();
  const schemaVersion = ensureSchema(db);
  const settings = getSettings(db);

  return { schemaVersion, settings };
}

function requireDb() {
  if (!db) {
    throw makeCodedError('INTERNAL_DB_ERROR', 'Database is not initialized.');
  }
  return db;
}

function exportDatabaseBytes() {
  requireDb();
  try {
    db.close();
    db = null;
    const rawBytes = poolUtil.exportFile(DB_PATH);
    // Copy into an independent Uint8Array safe for postMessage transfer.
    const copy = new Uint8Array(rawBytes.byteLength);
    copy.set(rawBytes);

    const today = new Date().toISOString().slice(0, 10);
    return {
      bytes: copy,
      filename: `expense-tracker-backup-${today}.db`,
    };
  } finally {
    if (!db) {
      db = openPoolDatabase();
    }
  }
}

async function restoreDatabaseFromBuffer(buffer) {
  requireDb();
  const candidateBytes = new Uint8Array(buffer);
  // Validate BEFORE touching live OPFS database.
  validateBackupBuffer(sqlite3, candidateBytes);

  let rollbackBytes = null;
  try {
    db.close();
    db = null;
    const currentRaw = poolUtil.exportFile(DB_PATH);
    rollbackBytes = new Uint8Array(currentRaw.byteLength);
    rollbackBytes.set(currentRaw);

    await poolUtil.importDb(DB_PATH, candidateBytes);
    db = openPoolDatabase();
    ensureSchema(db);
    const settings = getSettings(db);
    return { restored: true, settings };
  } catch (err) {
    if (db) {
      try {
        db.close();
      } catch {
        // Ignore cleanup failure.
      }
      db = null;
    }
    if (rollbackBytes) {
      try {
        await poolUtil.importDb(DB_PATH, rollbackBytes);
        db = openPoolDatabase();
        ensureSchema(db);
      } catch {
        // If even rollback fails, report fatal error clearly.
      }
    }
    throw makeCodedError(
      'RESTORE_FAILED_ROLLED_BACK',
      'Restore failed and your previous data has been preserved.',
      err?.message
    );
  }
}

async function handleAction(action, payload) {
  switch (action) {
    case 'db:init':
      return initDatabase();
    case 'dashboard:getSummary':
      return getDashboardSummary(requireDb(), payload);
    case 'transactions:list':
      return listTransactions(requireDb(), payload);
    case 'transactions:create':
      return createTransaction(requireDb(), payload);
    case 'transactions:update':
      return updateTransaction(requireDb(), payload);
    case 'transactions:delete':
      return deleteTransaction(requireDb(), payload);
    case 'categories:list':
      return listCategories(requireDb(), payload);
    case 'categories:create':
      return createCategory(requireDb(), payload);
    case 'categories:rename':
      return renameCategory(requireDb(), payload);
    case 'categories:delete':
      return deleteCategory(requireDb(), payload);
    case 'analytics:getReport':
      return getAnalyticsReport(requireDb(), payload);
    case 'budgets:getForMonth':
      return getBudgetsForMonth(requireDb(), payload);
    case 'budgets:upsert':
      return upsertBudget(requireDb(), payload);
    case 'budgets:delete':
      return deleteBudget(requireDb(), payload);
    case 'settings:get':
      return getSettings(requireDb());
    case 'settings:updateTheme':
      return updateTheme(requireDb(), payload);
    case 'backup:exportDb':
      return exportDatabaseBytes();
    case 'backup:markSuccess':
      return markBackupSuccess(requireDb(), payload);
    case 'backup:exportCsv':
      return { transactions: listTransactions(requireDb(), { sortBy: 'date', sortDir: 'desc' }).items };
    case 'backup:validateFile':
      requireDb();
      return validateBackupBuffer(sqlite3, payload?.buffer);
    case 'backup:restoreFile':
      return restoreDatabaseFromBuffer(payload?.buffer);
    default:
      throw makeCodedError('INTERNAL_DB_ERROR', `Unknown worker action: ${action}`);
  }
}

self.onmessage = async (event) => {
  const { requestId, action, payload } = event.data ?? {};
  try {
    const data = await handleAction(action, payload);
    if (action === 'backup:exportDb' && data?.bytes instanceof Uint8Array) {
      self.postMessage(
        { requestId, ok: true, data },
        [data.bytes.buffer]
      );
      return;
    }
    self.postMessage({ requestId, ok: true, data });
  } catch (err) {
    self.postMessage({
      requestId,
      ok: false,
      error: mapError(err),
    });
  }
};
