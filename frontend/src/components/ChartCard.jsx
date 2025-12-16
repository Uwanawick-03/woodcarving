export default function ChartCard({ loading, points }) {
  const safePoints = Array.isArray(points) ? points : [];

  const values = safePoints.map(p => Number(p?.total || 0));
  const max = values.length ? Math.max(...values) : 0;

  const w = 720;
  const h = 220;
  const padX = 24;
  const padY = 18;

  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const getX = (i, n) => {
    if (n <= 1) return padX;
    return padX + (innerW * i) / (n - 1);
  };

  const getY = (v) => {
    const denom = max > 0 ? max : 1;
    return padY + innerH - (innerH * v) / denom;
  };

  const poly = safePoints
    .map((p, i) => `${getX(i, safePoints.length)},${getY(Number(p?.total || 0))}`)
    .join(" ");

  const lastTotal = safePoints.length ? Number(safePoints[safePoints.length - 1]?.total || 0) : 0;

  return (
    <div className="bg-white rounded-lg shadow-sm p-4">
      <h2 className="text-lg font-semibold text-gray-800 mb-3">Sales (Last 30 days)</h2>
      <div className="h-64 flex items-center justify-center rounded-md bg-gradient-to-r from-indigo-50 to-white border border-dashed border-gray-100 overflow-hidden">
        {loading ? (
          <div className="text-center text-sm text-gray-400">Loading chart...</div>
        ) : safePoints.length === 0 ? (
          <div className="text-center text-sm text-gray-400">No sales data for the last 30 days</div>
        ) : (
          <div className="w-full">
            <div className="flex items-center justify-between px-4 pt-3">
              <div className="text-xs text-gray-500">Daily invoice totals</div>
              <div className="text-xs text-gray-700">Latest: <span className="font-semibold">LKR {lastTotal.toLocaleString()}</span></div>
            </div>
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56" preserveAspectRatio="none" role="img" aria-label="Sales last 30 days chart">
              <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="#e5e7eb" strokeWidth="2" />
              <line x1={padX} y1={padY} x2={padX} y2={h - padY} stroke="#e5e7eb" strokeWidth="2" />

              <polyline
                fill="none"
                stroke="#6366f1"
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={poly}
              />

              {safePoints.map((p, i) => {
                const x = getX(i, safePoints.length);
                const y = getY(Number(p?.total || 0));
                return <circle key={p?.date || i} cx={x} cy={y} r={3} fill="#6366f1" />;
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
