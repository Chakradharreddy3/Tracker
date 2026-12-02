import { Button } from './Button.jsx';

export function CompatibilityScreen({ error, onRetry }) {
  const code = error?.code || 'OPFS_UNSUPPORTED';

  const guidanceByCode = {
    TAB_LOCK_CONFLICT: {
      heading: 'Already Open in Another Tab',
      hint: 'Local OPFS database storage uses an exclusive browser-profile lock to prevent data corruption. Switch to the existing open tab, or close it and click Retry.',
    },
    PRIVATE_BROWSING_RESTRICTED: {
      heading: 'Local Storage Restricted in This Session',
      hint: 'Private/Incognito browsing in some browsers blocks persistent OPFS storage. Open this application in a standard browser window so your financial records are saved safely.',
    },
    OPFS_UNSUPPORTED: {
      heading: 'Browser Storage Compatibility Issue',
      hint: 'This application requires a modern browser (Chrome 102+, Edge 102+, Firefox 111+, or Safari 15.2+) over HTTPS or localhost with Origin Private File System (OPFS) support.',
    },
    WASM_LOAD_FAILED: {
      heading: 'Unable to Load Database Engine',
      hint: 'The local SQLite WebAssembly engine could not initialize. Check your connection for initial asset load or reload the page.',
    },
  };

  const copy = guidanceByCode[code] ?? guidanceByCode.OPFS_UNSUPPORTED;

  return (
    <main className="compat-screen" role="main">
      <h1>{copy.heading}</h1>
      <p style={{ color: 'var(--text-primary)' }}>{error?.message}</p>
      <p>{copy.hint}</p>
      {error?.details && (
        <p className="field-hint">Diagnostic detail: {error.details}</p>
      )}
      <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
        <Button onClick={onRetry}>Retry</Button>
      </div>
    </main>
  );
}
