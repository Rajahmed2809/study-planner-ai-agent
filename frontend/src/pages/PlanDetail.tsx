import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, type PlanDetail } from "../lib/api";
import { Button, Card } from "../components/Card";

export default function PlanDetailPage() {
  const { id } = useParams();
  const [plan, setPlan] = useState<PlanDetail | null>(null);
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.getPlan(id).then(setPlan).catch(() => {});
  }, [id]);

  if (!plan) return <div className="text-slate-500">Loading…</div>;

  const byDate = new Map<string, typeof plan.schedule_items>();
  for (const si of plan.schedule_items) {
    const arr = byDate.get(si.scheduled_date) ?? [];
    arr.push(si);
    byDate.set(si.scheduled_date, arr);
  }
  const dates = [...byDate.keys()].sort();

  return (
    <div className="space-y-4">
      <Card
        title={plan.title}
        actions={
          <Button
            variant="secondary"
            disabled={adjusting}
            onClick={async () => {
              setAdjusting(true);
              try {
                await api.adjustPlan(plan.id, "user_requested");
                const fresh = await api.getPlan(plan.id);
                setPlan(fresh);
              } finally {
                setAdjusting(false);
              }
            }}
          >
            {adjusting ? "Re-planning…" : "AI re-plan"}
          </Button>
        }
      >
        <div className="grid md:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-slate-500">Exam date</div>
            <div className="font-medium">{plan.exam_date}</div>
          </div>
          <div>
            <div className="text-slate-500">Start</div>
            <div className="font-medium">{plan.start_date}</div>
          </div>
          <div>
            <div className="text-slate-500">Total days</div>
            <div className="font-medium">{plan.total_days}</div>
          </div>
          <div>
            <div className="text-slate-500">Status</div>
            <div className="font-medium">{plan.status}</div>
          </div>
        </div>
      </Card>

      <Card title="Subjects">
        <div className="flex flex-wrap gap-2">
          {plan.subjects.map((s) => (
            <span
              key={s.id}
              className="px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-sm border border-brand-100"
            >
              {s.name} · diff {s.difficulty}/5 · w{s.weight}
            </span>
          ))}
        </div>
      </Card>

      <Card title="Schedule">
        {dates.length === 0 ? (
          <div className="text-sm text-slate-500">
            The AI returned no schedule items. Try regenerating the plan.
          </div>
        ) : (
          <div className="space-y-4">
            {dates.map((d) => (
              <div key={d}>
                <h3 className="font-medium text-sm text-slate-800 mb-1">{d}</h3>
                <ul className="space-y-1 text-sm">
                  {byDate.get(d)!.map((si) => (
                    <li key={si.id} className="border border-slate-100 rounded-md p-2">
                      <div className="flex justify-between text-slate-800">
                        <span>
                          {(si.ai_recommendations.topics ?? []).join(", ") || "(study block)"}{" "}
                          <span className="text-slate-400 text-xs">({si.duration_minutes} min)</span>
                        </span>
                        <span className="text-xs text-slate-500">{si.status}</span>
                      </div>
                      {si.notes && (
                        <div className="text-xs text-slate-500 whitespace-pre-line mt-1">{si.notes}</div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
