export default function ActivityList({ activities = [] }) {
  if (!activities.length) {
    return <div className="text-sm text-gray-400">No recent activity</div>;
  }

  return (
    <ul className="space-y-3">
      {activities.map((a, idx) => (
        <li key={a.id || idx} className="flex items-start gap-3">
          <div className="mt-1 text-sm text-gray-500">•</div>
          <div>
            <div className="text-sm text-gray-700">{a.text}</div>
            <div className="text-xs text-gray-400">{a.time}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}
