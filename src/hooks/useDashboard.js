import { useWorkerQuery } from './useWorkerQuery.js';

export function useDashboard(year, month) {
  const { data, loading, error, reload } = useWorkerQuery(
    'dashboard:getSummary',
    { year, month },
    null
  );
  return { summary: data, loading, error, reload };
}
