import React from 'react';
import { FixedSizeList as List } from 'react-window';
import { Box, Button } from '@client/design-system/lib';
import { useIsMobile } from '@client/hooks/useIsMobile';
import AutoSizer from '@client/components/common/AutoSizer';
import { FlightCard } from './FlightCard';
import { EmptyCorpus } from '@client/components/common/EmptyCorpus';
import { useListScrollRestoration } from '@client/hooks/useListScrollRestoration';
import type { Flight } from './types';
import styles from './FlightTimelineView.module.css';

interface FlightTimelineViewProps {
  flights: Flight[];
  formatDate: (dateStr: string) => string;
}

export const FlightTimelineView: React.FC<FlightTimelineViewProps> = ({ flights, formatDate }) => {
  const { initialScrollOffset, onScroll } = useListScrollRestoration('/flights');
  const isMobile = useIsMobile();
  const [visibleCount, setVisibleCount] = React.useState(25);
  React.useEffect(() => setVisibleCount(25), [flights]);

  return (
    <Box className={styles.container}>
      {flights.length === 0 ? (
        <EmptyCorpus
          icon="Navigation"
          title="No Flight Records"
          body="Flight logs for the Epstein aircraft are imported from the source manifest during ingestion. No records have been loaded yet — run the flights ingestion pipeline to populate this view."
        />
      ) : isMobile ? (
        <div className={styles.mobileList}>
          {flights.slice(0, visibleCount).map((flight) => (
            <FlightCard key={flight.id} flight={flight} formatDate={formatDate} />
          ))}
          {visibleCount < flights.length && (
            <Button variant="secondary" onClick={() => setVisibleCount((count) => count + 25)}>
              Load more flights ({Math.min(visibleCount, flights.length)} of {flights.length})
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className={styles.boardHeader} aria-hidden="true">
            <span>Flight / date</span>
            <span>Route</span>
            <span>Manifest</span>
            <span>Review status</span>
          </div>
          <div className={styles.listViewport}>
            <AutoSizer>
              {({ height, width }: { height: number; width: number }) => (
                <List
                  height={height ?? 600}
                  itemCount={flights.length}
                  itemSize={window.innerWidth <= 1024 ? 300 : 218}
                  width={width ?? '100%'}
                  initialScrollOffset={initialScrollOffset}
                  onScroll={onScroll}
                >
                  {({ index, style }) => {
                    const flight = flights[index];
                    return (
                      <Box style={style} className={styles.itemWrapper}>
                        <FlightCard flight={flight} formatDate={formatDate} />
                      </Box>
                    );
                  }}
                </List>
              )}
            </AutoSizer>
          </div>
        </>
      )}
    </Box>
  );
};
