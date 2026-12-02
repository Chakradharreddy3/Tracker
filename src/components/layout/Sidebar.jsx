export function Sidebar({ routes, activeRoute, onNavigate, isOpen, onClose }) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'is-open' : ''}`.trim()}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`sidebar ${isOpen ? 'is-open' : ''}`.trim()}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <div className="sidebar-logo" aria-hidden="true">
            ₹
          </div>
          <div>
            <div className="sidebar-title">Expense Tracker</div>
            <div className="sidebar-subtitle">Local Personal Ledger</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {routes.map((route) => {
            const isActive = route.id === activeRoute;
            return (
              <button
                key={route.id}
                type="button"
                className={`nav-item ${isActive ? 'is-active' : ''}`.trim()}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onNavigate(route.id);
                  onClose();
                }}
              >
                <span>{route.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          100% local in this browser profile. No cloud sync.
        </div>
      </aside>
    </>
  );
}
