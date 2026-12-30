import React from 'react';
import { VideoBrowser } from './VideoBrowser';
import { useIsMobile } from '@client/hooks/useIsMobile';
import styles from '@client/App.module.css';

const VideoTab: React.FC = () => {
  const isMobile = useIsMobile();
  return (
    <div className={isMobile ? undefined : styles.hFull}>
      <VideoBrowser />
    </div>
  );
};

export default VideoTab;
