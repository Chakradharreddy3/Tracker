import { callDbWorker } from '../db/workerClient.js';
import { useApp } from '../context/contexts.js';
import { useWorkerQuery } from './useWorkerQuery.js';

export function useTransactions(filters) {
  const { bumpDataVersion, pushToast, notifyBudgetAlerts } = useApp();
  const { data, loading, error, reload } = useWorkerQuery(
    'transactions:list',
    filters ?? {},
    { items: [] }
  );

  const createTransaction = async (payload) => {
    const res = await callDbWorker('transactions:create', payload);
    pushToast({
      variant: 'success',
      title: 'Transaction Added',
      message: `"${res.transaction.description}" saved.`,
    });
    notifyBudgetAlerts(res.triggeredAlerts);
    bumpDataVersion();
    return res.transaction;
  };

  const updateTransaction = async (payload) => {
    const res = await callDbWorker('transactions:update', payload);
    pushToast({
      variant: 'success',
      title: 'Transaction Updated',
      message: `"${res.transaction.description}" updated.`,
    });
    notifyBudgetAlerts(res.triggeredAlerts);
    bumpDataVersion();
    return res.transaction;
  };

  const deleteTransaction = async (id) => {
    const res = await callDbWorker('transactions:delete', { id });
    pushToast({
      variant: 'success',
      title: 'Transaction Deleted',
      message: 'The transaction has been removed.',
    });
    bumpDataVersion();
    return res;
  };

  return {
    transactions: data?.items ?? [],
    loading,
    error,
    reload,
    createTransaction,
    updateTransaction,
    deleteTransaction,
  };
}
