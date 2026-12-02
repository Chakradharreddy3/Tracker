import { callDbWorker } from '../db/workerClient.js';
import { useApp } from '../context/contexts.js';
import { useWorkerQuery } from './useWorkerQuery.js';

export function useCategories(type) {
  const { bumpDataVersion, pushToast } = useApp();
  const { data, loading, error, reload } = useWorkerQuery(
    'categories:list',
    type ? { type } : {},
    { items: [] }
  );

  const createCategory = async (payload) => {
    const res = await callDbWorker('categories:create', payload);
    pushToast({
      variant: 'success',
      title: 'Category Created',
      message: `"${res.category.name}" added.`,
    });
    bumpDataVersion();
    return res.category;
  };

  const renameCategory = async (id, name) => {
    const res = await callDbWorker('categories:rename', { id, name });
    pushToast({
      variant: 'success',
      title: 'Category Renamed',
      message: `Updated to "${res.category.name}".`,
    });
    bumpDataVersion();
    return res.category;
  };

  const deleteCategory = async (id) => {
    const res = await callDbWorker('categories:delete', { id });
    pushToast({
      variant: 'success',
      title: 'Category Deleted',
      message:
        res.reassignedCount > 0
          ? `${res.reassignedCount} transaction(s) reassigned to Others.`
          : 'Custom category removed.',
    });
    bumpDataVersion();
    return res;
  };

  return {
    categories: data?.items ?? [],
    loading,
    error,
    reload,
    createCategory,
    renameCategory,
    deleteCategory,
  };
}
