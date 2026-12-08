import { TemplatePoint } from '../types/game';

interface TemplatePreviewSvgProps {
  paths: TemplatePoint[][];
  className?: string;
  strokeColor?: string;
}

export function TemplatePreviewSvg({
  paths,
  className = 'w-16 h-16',
  strokeColor = '#86EFAC',
}: TemplatePreviewSvgProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {paths.map((path, idx) => {
        if (path.length < 2) return null;
        const d = path
          .map(
            (pt, pIdx) =>
              `${pIdx === 0 ? 'M' : 'L'} ${(pt.x * 100).toFixed(1)} ${(
                pt.y * 100
              ).toFixed(1)}`
          )
          .join(' ');
        return (
          <path
            key={idx}
            d={d}
            stroke={strokeColor}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="4 4"
          />
        );
      })}
    </svg>
  );
}
