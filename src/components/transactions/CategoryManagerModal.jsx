import { useState } from 'react';
import { validateCategoryName } from '../../domain/validation.js';
import { useCategories } from '../../hooks/useCategories.js';
import { Button } from '../common/Button.jsx';
import { ConfirmDialog } from '../common/ConfirmDialog.jsx';
import { ErrorBanner } from '../common/ErrorBanner.jsx';
import { FormField } from '../common/FormField.jsx';
import { Modal } from '../common/Modal.jsx';

export function CategoryManagerModal({ isOpen, type, onClose }) {
  const { categories, createCategory, renameCategory, deleteCategory } = useCategories(type);

  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  const label = type === 'income' ? 'Income' : 'Expense';

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    const checked = validateCategoryName(newName);
    if (!checked.ok) {
      setFormError(checked.error);
      return;
    }
    setIsBusy(true);
    try {
      await createCategory({ type, name: checked.name });
      setNewName('');
    } catch (err) {
      setFormError(err?.message || 'Unable to create category.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRenameSave = async (id) => {
    setFormError('');
    const checked = validateCategoryName(editingName);
    if (!checked.ok) {
      setFormError(checked.error);
      return;
    }
    setIsBusy(true);
    try {
      await renameCategory(id, checked.name);
      setEditingId(null);
      setEditingName('');
    } catch (err) {
      setFormError(err?.message || 'Unable to rename category.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsBusy(true);
    setFormError('');
    try {
      await deleteCategory(pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      setFormError(err?.message || 'Unable to delete category.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        title={`Manage ${label} Categories`}
        onClose={onClose}
        footer={
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        }
      >
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <FormField id="new-cat-name" label={`New Custom ${label} Category`}>
              <input
                id="new-cat-name"
                type="text"
                maxLength={50}
                placeholder={`e.g. ${type === 'income' ? 'Dividends' : 'Pet Care'}`}
                className="input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </FormField>
          </div>
          <Button type="submit" disabled={isBusy}>
            Add
          </Button>
        </form>

        {formError && (
          <div style={{ marginTop: 10 }}>
            <ErrorBanner message={formError} onDismiss={() => setFormError('')} />
          </div>
        )}

        <div className="category-chip-list" style={{ marginTop: 14 }}>
          {categories.map((cat) => (
            <div key={cat.id} className="category-chip-row">
              {editingId === cat.id ? (
                <div style={{ display: 'flex', gap: 6, flex: 1 }}>
                  <input
                    type="text"
                    className="input"
                    aria-label="Edit category name"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                  />
                  <Button
                    size="sm"
                    onClick={() => handleRenameSave(cat.id)}
                    disabled={isBusy}
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditingId(null);
                      setEditingName('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>{cat.name}</span>
                    {cat.isPredefined && <span className="badge badge-neutral">Predefined</span>}
                  </div>
                  {!cat.isPredefined && (
                    <div className="row-actions">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditingId(cat.id);
                          setEditingName(cat.name);
                        }}
                      >
                        Rename
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setPendingDelete(cat)}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete Custom Category"
        message={`Delete "${pendingDelete?.name}"?`}
        details="Any existing transactions under this category will be reassigned to Others, and any budget for this category will be removed."
        confirmLabel="Delete Category"
        isBusy={isBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
