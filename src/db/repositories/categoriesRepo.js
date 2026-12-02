import { validateCategoryName } from '../../domain/validation.js';
import { TRANSACTION_TYPES } from '../../domain/constants.js';
import { runInTransaction } from '../schema.js';

function mapCategoryRow(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    isPredefined: row.is_predefined === 1,
    createdAt: row.created_at,
  };
}

/**
 * List categories optionally filtered by transaction type.
 *
 * @param {object} db
 * @param {{ type?: 'income' | 'expense' }} [params]
 */
export function listCategories(db, params = {}) {
  const { type } = params;
  const rows = [];

  if (type && TRANSACTION_TYPES.includes(type)) {
    db.exec({
      sql: `SELECT id, name, type, is_predefined, created_at
            FROM categories
            WHERE type = ?
            ORDER BY CASE WHEN name = 'Others' THEN 1 ELSE 0 END, is_predefined DESC, name COLLATE NOCASE ASC;`,
      bind: [type],
      rowMode: 'object',
      callback: (row) => rows.push(mapCategoryRow(row)),
    });
  } else {
    db.exec({
      sql: `SELECT id, name, type, is_predefined, created_at
            FROM categories
            ORDER BY type ASC, CASE WHEN name = 'Others' THEN 1 ELSE 0 END, is_predefined DESC, name COLLATE NOCASE ASC;`,
      rowMode: 'object',
      callback: (row) => rows.push(mapCategoryRow(row)),
    });
  }

  return { items: rows };
}

/**
 * Create a new custom category.
 *
 * @param {object} db
 * @param {{ type: 'income' | 'expense', name: string }} payload
 */
export function createCategory(db, payload) {
  const type = payload?.type;
  if (!TRANSACTION_TYPES.includes(type)) {
    const err = new Error('Category type must be income or expense.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const checked = validateCategoryName(payload?.name);
  if (!checked.ok) {
    const err = new Error(checked.error);
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const existing = db.selectValue(
    'SELECT id FROM categories WHERE type = ? AND name = ? COLLATE NOCASE;',
    [type, checked.name]
  );
  if (existing) {
    const err = new Error(`A ${type} category named "${checked.name}" already exists.`);
    err.code = 'CONSTRAINT_ERROR';
    throw err;
  }

  const nowIso = new Date().toISOString();
  db.exec({
    sql: 'INSERT INTO categories (name, type, is_predefined, created_at) VALUES (?, ?, 0, ?);',
    bind: [checked.name, type, nowIso],
  });
  const id = db.selectValue('SELECT last_insert_rowid();');
  const row = db.selectObject(
    'SELECT id, name, type, is_predefined, created_at FROM categories WHERE id = ?;',
    [id]
  );
  return { category: mapCategoryRow(row) };
}

/**
 * Rename an existing custom category. Predefined categories are locked.
 *
 * @param {object} db
 * @param {{ id: number, name: string }} payload
 */
export function renameCategory(db, payload) {
  const id = Number(payload?.id);
  const checked = validateCategoryName(payload?.name);
  if (!checked.ok) {
    const err = new Error(checked.error);
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const existing = db.selectObject(
    'SELECT id, name, type, is_predefined FROM categories WHERE id = ?;',
    [id]
  );
  if (!existing) {
    const err = new Error('Category not found.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (existing.is_predefined === 1) {
    const err = new Error('Predefined categories cannot be renamed.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const collision = db.selectValue(
    'SELECT id FROM categories WHERE type = ? AND name = ? COLLATE NOCASE AND id != ?;',
    [existing.type, checked.name, id]
  );
  if (collision) {
    const err = new Error(`A ${existing.type} category named "${checked.name}" already exists.`);
    err.code = 'CONSTRAINT_ERROR';
    throw err;
  }

  db.exec({
    sql: 'UPDATE categories SET name = ? WHERE id = ? AND is_predefined = 0;',
    bind: [checked.name, id],
  });
  const updated = db.selectObject(
    'SELECT id, name, type, is_predefined, created_at FROM categories WHERE id = ?;',
    [id]
  );
  return { category: mapCategoryRow(updated) };
}

/**
 * Delete a custom category and reassign its transactions to predefined "Others".
 *
 * @param {object} db
 * @param {{ id: number }} payload
 */
export function deleteCategory(db, payload) {
  const id = Number(payload?.id);
  const existing = db.selectObject(
    'SELECT id, name, type, is_predefined FROM categories WHERE id = ?;',
    [id]
  );
  if (!existing) {
    const err = new Error('Category not found.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (existing.is_predefined === 1) {
    const err = new Error('Predefined categories cannot be deleted.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  return runInTransaction(db, () => {
    const othersId = db.selectValue(
      "SELECT id FROM categories WHERE type = ? AND name = 'Others' AND is_predefined = 1;",
      [existing.type]
    );
    if (!othersId) {
      throw new Error(`Fallback "Others" category missing for ${existing.type}.`);
    }

    const nowIso = new Date().toISOString();
    const txCount =
      db.selectValue('SELECT COUNT(*) FROM transactions WHERE category_id = ?;', [id]) ?? 0;

    if (txCount > 0) {
      db.exec({
        sql: 'UPDATE transactions SET category_id = ?, updated_at = ? WHERE category_id = ?;',
        bind: [othersId, nowIso, id],
      });
    }

    db.exec({
      sql: 'DELETE FROM categories WHERE id = ? AND is_predefined = 0;',
      bind: [id],
    });

    return { deletedId: id, reassignedCount: txCount };
  });
}
