import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { useAppStore } from './store';

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const theme = useAppStore((s) => s.theme);
  const language = useAppStore((s) => s.language);
  const dataStatus = useAppStore((s) => s.dataStatus);
  const loadData = useAppStore((s) => s.loadData);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', language);
  }, [language]);

  useEffect(() => {
    if (dataStatus === 'idle') {
      void loadData();
    }
  }, [dataStatus, loadData]);

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>{children}</ErrorBoundary>
    </MotionConfig>
  );
}
