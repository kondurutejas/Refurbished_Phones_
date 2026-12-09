import React from 'react';

interface NotFoundPageProps {
  onNavigate: (path: string) => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ onNavigate }) => {
  return (
    <main id="main-content" className="container" style={{ paddingBlock: 'var(--space-8)', maxWidth: '42rem' }}>
      <h1>Page not found</h1>
      <p style={{ color: 'var(--text-secondary)' }}>
        The requested URL does not match a page on this site. You can return to the default comparison or open the methodology and sources page.
      </p>
      <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', marginTop: 'var(--space-5)' }}>
        <a
          href="/"
          className="btn-primary"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onNavigate('/');
          }}
        >
          Open comparison
        </a>
        <a
          href="/about"
          className="btn-secondary"
          style={{ textDecoration: 'none' }}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onNavigate('/about');
          }}
        >
          About and sources
        </a>
      </div>
    </main>
  );
};
