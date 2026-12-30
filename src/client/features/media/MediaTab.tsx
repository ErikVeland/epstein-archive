import React from 'react';
import PhotoBrowser from './PhotoBrowser';
import styles from './PhotoBrowser.module.css';

type MediaTabProps = Record<string, never>;

export const MediaTab: React.FC<MediaTabProps> = () => {
  return (
    <div className={styles.mediaTab}>
      <PhotoBrowser />
    </div>
  );
};

export default MediaTab;
