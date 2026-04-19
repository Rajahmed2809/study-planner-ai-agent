import { useEffect, useState } from "react";
import { api, type ProgressStats, type Reminder, type User } from "../lib/api";
import { Button, Card } from "../components/Card";

export default function ProgressPage({ user }: { user: User }) {
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [dispatching, setDispatching] = useState(false);

  async function refresh() {
    const [s, r] = await Promise.all([api.getProgress(user.id), api.listReminders(user.id)]);
    setStats(s);
    setReminders(r);
  }

  useEffect(() => {
    refresh().catch(() => {});
  }, [user.id]);

  return (
    <div className="space-y-4">
      <Card title="Progress (last 30 days)">
        {!stats ? (
          <div className="text-sm text-slate-500">Loading…</div>
        ) : (
          <div className="grid md:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-slate-500">Total time</div>
              <div className="text-2xl font-semibold">{stats.total_minutes} min</div>
            </div>
            <div>
              <div className="text-slate-500">Sessions</div>
              <div className="text-2xl font-semibold">{stats.sessions}</div>
            </div>
            <div>
              <div className="text-slate-500">Avg quiz score</div>
              <div className="text-2xl font-semibold">
                {stats.average_score != null ? stats.average_score.toFixed(1) : "—"}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Plan completion</div>
              <div className="text-2xl font-semibold">{Math.round(stats.completion_percentage)}%</div>
            </div>
          </div>
        )}
      </Card>

      {stats && stats.by_subject.length > 0 && (
        <Card title="By subject">
          <ul className="text-sm space-y-1">
            {stats.by_subject.map((s) => (
              <li key={s.subject} className="flex justify-between border-b border-slate-100 py-1">
                <span>{s.subject}</span>
                <span className="text-slate-600">
                  {s.minutes} min · avg {s.average_score.toFixed(1)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card
        title="Reminders"
        actions={
          <Button
            variant="secondary"
            disabled={dispatching}
            onClick={async () => {
              setDispatching(true);
              try {
                await api.dispatchReminders(user.id);
                await refresh();
              } finally {
                setDispatching(false);
              }
            }}
          >
            {dispatching ? "Generating…" : "Send test reminder"}
          </Button>
        }
      >
        {reminders.length === 0 ? (
          <div className="text-sm text-slate-500">No reminders yet. Click above to generate one using AI.</div>
        ) : (
          <ul className="space-y-2 text-sm">
            {reminders.map((r) => (
              <li key={r.id} className="border border-slate-100 rounded-md p-3">
                <div className="text-xs text-slate-400 mb-1">
                  {new Date(r.scheduled_time).toLocaleString()} · {r.channel}
                </div>
                <div className="whitespace-pre-line">{r.content}</div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
