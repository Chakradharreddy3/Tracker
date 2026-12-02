import { PAYMENT_METHODS } from '../../domain/constants.js';
import { Button } from '../common/Button.jsx';
import { FormField } from '../common/FormField.jsx';

export function TransactionFilters({
  filters,
  categories,
  onChange,
  onClear,
}) {
  const update = (patch) => onChange({ ...filters, ...patch });

  return (
    <div className="filter-bar" role="search" aria-label="Filter transactions">
      <FormField id="filter-search" label="Search">
        <input
          id="filter-search"
          type="search"
          className="input"
          placeholder="Description or notes…"
          value={filters.search}
          onChange={(e) => update({ search: e.target.value })}
        />
      </FormField>

      <FormField id="filter-category" label="Category">
        <select
          id="filter-category"
          className="select"
          value={filters.categoryId}
          onChange={(e) => update({ categoryId: e.target.value })}
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </FormField>

      <FormField id="filter-payment" label="Payment Method">
        <select
          id="filter-payment"
          className="select"
          value={filters.paymentMethod}
          onChange={(e) => update({ paymentMethod: e.target.value })}
        >
          <option value="">All Methods</option>
          {PAYMENT_METHODS.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>
      </FormField>

      <FormField id="filter-from" label="From Date">
        <input
          id="filter-from"
          type="date"
          className="input"
          value={filters.dateFrom}
          onChange={(e) => update({ dateFrom: e.target.value })}
        />
      </FormField>

      <FormField id="filter-to" label="To Date">
        <input
          id="filter-to"
          type="date"
          className="input"
          value={filters.dateTo}
          onChange={(e) => update({ dateTo: e.target.value })}
        />
      </FormField>

      <FormField id="filter-min" label="Min Amount (₹)">
        <input
          id="filter-min"
          type="text"
          inputMode="decimal"
          className="input"
          placeholder="0"
          value={filters.minRupees}
          onChange={(e) => update({ minRupees: e.target.value })}
        />
      </FormField>

      <FormField id="filter-max" label="Max Amount (₹)">
        <input
          id="filter-max"
          type="text"
          inputMode="decimal"
          className="input"
          placeholder="Any"
          value={filters.maxRupees}
          onChange={(e) => update({ maxRupees: e.target.value })}
        />
      </FormField>

      <FormField id="filter-sort" label="Sort By">
        <select
          id="filter-sort"
          className="select"
          value={`${filters.sortBy}_${filters.sortDir}`}
          onChange={(e) => {
            const [sortBy, sortDir] = e.target.value.split('_');
            update({ sortBy, sortDir });
          }}
        >
          <option value="date_desc">Date (Newest First)</option>
          <option value="date_asc">Date (Oldest First)</option>
          <option value="amount_desc">Amount (High to Low)</option>
          <option value="amount_asc">Amount (Low to High)</option>
        </select>
      </FormField>

      <div>
        <Button variant="secondary" onClick={onClear} style={{ width: '100%' }}>
          Clear Filters
        </Button>
      </div>
    </div>
  );
}
