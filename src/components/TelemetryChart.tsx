import type { TelemetryPoint } from '../types';

interface TelemetryChartProps {
  points: TelemetryPoint[];
  maxPingMs: number;
  minTps: number;
}

export function TelemetryChart({ points, maxPingMs, minTps }: TelemetryChartProps) {
  const pingPoints = points.filter((p): p is TelemetryPoint & { ping: number } => p.ping !== null);
  const tpsPoints = points.filter((p): p is TelemetryPoint & { tps: number } => p.tps !== null);

  if (pingPoints.length < 2 && tpsPoints.length < 2) {
    return (
      <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-6 text-center">
        <p className="text-sm font-medium text-slate-700">No live samples yet</p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Connect to your Minecraft server to plot real ping and TPS readings here. No fake data is displayed.
        </p>
      </div>
    );
  }

  const width = 640;
  const height = 160;
  const padX = 12;
  const padY = 16;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const pingPeak = Math.max(
    maxPingMs * 1.15,
    ...pingPoints.map((p) => p.ping),
    100,
  );

  const buildPath = (values: number[], minVal: number, maxVal: number) => {
    if (values.length < 2) return '';
    const span = Math.max(1, maxVal - minVal);
    return values
      .map((v, idx) => {
        const x = padX + (idx / (values.length - 1)) * plotW;
        const clamped = Math.max(minVal, Math.min(maxVal, v));
        const y = padY + plotH - ((clamped - minVal) / span) * plotH;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const pingPath = buildPath(
    pingPoints.map((p) => p.ping),
    0,
    pingPeak,
  );
  const tpsPath = buildPath(
    tpsPoints.map((p) => p.tps),
    0,
    20,
  );

  const pingThresholdY = padY + plotH - (Math.min(pingPeak, maxPingMs) / pingPeak) * plotH;
  const tpsThresholdY = padY + plotH - (Math.min(20, minTps) / 20) * plotH;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-800">Ping history</span>
          <span className="font-mono tabular-nums text-slate-500">
            Limit {maxPingMs} ms
          </span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-32 w-full"
            role="img"
            aria-label="Ping latency trend chart"
          >
            <line
              x1={padX}
              y1={pingThresholdY}
              x2={width - padX}
              y2={pingThresholdY}
              stroke="#b45309"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            {pingPath ? (
              <path
                d={pingPath}
                fill="none"
                stroke="#166534"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <text x={width / 2} y={height / 2} textAnchor="middle" fill="#64748b" fontSize="14">
                Collecting ping samples...
              </text>
            )}
          </svg>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-800">TPS history</span>
          <span className="font-mono tabular-nums text-slate-500">
            Min {minTps.toFixed(1)} / 20.0
          </span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-32 w-full"
            role="img"
            aria-label="Server TPS trend chart"
          >
            <line
              x1={padX}
              y1={tpsThresholdY}
              x2={width - padX}
              y2={tpsThresholdY}
              stroke="#b45309"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            {tpsPath ? (
              <path
                d={tpsPath}
                fill="none"
                stroke="#0f172a"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <text x={width / 2} y={height / 2} textAnchor="middle" fill="#64748b" fontSize="14">
                Waiting for server time packets...
              </text>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}
