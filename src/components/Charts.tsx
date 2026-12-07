import React, { useEffect, useId, useMemo, useState } from 'react';
import { MonthlyChartPoint, PaymentHealthItem, StatusSlice } from '../types/admin';

/**
 * Smooth animated integer/currency counter respecting reduced motion.
 */
export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  paused = false,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  paused?: boolean;
}) {
  const [displayValue, setDisplayValue] = useState(paused ? value : 0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (paused || prefersReduced) {
      setDisplayValue(value);
      return;
    }

    let rafId = 0;
    const duration = 680;
    const start = performance.now();
    const initial = displayValue;
    const delta = value - initial;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayValue(Math.round(initial + delta * eased));
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, paused]);

  return (
    <span>
      {prefix}
      {displayValue.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function ActivityAreaChart({ data }: { data: MonthlyChartPoint[] }) {
  const gradId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const safeData = useMemo<MonthlyChartPoint[]>(() => {
    if (data && data.length > 0) return data;
    return [
      { key: '1', label: 'Jul', reports: 0, searches: 0, registrations: 0, volumeDollars: 0 },
      { key: '2', label: 'Aug', reports: 0, searches: 0, registrations: 0, volumeDollars: 0 },
      { key: '3', label: 'Sep', reports: 0, searches: 0, registrations: 0, volumeDollars: 0 },
      { key: '4', label: 'Oct', reports: 0, searches: 0, registrations: 0, volumeDollars: 0 },
      { key: '5', label: 'Nov', reports: 0, searches: 0, registrations: 0, volumeDollars: 0 },
      { key: '6', label: 'Dec', reports: 0, searches: 0, registrations: 0, volumeDollars: 0 },
    ];
  }, [data]);

  const width = 640;
  const height = 240;
  const padLeft = 40;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = useMemo(() => {
    let m = 4;
    for (const pt of safeData) {
      m = Math.max(m, pt.reports, pt.searches, pt.registrations);
    }
    return Math.ceil(m * 1.2);
  }, [safeData]);

  const xFor = (i: number) =>
    safeData.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (i / (safeData.length - 1)) * plotW;
  const yFor = (v: number) => padTop + plotH - (Math.max(0, v) / maxVal) * plotH;

  const reportPts = safeData.map((d, i) => ({ x: xFor(i), y: yFor(d.reports) }));
  const searchPts = safeData.map((d, i) => ({ x: xFor(i), y: yFor(d.searches) }));
  const regPts = safeData.map((d, i) => ({ x: xFor(i), y: yFor(d.registrations) }));

  const reportLine = buildSmoothPath(reportPts);
  const searchLine = buildSmoothPath(searchPts);
  const regLine = buildSmoothPath(regPts);

  const reportArea =
    reportPts.length > 1
      ? `${reportLine} L ${reportPts[reportPts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${reportPts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const activeIndex = hoverIdx !== null ? hoverIdx : safeData.length - 1;
  const activePoint = safeData[activeIndex] || safeData[0];

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    value: Math.round(maxVal * t),
    y: padTop + plotH - t * plotH,
  }));

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '0.82rem' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#83E52C',
                display: 'inline-block',
              }}
            />
            Reports ({activePoint.reports})
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#60A5FA',
                display: 'inline-block',
              }}
            />
            Searches ({activePoint.searches})
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#F4BC52',
                display: 'inline-block',
              }}
            />
            Registrations ({activePoint.registrations})
          </span>
        </div>

        <div
          style={{
            padding: '4px 11px',
            borderRadius: 999,
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            fontSize: '0.79rem',
            color: 'var(--text-muted)',
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>{activePoint.label}:</strong>{' '}
          ${activePoint.volumeDollars.toLocaleString('en-US')} reported volume
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Six month platform activity trend chart"
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id={`${gradId}-reports`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#83E52C" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#83E52C" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridTicks.map((t, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={t.y}
              x2={width - padRight}
              y2={t.y}
              stroke="#34424E"
              strokeOpacity="0.45"
              strokeDasharray="4 4"
            />
            <text
              x={padLeft - 8}
              y={t.y + 4}
              textAnchor="end"
              fill="#7E92A2"
              fontSize="11"
            >
              {t.value}
            </text>
          </g>
        ))}

        {reportArea && <path d={reportArea} fill={`url(#${gradId}-reports)`} />}

        <path
          d={searchLine}
          fill="none"
          stroke="#60A5FA"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={regLine}
          fill="none"
          stroke="#F4BC52"
          strokeWidth="2.4"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
        <path
          d={reportLine}
          fill="none"
          stroke="#83E52C"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Active hover guideline */}
        <line
          x1={xFor(activeIndex)}
          y1={padTop}
          x2={xFor(activeIndex)}
          y2={padTop + plotH}
          stroke="#83E52C"
          strokeOpacity="0.32"
          strokeWidth="1.5"
        />

        {safeData.map((pt, i) => {
          const cx = xFor(i);
          const isSelected = i === activeIndex;
          return (
            <g
              key={pt.key}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverIdx(i)}
              onFocus={() => setHoverIdx(i)}
              tabIndex={0}
              aria-label={`${pt.label}: ${pt.reports} reports, ${pt.searches} searches, ${pt.registrations} registrations`}
            >
              <rect
                x={cx - plotW / (safeData.length * 2)}
                y={padTop}
                width={plotW / safeData.length}
                height={plotH + 24}
                fill="transparent"
              />
              <circle
                cx={cx}
                cy={yFor(pt.searches)}
                r={isSelected ? 5 : 3.5}
                fill="#080D12"
                stroke="#60A5FA"
                strokeWidth="2.2"
              />
              <circle
                cx={cx}
                cy={yFor(pt.registrations)}
                r={isSelected ? 5 : 3.5}
                fill="#080D12"
                stroke="#F4BC52"
                strokeWidth="2.2"
              />
              <circle
                cx={cx}
                cy={yFor(pt.reports)}
                r={isSelected ? 6 : 4}
                fill="#83E52C"
                stroke="#080D12"
                strokeWidth="2"
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill={isSelected ? '#FFFFFF' : '#A5B5C2'}
                fontWeight={isSelected ? '700' : '500'}
                fontSize="11.5"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const SLICE_COLORS: Record<string, string> = {
  APPROVED: '#83E52C',
  PENDING_VERIFICATION: '#F4BC52',
  IN_REVIEW: '#60A5FA',
  REJECTED: '#F87171',
};

export function ApprovalDonutChart({ slices }: { slices: StatusSlice[] }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '168px 1fr',
        alignItems: 'center',
        gap: 18,
      }}
    >
      <div style={{ position: 'relative', width: 168, height: 168 }}>
        <svg
          viewBox="0 0 168 168"
          role="img"
          aria-label="Business verification breakdown donut chart"
          style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}
        >
          <circle
            cx="84"
            cy="84"
            r={radius}
            fill="none"
            stroke="#1B2834"
            strokeWidth="18"
          />
          {total > 0 &&
            slices.map((slice) => {
              if (slice.value <= 0) return null;
              const segLen = (slice.value / total) * circumference;
              const dashArray = `${Math.max(2, segLen - 3)} ${circumference}`;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += segLen;
              const color = SLICE_COLORS[slice.key] || '#A5B5C2';
              return (
                <circle
                  key={slice.key}
                  cx="84"
                  cy="84"
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth="18"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 0.55s ease-out' }}
                />
              );
            })}
        </svg>

        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <span style={{ fontSize: '1.65rem', fontWeight: 800, lineHeight: 1.1 }}>
            {total}
          </span>
          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
            Businesses
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {slices.map((slice) => {
          const color = SLICE_COLORS[slice.key] || '#A5B5C2';
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <div
              key={slice.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 10,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-color)',
                fontSize: '0.82rem',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: color,
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: 'var(--text-primary)' }}>{slice.label}</span>
              </span>
              <span style={{ fontWeight: 700, color }}>
                {slice.value}{' '}
                <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                  ({pct}%)
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const TONE_COLOR: Record<PaymentHealthItem['tone'], string> = {
  success: '#83E52C',
  info: '#60A5FA',
  warning: '#F4BC52',
  danger: '#F87171',
};

export function PaymentHealthBarChart({ items }: { items: PaymentHealthItem[] }) {
  const total = items.reduce((s, item) => s + item.value, 0);
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
      {items.map((item) => {
        const pctOfMax = Math.round((item.value / maxVal) * 100);
        const sharePct = total > 0 ? Math.round((item.value / total) * 100) : 0;
        const barColor = TONE_COLOR[item.tone];
        return (
          <div key={item.label}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.84rem',
                marginBottom: 5,
              }}
            >
              <span style={{ fontWeight: 600 }}>{item.label}</span>
              <span style={{ color: 'var(--text-muted)' }}>
                <strong style={{ color: barColor }}>{item.value}</strong> ({sharePct}%)
              </span>
            </div>
            <div
              style={{
                height: 9,
                borderRadius: 999,
                background: 'var(--bg-subtle)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${item.value > 0 ? Math.max(6, pctOfMax) : 0}%`,
                  background: barColor,
                  borderRadius: 999,
                  transition: 'width 0.55s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
