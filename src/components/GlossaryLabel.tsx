import React from 'react';
import { classifyTool } from '../lib/glossary';

interface GlossaryLabelProps {
  toolName: string;
  isConsumable?: boolean;
  onNavigate?: (path: string) => void;
}

export const GlossaryLabel: React.FC<GlossaryLabelProps> = ({
  toolName,
  isConsumable = false,
  onNavigate,
}) => {
  const label = classifyTool(toolName, isConsumable);

  return (
    <span className="tool-item">
      <code className="mono-tool">{toolName}</code>
      {label && (
        <>
          {' '}
          <a
            href="/about#glossary"
            className={`glossary-badge glossary-badge--${label.toLowerCase()}`}
            title={
              label === 'Specialized'
                ? 'Specialized: built for one manufacturer fastener omitted from standard precision kits'
                : 'Common: general-purpose tool sold in standard precision kits'
            }
            onClick={(e) => {
              if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                return;
              }
              e.preventDefault();
              onNavigate('/about#glossary');
            }}
          >
            {label}
          </a>
        </>
      )}
    </span>
  );
};
