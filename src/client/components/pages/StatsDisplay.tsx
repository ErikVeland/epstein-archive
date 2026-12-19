/* eslint-disable react-hooks/purity */
import Icon from '../common/Icon';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { IconName } from '../common/Icon';
import { useCountUp } from '@client/hooks/useCountUp';
import { riskToneFromRating } from '@client/utils/riskSemantics';
import { getTransparencyActClocks } from '@client/utils/transparencyActClocks';
import { Surface, Stack, Text as LqText, cn } from '@client/design-system/lib';
import s from './StatsDisplay.module.css';

interface StatsDisplayProps {
  stats: {
    totalPeople: number;
    totalFiles: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
    totalMentions: number;
  };
  selectedRiskLevel?: 'HIGH' | 'MEDIUM' | 'LOW' | null;
  onRiskLevelClick?: (level: 'HIGH' | 'MEDIUM' | 'LOW') => void;
  onResetFilters?: () => void;
}

export function StatsDisplay({
  stats,
  selectedRiskLevel,
  onRiskLevelClick,
  onResetFilters,
}: StatsDisplayProps) {
  const highRiskCount = useCountUp(stats.highRisk, 1400);
  const mentionsCount = useCountUp(stats.totalMentions, 1800);
  const documentsCount = useCountUp(stats.totalFiles, 1900);

  const [clocks, setClocks] = useState(() => getTransparencyActClocks(new Date()));
  useEffect(() => {
    const timer = window.setInterval(() => setClocks(getTransparencyActClocks(new Date())), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className={s.grid}>
      <Surface className={s.card} variant="glass">
        <Stack gap="sm">
          <div className={s.statHeader}>
            <LqText variant="xs" color="muted" weight="bold" className={s.statLabel}>
              TRANSPARENCY ACTS
            </LqText>
            <span className={cn('chip', s.chipIcon, s.chipInfo)}>
              <Icon name="Calendar" />
            </span>
          </div>
          <div className={s.actClocks}>
            <div>
              <Link to="/hr185#act-i">Act I</Link>
              <LqText variant="h2" weight="bold" className={s.statValue}>
                {clocks.daysSinceReleaseDeadline.toLocaleString()}
              </LqText>
              <LqText variant="xs" color="muted">
                days since release deadline
              </LqText>
            </div>
            <div>
              <Link to="/hr185#act-ii">Act II</Link>
              <LqText variant="h2" weight="bold" className={s.statValue}>
                {clocks.daysSinceActII.toLocaleString()}
              </LqText>
              <LqText variant="xs" color="muted">
                days since enactment
              </LqText>
            </div>
          </div>
        </Stack>
      </Surface>

      <RiskStat
        label="High Risk"
        icon="AlertTriangle"
        rating={4}
        value={highRiskCount}
        active={selectedRiskLevel === 'HIGH'}
        onClick={() => onRiskLevelClick?.('HIGH')}
      />

      <MetricStat label="Mentions" icon="MessageSquare" value={mentionsCount} />

      <Surface
        onClick={onResetFilters}
        variant="glass"
        className={cn(s.card, s.interactive, s.btnHoverAccentBorder)}
        title="Reset all filters"
      >
        <Stack gap="sm">
          <div className={s.statHeader}>
            <LqText variant="xs" color="muted" weight="bold" className={s.statLabel}>
              Documents
            </LqText>
            <span className={cn('chip', s.chipIcon, s.chipFile)}>
              <Icon name="FileText" />
            </span>
          </div>
          <LqText variant="h2" weight="bold" className={s.statValue}>
            {documentsCount.toLocaleString()}
          </LqText>
          <LqText variant="xs" color="muted" className={s.statFooter}>
            {stats.totalPeople.toLocaleString()} Subjects
          </LqText>
        </Stack>
      </Surface>
    </div>
  );
}

function RiskStat({
  label,
  icon,
  rating,
  value,
  active,
  onClick,
}: {
  label: string;
  icon: IconName;
  rating: number;
  value: number;
  active?: boolean;
  onClick: () => void;
}) {
  const tone = riskToneFromRating(rating);

  return (
    <Surface
      onClick={onClick}
      variant={active ? 'glass-highlight' : 'glass'}
      className={cn(s.card, s.interactive, active && s.cardActive)}
      title={`Filter by ${label}`}
    >
      <Stack gap="sm">
        <div className={s.statHeader}>
          <LqText variant="xs" color="muted" weight="bold" className={s.statLabel}>
            {label}
          </LqText>
          <span className={cn('chip', s.chipIcon, tone.className)}>
            <Icon name={icon} />
          </span>
        </div>
        <LqText variant="h2" weight="bold" className={s.statValue}>
          {value.toLocaleString()}
        </LqText>
        <LqText variant="xs" color="muted" className={s.statFooter}>
          {label === 'High Risk' ? 'Priority One' : 'Monitor'}
        </LqText>
      </Stack>
    </Surface>
  );
}

function MetricStat({ label, icon, value }: { label: string; icon: IconName; value: number }) {
  return (
    <Surface className={s.card} variant="glass">
      <Stack gap="sm">
        <div className={s.statHeader}>
          <LqText variant="xs" color="muted" weight="bold" className={s.statLabel}>
            {label}
          </LqText>
          <span className={cn('chip', s.chipIcon, s.chipInfo)}>
            <Icon name={icon} />
          </span>
        </div>
        <LqText variant="h2" weight="bold" className={s.statValue}>
          {value.toLocaleString()}
        </LqText>
      </Stack>
    </Surface>
  );
}
