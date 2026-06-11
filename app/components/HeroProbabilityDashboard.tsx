"use client";

const MEAN = 16.67;
const STD_DEV = Math.sqrt((100 * (1 / 6) * (5 / 6)));
const CHART_X_MIN = 0;
const CHART_X_MAX = 40;

const RARITY_TIERS = [
  { threshold: "20+ Sixes", label: "Lucky" },
  { threshold: "25+ Sixes", label: "Very Rare" },
  { threshold: "30+ Sixes", label: "Exceptional" },
  { threshold: "35+ Sixes", label: "Legendary" },
  { threshold: "100 Sixes", label: "Nearly Impossible" }
] as const;

function normalPdf(x: number, mean: number, stdDev: number) {
  const z = (x - mean) / stdDev;
  return (1 / (stdDev * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
}

function buildCurvePath(
  width: number,
  height: number,
  padding: { top: number; right: number; bottom: number; left: number }
) {
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const samples: { x: number; y: number }[] = [];

  for (let sixes = CHART_X_MIN; sixes <= CHART_X_MAX; sixes += 0.25) {
    samples.push({ x: sixes, y: normalPdf(sixes, MEAN, STD_DEV) });
  }

  const maxY = Math.max(...samples.map((point) => point.y));

  const toSvg = (sixes: number, pdf: number) => {
    const x =
      padding.left +
      ((sixes - CHART_X_MIN) / (CHART_X_MAX - CHART_X_MIN)) * plotWidth;
    const y = padding.top + plotHeight - (pdf / maxY) * plotHeight;
    return { x, y };
  };

  const linePoints = samples.map((point) => toSvg(point.x, point.y));
  const linePath = linePoints
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");

  const baseline = padding.top + plotHeight;
  const areaPath = `${linePath} L ${linePoints[linePoints.length - 1].x} ${baseline} L ${linePoints[0].x} ${baseline} Z`;

  const averageX = toSvg(MEAN, 0).x;
  const bandStartX = toSvg(13, 0).x;
  const bandEndX = toSvg(20, 0).x;

  return { linePath, areaPath, averageX, bandStartX, bandEndX, baseline };
}

function DistributionChart() {
  const width = 420;
  const height = 212;
  const padding = { top: 18, right: 16, bottom: 46, left: 36 };
  const { linePath, areaPath, averageX, bandStartX, bandEndX, baseline } =
    buildCurvePath(width, height, padding);
  const tickLabelY = baseline + 14;
  const axisTitleY = height - 8;

  return (
    <div className="hero-chart-wrap">
      <div className="hero-chart-header">
        <p className="hero-chart-title">Six distribution</p>
        <p className="hero-chart-caption">Most rolls land between 13–20 sixes</p>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="hero-chart-svg"
        role="img"
        aria-label="Bell curve showing six distribution centered around 16.67 with most results between 13 and 20"
      >
        <defs>
          <linearGradient id="hero-curve-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(52, 211, 153, 0.34)" />
            <stop offset="100%" stopColor="rgba(52, 211, 153, 0.02)" />
          </linearGradient>
          <linearGradient id="hero-curve-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="50%" stopColor="#6ee7b7" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
          <filter id="hero-curve-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {[8, 16, 24, 32, 40].map((tick) => {
          const x =
            padding.left +
            ((tick - CHART_X_MIN) / (CHART_X_MAX - CHART_X_MIN)) *
              (width - padding.left - padding.right);

          return (
            <g key={tick}>
              <line
                x1={x}
                y1={padding.top}
                x2={x}
                y2={baseline}
                stroke="rgba(148, 163, 184, 0.12)"
                strokeDasharray="3 4"
              />
              <text
                x={x}
                y={tickLabelY}
                textAnchor="middle"
                className="hero-chart-axis-label"
              >
                {tick}
              </text>
            </g>
          );
        })}

        <rect
          x={bandStartX}
          y={padding.top}
          width={Math.max(bandEndX - bandStartX, 0)}
          height={baseline - padding.top}
          fill="rgba(52, 211, 153, 0.08)"
          rx="4"
        />

        <path d={areaPath} fill="url(#hero-curve-fill)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#hero-curve-line)"
          strokeWidth="2.5"
          strokeLinecap="round"
          filter="url(#hero-curve-glow)"
          className="hero-chart-line"
        />

        <line
          x1={averageX}
          y1={padding.top}
          x2={averageX}
          y2={baseline}
          stroke="rgba(110, 231, 183, 0.75)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <text
          x={averageX}
          y={padding.top - 4}
          textAnchor="middle"
          className="hero-chart-mean-label"
        >
          Avg {MEAN}
        </text>

        <text
          x={width / 2}
          y={axisTitleY}
          textAnchor="middle"
          className="hero-chart-axis-title"
        >
          Sixes rolled
        </text>
      </svg>
    </div>
  );
}

export function HeroProbabilityDashboard() {
  return (
    <div className="hero-probability-dashboard">
      <div className="hero-probability-dashboard-header">
        <p className="hero-probability-dashboard-eyebrow">Probability &amp; Rarity</p>
        <h2 className="hero-probability-dashboard-title">
          How Lucky Can You Get?
        </h2>
      </div>

      <div className="hero-probability-dashboard-body">
        <div className="hero-rarity-table-wrap">
          <p className="hero-rarity-table-label">Rarity tiers</p>
          <ul className="hero-rarity-table">
            {RARITY_TIERS.map((tier) => (
              <li key={tier.threshold} className="hero-rarity-row">
                <span className="hero-rarity-threshold">{tier.threshold}</span>
                <span className="hero-rarity-separator" aria-hidden="true">
                  ≈
                </span>
                <span className="hero-rarity-label">{tier.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <DistributionChart />
      </div>

      <div className="hero-did-you-know">
        <p className="hero-did-you-know-title">🎲 Did You Know?</p>
        <div className="hero-did-you-know-copy">
          <p>
            There is no known record of a player ever rolling 100 sixes.
          </p>
          <p>
            Even if every person on Earth rolled{" "}
            <span className="rarity-keyword">100 dice</span> every second for the
            entire lifetime of the universe, the chance of all 100 dice landing
            on 6 would still remain{" "}
            <span className="rarity-keyword">astronomically small</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
