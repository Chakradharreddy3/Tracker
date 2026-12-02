import { validateDateRange } from '../domain/dates.js';
import { useWorkerQuery } from './useWorkerQuery.js';

export function useAnalytics(dateFrom, dateTo, comparisonYear, comparisonMonth) {
  const rangeCheck = validateDateRange(dateFrom, dateTo);
  const { data, loading, error, reload } = useWorkerQuery(
    'analytics:getReport',
    { dateFrom, dateTo, comparisonYear, comparisonMonth },
    null,
    {
      skip: !rangeCheck.ok,
      validationError: rangeCheck.ok ? '' : rangeCheck.error,
    }
  );
  return { report: data, loading, error, reload };
}
