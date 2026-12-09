import React from 'react';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentPath,
  onNavigate,
  theme,
  onToggleTheme,
}) => {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a
          href="/"
          className="site-brand"
          onClick={(e) => handleLinkClick(e, '/')}
        >
          BenchCheck
        </a>
        <nav className="site-nav" aria-label="Primary">
          <a
            href="/"
            aria-current={currentPath === '/' ? 'page' : undefined}
            onClick={(e) => handleLinkClick(e, '/')}
          >
            Compare
          </a>
          <a
            href="/about"
            aria-current={currentPath === '/about' ? 'page' : undefined}
            onClick={(e) => handleLinkClick(e, '/about')}
          >
            About and sources
          </a>
          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-pressed={theme === 'light'}
          >
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
        </nav>
      </div>
    </header>
  );
};
