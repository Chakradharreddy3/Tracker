import { useEffect, useState } from 'react';

export const ROUTES = Object.freeze([
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard' },
  { id: 'income', path: '/income', label: 'Income' },
  { id: 'expenses', path: '/expenses', label: 'Expenses' },
  { id: 'analytics', path: '/analytics', label: 'Analytics' },
  { id: 'budgets', path: '/budgets', label: 'Budgets' },
  { id: 'backup', path: '/backup', label: 'Backup & Restore' },
  { id: 'settings', path: '/settings', label: 'Settings' },
]);

function resolveRouteFromHash() {
  const hash = window.location.hash.replace(/^#/, '');
  const found = ROUTES.find((r) => r.path === hash);
  return found ? found.id : 'dashboard';
}

/**
 * Lightweight zero-dependency hash router across the 7 top-level views.
 */
export function useRouter() {
  const [activeRoute, setActiveRoute] = useState(resolveRouteFromHash);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/dashboard');
    }
    const onHashChange = () => {
      setActiveRoute(resolveRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (routeId) => {
    const target = ROUTES.find((r) => r.id === routeId) ?? ROUTES[0];
    const nextHash = `#${target.path}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setActiveRoute(target.id);
  };

  return { activeRoute, navigate, routes: ROUTES };
}
