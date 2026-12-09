import React from 'react';
import { EnhancedAnalytics } from '@client/components/pages/EnhancedAnalytics';
import type { GlobalStatsPayload } from '@client/types/api';
import ScopedErrorBoundary from '@client/components/common/ScopedErrorBoundary';
import { DegradedBanner } from '@client/components/shared/DegradedBanner';
import { Person } from '@client/types';
import { Flex } from '@client/design-system/components/layout/Flex';
import { Box } from '@client/design-system/components/layout/Box';
import { LqText } from '@client/design-system/components/typography/Text';
import styles from './AnalyticsPage.module.css';

interface AnalyticsPageProps {
  filteredPeople?: Person[];
  analyticsData?: GlobalStatsPayload;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onPersonSelect: (person: Person) => void;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = () => {
  return (
    <ScopedErrorBoundary>
      <Flex direction="column" gap={4}>
        <DegradedBanner />
        <Box className={styles.hero}>
          <LqText as="h1" variant="h2" color="accent" className={styles.heroTitle}>
            Analytics
          </LqText>
        </Box>
        <EnhancedAnalytics />
      </Flex>
    </ScopedErrorBoundary>
  );
};
