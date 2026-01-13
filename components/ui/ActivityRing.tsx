import { getRingProgress } from '../../lib/calendarAnalytics';

interface ActivityRingProps {
  percentage: number; // 0-200+ (can exceed 100%)
  size?: number; // Size in pixels
  strokeWidth?: number;
}

export const ActivityRing = ({
  percentage,
  size = 60,
  strokeWidth = 3,
}: ActivityRingProps) => {
  const progress = getRingProgress(percentage);

  // Calculate SVG circle properties
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - progress * circumference;

  // White color for all states
  const color = '#fafafa'; // zinc-50

  return (
    <svg
      width={size}
      height={size}
      className="transform -rotate-90"
    >
      {/* Background ring - subtle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke="#27272a"
        strokeWidth={strokeWidth}
        fill="none"
        opacity={0.3}
      />

      {/* Progress ring - white */}
      {percentage > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          opacity={0.9}
          style={{
            transition: 'stroke-dashoffset 0.5s ease',
          }}
        />
      )}
    </svg>
  );
};
