import React from 'react';

interface FooterProps {
  onNavigate: (path: string) => void;
}

const CURRENT_YEAR = new Date().getFullYear();

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const year = CURRENT_YEAR;

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p style={{ margin: 0 }}>
          © {year} BenchCheck. Independent repairability reference for refurbished-phone buyers worldwide. Not affiliated with iFixit, Apple, or Samsung.
        </p>
        <p style={{ margin: 0 }}>
          <a
            href="/about"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigate('/about');
            }}
          >
            Methodology, band mapping, and glossary
          </a>
        </p>
      </div>
    </footer>
  );
};
