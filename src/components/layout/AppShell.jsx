import { useState } from 'react';
import { Button } from '../common/Button.jsx';
import { Sidebar } from './Sidebar.jsx';

export function AppShell({ routes, activeRoute, onNavigate, children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        routes={routes}
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
      <div className="main-area">
        <div className="mobile-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="sidebar-logo" style={{ width: 28, height: 28, fontSize: 14 }} aria-hidden="true">
              ₹
            </div>
            <strong>Expense Tracker</strong>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-label="Toggle navigation menu"
          >
            Menu
          </Button>
        </div>
        <main className="main-content" id="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
