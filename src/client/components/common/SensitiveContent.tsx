import React from 'react';
import { useSensitiveVisibility } from '@client/contexts/SensitiveSettingsContext';
import Icon from '@client/components/common/Icon';
import { Button } from '@client/design-system/lib';
import styles from './SensitiveContent.module.css';

interface SensitiveContentProps {
  isSensitive?: boolean;
  children: React.ReactNode;
  className?: string;
  label?: string;
  hint?: string;
  resetKey?: string | number;
}

/**
 * Wrapper component that blurs sensitive content until the user clicks to reveal.
 * Respects the global showAllSensitive setting from SensitiveSettingsContext.
 */
export function SensitiveContent({
  isSensitive = false,
  children,
  className = '',
  label = 'Sensitive Content',
  hint = 'Click to reveal',
  resetKey,
}: SensitiveContentProps): React.ReactElement {
  const { isRevealed, reveal } = useSensitiveVisibility(isSensitive, resetKey);

  const handleReveal = (e: React.MouseEvent): void => {
    e.stopPropagation();
    reveal();
  };

  // If content should not be hidden, render children directly
  if (isRevealed) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={[styles.container, className].filter(Boolean).join(' ')}>
      {/* Keep the hidden content out of the accessibility tree and focus order. */}
      <div className={styles.contentIdle} inert aria-hidden="true">
        {children}
      </div>
      <Button
        onClick={handleReveal}
        className={styles.overlay}
        aria-label="Click to reveal sensitive content"
        type="button"
        variant="ghost"
        size="sm"
      >
        <div className={styles.backdrop} />
        <div className={styles.overlayInner}>
          <div className={styles.iconWrap}>
            <Icon name="EyeOff" size="xl" className={styles.icon} />
          </div>
          <div className={styles.labelGroup}>
            <span className={styles.label}>{label}</span>
            <span className={styles.hint}>{hint}</span>
          </div>
        </div>
        <div className={styles.grain} />
      </Button>
    </div>
  );
}
