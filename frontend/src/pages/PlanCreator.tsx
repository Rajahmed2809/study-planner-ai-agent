import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type SubjectInput, type User } from "../lib/api";
import { Button, Card, Input, Label } from "../components/Card";

export default function PlanCreator({ user }: { user: User }) {
  const nav = useNavigate();
  const [title, setTitle] = useState("Exam prep");
  const [examDate, setExamDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 21);
    return d.toISOString().slice(0, 10);
  });
  const [hours, setHours] = useState(user.study_hours_per_day);
  const [subjects, setSubjects] = useState<SubjectInput[]>([
    { name: "", difficulty: 3, weight: 1 },
  ]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function updateSubject(i: number, patch: Partial<SubjectInput>) {
    setSubjects((s) => s.map((sub, idx) => (idx === i ? { ...sub, ...patch } : sub)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const plan = await api.createPlan({
        user_id: user.id,
        title,
        exam_date: examDate,
        hours_per_day: hours,
        learning_style: user.learning_style,
        subjects: subjects.filter((s) => s.name.trim()),
      });
      nav(`/plan/${plan.id}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Create a study plan">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid md:grid-cols-3 gap-3">
          <div>
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div>
            <Label>Exam date</Label>
            <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} required />
          </div>
          <div>
            <Label>Hours per day</Label>
            <Input
              type="number"
              min={0.5}
              step={0.5}
              value={hours}
              onChange={(e) => setHours(parseFloat(e.target.value))}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <Label>Subjects</Label>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSubjects((s) => [...s, { name: "", difficulty: 3, weight: 1 }])}
            >
              + Add subject
            </Button>
          </div>
          <div className="space-y-2">
            {subjects.map((s, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-6">
                  <Input
                    placeholder="e.g. Thermodynamics"
                    value={s.name}
                    onChange={(e) => updateSubject(i, { name: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={s.difficulty}
                    title="Difficulty 1-5"
                    onChange={(e) => updateSubject(i, { difficulty: parseInt(e.target.value) })}
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    type="number"
                    min={0.25}
                    step={0.25}
                    value={s.weight}
                    title="Weight"
                    onChange={(e) => updateSubject(i, { weight: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="col-span-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setSubjects((subs) => subs.filter((_, idx) => idx !== i))}
                  >
                    ✕
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Difficulty 1-5 (5 = hardest). Weight is relative — higher means more study time.
          </p>
        </div>

        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>
            {busy ? "Generating plan…" : "Generate plan"}
          </Button>
        </div>
        {busy && (
          <p className="text-xs text-slate-500">
            The AI is building your day-by-day schedule. This can take ~15-30s.
          </p>
        )}
      </form>
    </Card>
  );
}
