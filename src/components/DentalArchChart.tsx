import React, { useMemo } from 'react';
import { Link2, Unlink2, RotateCcw } from 'lucide-react';
import {
  LOWER_ARCH_EXOCAD,
  UPPER_ARCH_EXOCAD,
} from '../types/dental';
import {
  makeConnectionKey,
  summarizeTeethChart,
} from '../utils/dentalLogic';

interface DentalArchChartProps {
  selectedTeeth: number[];
  bridgeMode: boolean;
  connections: string[];
  onToggleTooth: (tooth: number) => void;
  onToggleConnector: (toothA: number, toothB: number) => void;
  onChangeBridgeMode: (bridgeMode: boolean) => void;
  onClearSelection: () => void;
  compact?: boolean;
  readOnly?: boolean;
}

interface ToothPlacement {
  tooth: number;
  x: number;
  y: number;
  angleDeg: number;
  rx: number;
  ry: number;
  labelX: number;
  labelY: number;
  kind: 'molar' | 'premolar' | 'canine' | 'incisor';
}

function getToothKind(tooth: number): ToothPlacement['kind'] {
  const unit = tooth % 10;
  if (unit >= 6) return 'molar';
  if (unit >= 4) return 'premolar';
  if (unit === 3) return 'canine';
  return 'incisor';
}

function getToothRadii(kind: ToothPlacement['kind']): { rx: number; ry: number } {
  switch (kind) {
    case 'molar':
      return { rx: 14.5, ry: 12.2 };
    case 'premolar':
      return { rx: 11.4, ry: 10.6 };
    case 'canine':
      return { rx: 10.4, ry: 11.4 };
    case 'incisor':
      return { rx: 10.2, ry: 10.2 };
  }
}

/**
 * Computes anatomical curved parabolic positions for the 16 teeth in an arch.
 * Left-to-right follows Exocad FDI order (patient's Right on screen Left).
 */
function buildArchPlacements(
  arch: readonly number[],
  isUpper: boolean
): ToothPlacement[] {
  const cx = 240;
  const cy = isUpper ? 202 : 246;
  const rxArch = 160;
  const ryArch = 148;

  return arch.map((tooth, idx) => {
    // Spread smoothly across the horseshoe curve with clean occlusal separation
    const t = idx / (arch.length - 1); // 0..1 left to right
    const startAngle = isUpper ? Math.PI * 0.94 : Math.PI * 1.06;
    const endAngle = isUpper ? Math.PI * 0.06 : Math.PI * 1.94;
    const theta = startAngle + (endAngle - startAngle) * t;

    const x = cx + Math.cos(theta) * rxArch;
    const y = cy - Math.sin(theta) * ryArch;

    // Tangent rotation so each tooth aligns anatomically along the arch
    const dx = -Math.sin(theta) * rxArch * (endAngle - startAngle);
    const dy = -Math.cos(theta) * ryArch * (endAngle - startAngle);
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

    // Label sits cleanly outside the arch perimeter
    const labelOffset = 25;
    const normX = Math.cos(theta);
    const normY = -Math.sin(theta);
    const labelX = x + normX * labelOffset;
    const labelY = y + normY * labelOffset;

    const kind = getToothKind(tooth);
    const { rx, ry } = getToothRadii(kind);

    return { tooth, x, y, angleDeg, rx, ry, labelX, labelY, kind };
  });
}

function getAnatomicalToothPath(kind: ToothPlacement['kind'], rx: number, ry: number): string {
  if (kind === 'molar') {
    return `M ${-rx * 0.72} ${-ry * 0.85}
      C ${-rx * 0.25} ${-ry * 1.05}, ${rx * 0.25} ${-ry * 1.05}, ${rx * 0.72} ${-ry * 0.85}
      C ${rx * 1.05} ${-ry * 0.45}, ${rx * 1.05} ${ry * 0.45}, ${rx * 0.72} ${ry * 0.85}
      C ${rx * 0.25} ${ry * 1.02}, ${-rx * 0.25} ${ry * 1.02}, ${-rx * 0.72} ${ry * 0.85}
      C ${-rx * 1.05} ${ry * 0.45}, ${-rx * 1.05} ${-ry * 0.45}, ${-rx * 0.72} ${-ry * 0.85} Z`;
  }
  if (kind === 'canine') {
    return `M 0 ${-ry * 1.08}
      C ${rx * 0.88} ${-ry * 0.65}, ${rx * 0.98} ${ry * 0.45}, ${rx * 0.55} ${ry * 0.92}
      C ${rx * 0.15} ${ry * 1.05}, ${-rx * 0.15} ${ry * 1.05}, ${-rx * 0.55} ${ry * 0.92}
      C ${-rx * 0.98} ${ry * 0.45}, ${-rx * 0.88} ${-ry * 0.65}, 0 ${-ry * 1.08} Z`;
  }
  if (kind === 'incisor') {
    return `M ${-rx * 0.82} ${-ry * 0.85}
      Q 0 ${-ry * 1.05} ${rx * 0.82} ${-ry * 0.85}
      C ${rx * 1.0} ${-ry * 0.2}, ${rx * 0.88} ${ry * 0.65}, ${rx * 0.55} ${ry * 0.92}
      Q 0 ${ry * 1.02} ${-rx * 0.55} ${ry * 0.92}
      C ${-rx * 0.88} ${ry * 0.65}, ${-rx * 1.0} ${-ry * 0.2}, ${-rx * 0.82} ${-ry * 0.85} Z`;
  }
  // premolar
  return `M ${-rx * 0.72} ${-ry * 0.82}
    C ${-rx * 0.2} ${-ry * 1.05}, ${rx * 0.2} ${-ry * 1.05}, ${rx * 0.72} ${-ry * 0.82}
    C ${rx * 1.04} ${-ry * 0.25}, ${rx * 1.02} ${ry * 0.45}, ${rx * 0.68} ${ry * 0.86}
    C ${rx * 0.2} ${ry * 1.02}, ${-rx * 0.2} ${ry * 1.02}, ${-rx * 0.68} ${ry * 0.86}
    C ${-rx * 1.02} ${ry * 0.45}, ${-rx * 1.04} ${-ry * 0.25}, ${-rx * 0.72} ${-ry * 0.82} Z`;
}

export const DentalArchChart: React.FC<DentalArchChartProps> = ({
  selectedTeeth,
  bridgeMode,
  connections,
  onToggleTooth,
  onToggleConnector,
  onChangeBridgeMode,
  onClearSelection,
  compact = false,
  readOnly = false,
}) => {
  const upperPlacements = useMemo(
    () => buildArchPlacements(UPPER_ARCH_EXOCAD, true),
    []
  );
  const lowerPlacements = useMemo(
    () => buildArchPlacements(LOWER_ARCH_EXOCAD, false),
    []
  );

  const selectedSet = useMemo(() => new Set(selectedTeeth), [selectedTeeth]);
  const connSet = useMemo(() => new Set(connections), [connections]);
  const summary = useMemo(
    () => summarizeTeethChart(selectedTeeth, connections),
    [selectedTeeth, connections]
  );

  const renderArch = (placements: ToothPlacement[], archLabel: string) => {
    return (
      <g aria-label={archLabel}>
        {/* Bridge connector lines & interactive connector nodes between adjacent teeth */}
        {placements.slice(0, -1).map((curr, idx) => {
          const next = placements[idx + 1];
          const key = makeConnectionKey(curr.tooth, next.tooth);
          const isConnected = connSet.has(key);
          const bothSelected =
            selectedSet.has(curr.tooth) && selectedSet.has(next.tooth);
          const midX = (curr.x + next.x) / 2;
          const midY = (curr.y + next.y) / 2;

          return (
            <g key={`conn-${key}`}>
              {isConnected && (
                <line
                  x1={curr.x}
                  y1={curr.y}
                  x2={next.x}
                  y2={next.y}
                  stroke="#DFC096"
                  strokeWidth={compact ? 3.5 : 4.2}
                  strokeLinecap="round"
                  opacity={0.95}
                />
              )}
              {!readOnly && (
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`وصل جسر بين السن ${curr.tooth} و ${next.tooth}`}
                  aria-pressed={isConnected}
                  onClick={() => onToggleConnector(curr.tooth, next.tooth)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onToggleConnector(curr.tooth, next.tooth);
                    }
                  }}
                  className="cursor-pointer outline-none group"
                >
                  {/* Larger invisible hit area for effortless touch/mouse interaction */}
                  <circle cx={midX} cy={midY} r={10} fill="transparent" />
                  <circle
                    cx={midX}
                    cy={midY}
                    r={isConnected ? 5.6 : bothSelected ? 4.8 : 3.6}
                    fill={
                      isConnected
                        ? '#F0E4D4'
                        : bothSelected
                        ? '#C19A6E'
                        : '#2A1D14'
                    }
                    stroke={isConnected ? '#C19A6E' : '#C19A6E'}
                    strokeOpacity={isConnected ? 1 : bothSelected ? 0.9 : 0.45}
                    strokeWidth={isConnected ? 2 : 1.2}
                  />
                </g>
              )}
            </g>
          );
        })}

        {/* Anatomical Teeth */}
        {placements.map((item) => {
          const isSelected = selectedSet.has(item.tooth);
          const pathD = getAnatomicalToothPath(item.kind, item.rx, item.ry);

          return (
            <g key={`tooth-${item.tooth}`}>
              <g
                transform={`translate(${item.x}, ${item.y}) rotate(${item.angleDeg})`}
                role={readOnly ? undefined : 'button'}
                tabIndex={readOnly ? undefined : 0}
                aria-label={`السن رقم ${item.tooth}`}
                aria-pressed={readOnly ? undefined : isSelected}
                onClick={readOnly ? undefined : () => onToggleTooth(item.tooth)}
                onKeyDown={
                  readOnly
                    ? undefined
                    : (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onToggleTooth(item.tooth);
                        }
                      }
                }
                className={readOnly ? '' : 'cursor-pointer outline-none'}
              >
                {isSelected && (
                  <ellipse
                    cx={0}
                    cy={0}
                    rx={item.rx + 4}
                    ry={item.ry + 4}
                    fill="#C19A6E"
                    opacity={0.28}
                  />
                )}
                <path
                  d={pathD}
                  fill={isSelected ? 'url(#dentraToothGold)' : '#231811'}
                  stroke={isSelected ? '#F0E4D4' : '#C19A6E'}
                  strokeOpacity={isSelected ? 0.95 : 0.42}
                  strokeWidth={isSelected ? 1.8 : 1.1}
                />
                {/* Occlusal anatomical groove line */}
                {item.kind === 'molar' ? (
                  <path
                    d={`M ${-item.rx * 0.45} 0 L ${item.rx * 0.45} 0 M 0 ${-item.ry * 0.45} L 0 ${item.ry * 0.45}`}
                    stroke={isSelected ? '#3B2512' : '#C19A6E'}
                    strokeOpacity={isSelected ? 0.45 : 0.25}
                    strokeWidth={1.1}
                    strokeLinecap="round"
                  />
                ) : (
                  <line
                    x1={-item.rx * 0.4}
                    y1={0}
                    x2={item.rx * 0.4}
                    y2={0}
                    stroke={isSelected ? '#3B2512' : '#C19A6E'}
                    strokeOpacity={isSelected ? 0.4 : 0.22}
                    strokeWidth={1}
                    strokeLinecap="round"
                  />
                )}
              </g>

              {/* FDI Tooth Number */}
              <text
                x={item.labelX}
                y={item.labelY}
                textAnchor="middle"
                dominantBaseline="central"
                className="font-mono-tabular select-none pointer-events-none"
                fontSize={compact ? 10 : 11}
                fontWeight={isSelected ? 700 : 500}
                fill={isSelected ? '#F0E4D4' : '#A99582'}
              >
                {item.tooth}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex items-center rounded-xl border border-[#C19A6E]/30 bg-[#120B07] p-1"
            role="group"
            aria-label="نمط التركيبة"
          >
            <button
              type="button"
              onClick={() => onChangeBridgeMode(true)}
              aria-pressed={bridgeMode}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                bridgeMode
                  ? 'bg-[#C19A6E] text-[#120B07] shadow-sm'
                  : 'text-[#F0E4D4]/80 hover:text-[#F0E4D4]'
              }`}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>متصل (Bridge)</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeBridgeMode(false)}
              aria-pressed={!bridgeMode}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                !bridgeMode
                  ? 'bg-[#C19A6E] text-[#120B07] shadow-sm'
                  : 'text-[#F0E4D4]/80 hover:text-[#F0E4D4]'
              }`}
            >
              <Unlink2 className="h-4 w-4" aria-hidden="true" />
              <span>منفصل (Single)</span>
            </button>
          </div>

          {selectedTeeth.length > 0 && (
            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C19A6E]/25 px-3 py-2 text-xs font-medium text-[#A99582] hover:border-[#C19A6E]/60 hover:text-[#F0E4D4] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>مسح التحديد</span>
            </button>
          )}
        </div>
      )}

      {/* Exocad Curved Dental Arch Canvas (strictly LTR spatial coordinates) */}
      <div
        dir="ltr"
        className={`relative mx-auto w-full ${
          compact ? 'max-w-[300px]' : 'max-w-[460px]'
        } rounded-2xl border border-[#C19A6E]/20 bg-[#120B07]/90 px-2 py-3`}
      >
        <svg
          viewBox="0 0 480 448"
          className="h-auto w-full select-none"
          role="img"
          aria-label="مخطط قوس الأسنان التشريحي بترتيب Exocad"
        >
          <defs>
            <linearGradient
              id="dentraToothGold"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#F0E4D4" />
              <stop offset="48%" stopColor="#C19A6E" />
              <stop offset="100%" stopColor="#8C653D" />
            </linearGradient>
          </defs>

          {/* Subtle midline & occlusal divider */}
          <line
            x1="240"
            y1="22"
            x2="240"
            y2="426"
            stroke="#C19A6E"
            strokeOpacity="0.16"
            strokeDasharray="3 5"
          />
          <line
            x1="48"
            y1="224"
            x2="432"
            y2="224"
            stroke="#C19A6E"
            strokeOpacity="0.2"
            strokeDasharray="4 4"
          />

          {/* Exocad Patient Orientation Labels */}
          <text
            x="20"
            y="220"
            fill="#C19A6E"
            fontSize="11"
            fontWeight="700"
            className="font-mono-tabular"
          >
            R
          </text>
          <text
            x="20"
            y="235"
            fill="#A99582"
            fontSize="9"
          >
            يمين
          </text>
          <text
            x="460"
            y="220"
            textAnchor="end"
            fill="#C19A6E"
            fontSize="11"
            fontWeight="700"
            className="font-mono-tabular"
          >
            L
          </text>
          <text
            x="460"
            y="235"
            textAnchor="end"
            fill="#A99582"
            fontSize="9"
          >
            يسار
          </text>

          {/* Center Arch Captions */}
          <text
            x="240"
            y="148"
            textAnchor="middle"
            fill="#A99582"
            fontSize="11"
            fontWeight="600"
          >
            الفك العلوي · Upper Arch
          </text>
          <text
            x="240"
            y="302"
            textAnchor="middle"
            fill="#A99582"
            fontSize="11"
            fontWeight="600"
          >
            الفك السفلي · Lower Arch
          </text>

          {renderArch(upperPlacements, 'الفك العلوي')}
          {renderArch(lowerPlacements, 'الفك السفلي')}
        </svg>
      </div>

      {/* Live Clinical Selection Summary */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C19A6E]/20 bg-[#120B07]/70 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-[#F0E4D4]">
            <span className="text-[#A99582]">التحديد الحالي:</span>
            <span className="font-semibold" data-testid="teeth-summary">
              {summary.formattedAr}
            </span>
          </div>
          <span className="font-mono-tabular text-xs text-[#C19A6E]">
            {summary.totalUnits} {summary.totalUnits === 1 ? 'وحدة' : 'وحدات'}
          </span>
        </div>
      )}
    </div>
  );
};
