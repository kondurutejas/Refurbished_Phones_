import React, { Suspense, lazy, useEffect, useState } from 'react';
import type { PhoneRecord } from '../data/schema';
import { ScrollStoryFallback } from './ScrollStoryFallback';

const LazyScrollStory3D = lazy(() => import('./ScrollStory3D'));

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

interface ScrollStoryContainerProps {
  phones: PhoneRecord[];
}

export const ScrollStoryContainer: React.FC<ScrollStoryContainerProps> = ({
  phones,
}) => {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [hasWebGL] = useState<boolean>(() => detectWebGLSupport());
  const [loadProgress, setLoadProgress] = useState<number>(15);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion || !hasWebGL) return;
    const interval = setInterval(() => {
      setLoadProgress((prev) => (prev < 90 ? prev + 15 : prev));
    }, 120);
    return () => clearInterval(interval);
  }, [reducedMotion, hasWebGL]);

  if (reducedMotion) {
    return <ScrollStoryFallback phones={phones} reason="reduced-motion" />;
  }

  if (!hasWebGL) {
    return <ScrollStoryFallback phones={phones} reason="no-webgl" />;
  }

  return (
    <Suspense
      fallback={
        <section
          className="scroll-story-section story-progress-wrap"
          aria-label="Loading 3D repair story"
        >
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Loading 3D bench view ({loadProgress}%)
          </p>
          <div
            className="story-progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={loadProgress}
          >
            <div
              className="story-progress-bar__fill"
              style={{ width: `${loadProgress}%` }}
            />
          </div>
          <a href="#comparison-tool" className="story-skip-link">
            Skip story to comparison
          </a>
        </section>
      }
    >
      <LazyScrollStory3D phones={phones} />
    </Suspense>
  );
};
