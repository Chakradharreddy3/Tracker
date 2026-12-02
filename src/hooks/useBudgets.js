import { callDbWorker } from '../db/workerClient.js';
import { useApp } from '../context/contexts.js';
import { useWorkerQuery } from './useWorkerQuery.js';

export function useBudgets(year, month) {
  const { bumpDataVersion, pushToast, notifyBudgetAlerts } = useApp();
  const { data, loading, error, reload } = useWorkerQuery(
    'budgets:getForMonth',
    { year, month },
    { periodMonth: '', overallBudget: null, categoryBudgets: [] }
  );

  const saveBudget = async (payload) => {
    const res = await callDbWorker('budgets:upsert', {
      ...payload,
      activeYear: year,
      activeMonth: month,
    });
    pushToast({
      variant: 'success',
      title: 'Budget Saved',
      message: `${res.budget.categoryName} limit updated.`,
    });
    notifyBudgetAlerts(res.triggeredAlerts);
    bumpDataVersion();
    return res.budget;
  };

  const removeBudget = async (id) => {
    const res = await callDbWorker('budgets:delete', { id });
    pushToast({
      variant: 'success',
      title: 'Budget Removed',
      message: 'The recurring budget has been removed.',
    });
    bumpDataVersion();
    return res;
  };

  return {
    periodMonth: data?.periodMonth ?? '',
    overallBudget: data?.overallBudget ?? null,
    categoryBudgets: data?.categoryBudgets ?? [],
    loading,
    error,
    reload,
    saveBudget,
    removeBudget,
  };
}
