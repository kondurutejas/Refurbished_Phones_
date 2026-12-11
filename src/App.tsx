import React, { useCallback, useEffect, useState } from 'react';
import phonesData from './data/phones.json';
import { CatalogSchema, type PhoneRecord } from './data/schema';
import { getDistinctCatalogPair } from './lib/grade';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ScrollStoryContainer } from './components/ScrollStoryContainer';
import { ComparisonTool } from './components/ComparisonTool';
import { RefurbAdvisor } from './components/RefurbAdvisor';
import { AboutPage } from './pages/AboutPage';
import { NotFoundPage } from './pages/NotFoundPage';

const catalog: PhoneRecord[] = CatalogSchema.parse(phonesData);

const THEME_STORAGE_KEY = 'benchcheck-theme';

function readInitialTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // localStorage may be unavailable in restricted contexts
  }
  return 'dark';
}

function parseRoute(pathname: string): '/' | '/about' | '404' {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return '/';
  if (clean === '/about') return '/about';
  return '404';
}

export const App: React.FC = () => {
  const [theme, setTheme] = useState<'dark' | 'light'>(readInitialTheme);
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [search, setSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
      setSearch(window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((target: string) => {
    const [pathPart, hashPart] = target.split('#');
    const nextPath = pathPart || '/';
    window.history.pushState({}, '', target);
    setPathname(nextPath);
    setSearch('');
    if (hashPart) {
      setTimeout(() => {
        document.getElementById(hashPart)?.scrollIntoView();
      }, 50);
    } else {
      window.scrollTo({ top: 0 });
    }
  }, []);

  const params = new URLSearchParams(search);
  const { phoneA, phoneB, hadInvalidId } = getDistinctCatalogPair(
    catalog,
    params.get('a'),
    params.get('b')
  );

  const updatePairInUrl = (nextA: string, nextB: string) => {
    const nextParams = new URLSearchParams();
    nextParams.set('a', nextA);
    nextParams.set('b', nextB);
    const nextSearch = `?${nextParams.toString()}`;
    window.history.replaceState({}, '', `/${nextSearch}`);
    setSearch(nextSearch);
  };

  const handleSelectA = (id: string) => {
    if (id === phoneB.id) return;
    updatePairInUrl(id, phoneB.id);
  };

  const handleSelectB = (id: string) => {
    if (id === phoneA.id) return;
    updatePairInUrl(phoneA.id, id);
  };

  const handleResetDefault = () => {
    updatePairInUrl(catalog[0].id, catalog[1]?.id ?? catalog[0].id);
  };

  const route = parseRoute(pathname);

  return (
    <>
      <a
        href={route === '/' ? '#refurb-advisor' : '#main-content'}
        className="skip-link"
      >
        {route === '/' ? 'Skip to comparison tool' : 'Skip to main content'}
      </a>

      <Header
        currentPath={route}
        onNavigate={navigate}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      {route === '/' && (
        <main id="main-content">
          <ScrollStoryContainer phones={catalog} />
          <RefurbAdvisor />
          <ComparisonTool
            phones={catalog}
            phoneA={phoneA}
            phoneB={phoneB}
            hadInvalidId={hadInvalidId}
            onSelectA={handleSelectA}
            onSelectB={handleSelectB}
            onResetDefault={handleResetDefault}
            onNavigate={navigate}
          />
        </main>
      )}

      {route === '/about' && <AboutPage onNavigate={navigate} />}
      {route === '404' && <NotFoundPage onNavigate={navigate} />}

      <Footer onNavigate={navigate} />
    </>
  );
};

export default App;
