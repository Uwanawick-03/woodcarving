import { useEffect, useMemo, useState } from "react";
import StatCard from "./components/StatCard";
import ChartCard from "./components/ChartCard";
import ActivityList from "./components/ActivityList";
import QuickActions from "./components/QuickActions";
import { api } from "./services/apiClient";

export default function Dashboard({ onNavigate }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboard, setDashboard] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await api.get("/dashboard");
        if (!alive) return;
        setDashboard(data);
      } catch (e) {
        if (!alive) return;
        setError(e?.message || "Failed to load dashboard");
      } finally {
          if (alive) {
            setLoading(false);
          }
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  const stats = useMemo(() => {
    const fmtLkr = (n) => `LKR ${Number(n || 0).toLocaleString()}`;
    return [
      {
        title: "Total Sales",
        value: fmtLkr(dashboard?.totalSales),
        icon: "💰",
        color: "bg-amber-500/10 text-amber-500"
      },
      {
        title: "Orders",
        value: Number(dashboard?.orders || 0).toLocaleString(),
        icon: "📦",
        color: "bg-sky-500/10 text-sky-500"
      },
      {
        title: "Customers",
        value: Number(dashboard?.customers || 0).toLocaleString(),
        icon: "👥",
        color: "bg-emerald-500/10 text-emerald-500"
      },
      {
        title: "Stock Value",
        value: fmtLkr(dashboard?.stockValue),
        icon: "🏷️",
        color: "bg-violet-500/10 text-violet-500"
      }
    ];
  }, [dashboard]);

  return (
    <div className="p-6">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800">Dashboard</h1>
          <p className="text-sm text-gray-500">Welcome back — here's an overview of recent activity.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-sm text-gray-500">Today</div>
            <div className="text-lg font-medium text-gray-800">Dec 15, 2025</div>
          </div>
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 text-red-700 text-sm px-4 py-3 border border-red-100">
          {error}
        </div>
      )}

      {/* Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map((s, i) => (
          <StatCard key={i} title={s.title} value={loading ? "..." : s.value} icon={s.icon} color={s.color} />
        ))}
      </section>

      {/* Main content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <ChartCard loading={loading} points={dashboard?.salesLast30Days || []} />
          <div className="bg-white rounded-lg shadow-sm p-4">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Recent Orders</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm text-left divide-y divide-gray-100">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2">Order ID</th>
                    <th className="px-3 py-2">Customer</th>
                    <th className="px-3 py-2">Amount</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {!loading && (!dashboard?.recentOrders || dashboard.recentOrders.length === 0) && (
                    <tr>
                      <td className="px-3 py-3 text-gray-400" colSpan={5}>
                        No recent orders
                      </td>
                    </tr>
                  )}

                  {(dashboard?.recentOrders || []).map((o) => (
                    <tr key={o.id}>
                      <td className="px-3 py-2">#{o.id}</td>
                      <td className="px-3 py-2">{o.customer}</td>
                      <td className="px-3 py-2">LKR {Number(o.amount || 0).toLocaleString()}</td>
                      <td className="px-3 py-2">{o.status}</td>
                      <td className="px-3 py-2">{o.date || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="space-y-6">
          <div className="bg-white rounded-lg shadow-sm p-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-3">Quick Actions</h3>
            <QuickActions onNavigate={onNavigate} />
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-3">Recent Activity</h3>
            <ActivityList activities={dashboard?.recentActivity || []} />
          </div>
        </aside>
      </div>
    </div>
  );
}