import { getRingProgress } from '../../lib/calendarAnalytics';

interface ActivityRingProps {
  percentage: number; // 0-200+ (can exceed 100%)
  size?: number; // Size in pixels (default for mobile)
  responsiveSize?: { sm?: number; md?: number; lg?: number }; // Sizes for different breakpoints
  strokeWidth?: number;
}

export const ActivityRing = ({
  percentage,
  size = 60,
  responsiveSize,
  strokeWidth = 3,
}: ActivityRingProps) => {
  const progress = getRingProgress(percentage);

  // Determine actual size based on screen width
  let actualSize = size;
  if (responsiveSize) {
    // This is a workaround since we can't use Tailwind queries in SVG
    // We'll use a data attribute and CSS to handle this
    if (typeof window !== 'undefined') {
      const width = window.innerWidth;
      if (width >= 1024 && responsiveSize.lg) {
        actualSize = responsiveSize.lg;
      } else if (width >= 768 && responsiveSize.md) {
        actualSize = responsiveSize.md;
      } else if (width >= 640 && responsiveSize.sm) {
        actualSize = responsiveSize.sm;
      }
    }
  }

  // Calculate SVG circle properties
  const radius = (actualSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - progress * circumference;

  // White color for all states
  const color = '#fafafa'; // zinc-50

  return (
    <svg
      width={actualSize}
      height={actualSize}
      className="transform -rotate-90"
      style={{ width: actualSize, height: actualSize }}
    >
      {/* Background ring - subtle */}
      <circle
        cx={actualSize / 2}
        cy={actualSize / 2}
        r={radius}
        stroke="#27272a"
        strokeWidth={strokeWidth}
        fill="none"
        opacity={0.3}
      />

      {/* Progress ring - white */}
      {percentage > 0 && (
        <circle
          cx={actualSize / 2}
          cy={actualSize / 2}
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
