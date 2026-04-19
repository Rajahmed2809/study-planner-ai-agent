import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type NoteSummary, type Plan, type ProgressStats, type User } from "../lib/api";
import { Button, Card } from "../components/Card";

export default function Dashboard({ user }: { user: User }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [stats, setStats] = useState<ProgressStats | null>(null);

  useEffect(() => {
    api.listPlans(user.id).then(setPlans).catch(() => {});
    api.listNotes(user.id).then(setNotes).catch(() => {});
    api.getProgress(user.id).then(setStats).catch(() => {});
  }, [user.id]);

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-3 gap-4">
        <Card title="Active Plans">
          <div className="text-3xl font-semibold">{plans.filter((p) => p.status === "active").length}</div>
          <Link to="/plan/new" className="text-sm text-brand-600">+ New plan</Link>
        </Card>
        <Card title="Notes in library">
          <div className="text-3xl font-semibold">{notes.length}</div>
          <Link to="/notes" className="text-sm text-brand-600">View all →</Link>
        </Card>
        <Card title="Completion (30d)">
          <div className="text-3xl font-semibold">
            {stats ? Math.round(stats.completion_percentage) : 0}%
          </div>
          <div className="text-xs text-slate-500">
            {stats?.sessions ?? 0} sessions · {stats?.total_minutes ?? 0} min
          </div>
        </Card>
      </div>

      <Card
        title="Your plans"
        actions={
          <Link to="/plan/new">
            <Button variant="secondary">New plan</Button>
          </Link>
        }
      >
        {plans.length === 0 ? (
          <div className="text-sm text-slate-500">No plans yet — start by creating your first study plan.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {plans.map((p) => (
              <li key={p.id} className="py-3 flex items-center justify-between">
                <div>
                  <Link to={`/plan/${p.id}`} className="font-medium hover:underline">
                    {p.title}
                  </Link>
                  <div className="text-xs text-slate-500">
                    Exam {p.exam_date} · {p.total_days} days · {p.status}
                  </div>
                </div>
                <Link to={`/plan/${p.id}`} className="text-sm text-brand-600">
                  Open →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Recent notes">
        {notes.length === 0 ? (
          <div className="text-sm text-slate-500">Upload a PDF or paste a YouTube link to generate notes.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notes.slice(0, 6).map((n) => (
              <li key={n.id} className="py-2 flex justify-between items-center">
                <Link to={`/notes/${n.id}`} className="hover:underline">
                  {n.title}
                </Link>
                <span className="text-xs text-slate-400">{n.source_type}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
