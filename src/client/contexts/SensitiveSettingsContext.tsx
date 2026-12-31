import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const SENSITIVE_STORAGE_KEY = 'epstein-archive-show-sensitive';

function readSensitivePreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      (window.localStorage.getItem(SENSITIVE_STORAGE_KEY) ??
        window.sessionStorage.getItem(SENSITIVE_STORAGE_KEY)) === 'true'
    );
  } catch {
    return false;
  }
}

interface SensitiveSettingsContextType {
  showAllSensitive: boolean;
  consentRevision: number;
  setShowAllSensitive: (show: boolean) => void;
  toggleShowAllSensitive: () => void;
}

const SensitiveSettingsContext = createContext<SensitiveSettingsContextType | undefined>(undefined);

export const SensitiveSettingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [preference, setPreference] = useState(() => ({
    showAllSensitive: readSensitivePreference(),
    consentRevision: 0,
  }));
  const { showAllSensitive, consentRevision } = preference;
  const updatePreference = useCallback((show: boolean) => {
    setPreference((current) => ({
      showAllSensitive: show,
      consentRevision: current.consentRevision + (show ? 0 : 1),
    }));
  }, []);

  const setShowAllSensitive = (show: boolean) => {
    updatePreference(show);
    try {
      localStorage.setItem(SENSITIVE_STORAGE_KEY, String(show));
      sessionStorage.setItem(SENSITIVE_STORAGE_KEY, String(show));
    } catch {
      // Consent applies in memory even when browser storage is not available.
    }
  };

  const toggleShowAllSensitive = () => setShowAllSensitive(!showAllSensitive);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (
        event.storageArea === window.localStorage &&
        (event.key === SENSITIVE_STORAGE_KEY || event.key === null)
      ) {
        const show = event.newValue === 'true';
        updatePreference(show);
        try {
          window.sessionStorage.setItem(SENSITIVE_STORAGE_KEY, String(show));
        } catch {
          // The local preference has already been updated.
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [updatePreference]);

  return (
    <SensitiveSettingsContext.Provider
      value={{ showAllSensitive, consentRevision, setShowAllSensitive, toggleShowAllSensitive }}
    >
      {children}
    </SensitiveSettingsContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSensitiveSettings = () => {
  const context = useContext(SensitiveSettingsContext);
  if (!context) {
    throw new Error('useSensitiveSettings must be used within a SensitiveSettingsProvider');
  }
  return context;
};

/** One item may be revealed without changing the user's global preference. */
// eslint-disable-next-line react-refresh/only-export-components
export function useSensitiveVisibility(isSensitive: boolean, resetKey?: string | number) {
  const { showAllSensitive, consentRevision } = useSensitiveSettings();
  const [localConsent, setLocalConsent] = useState<{
    revision: number;
    key: string | number | undefined;
  } | null>(null);
  const isRevealed =
    !isSensitive ||
    showAllSensitive ||
    (localConsent?.revision === consentRevision && localConsent.key === resetKey);
  const reveal = () => setLocalConsent({ revision: consentRevision, key: resetKey });
  return { isRevealed, reveal };
}
