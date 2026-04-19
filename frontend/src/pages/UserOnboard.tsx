import { useState } from "react";
import { api, type LearningStyle, type User } from "../lib/api";
import { Button, Card, Input, Label } from "../components/Card";

export default function UserOnboard({ onCreated }: { onCreated: (u: User) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [hours, setHours] = useState(2);
  const [style, setStyle] = useState<LearningStyle>("visual");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const user = await api.createUser({
        name,
        email,
        study_hours_per_day: hours,
        learning_style: style,
      });
      onCreated(user);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <Card title="Welcome 👋" className="w-full max-w-md">
        <p className="text-sm text-slate-600 mb-4">
          Tell us about yourself so the agent can personalize your study plans.
        </p>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <Label>Daily study hours</Label>
            <Input
              type="number"
              min={0.5}
              step={0.5}
              value={hours}
              onChange={(e) => setHours(parseFloat(e.target.value))}
            />
          </div>
          <div>
            <Label>Learning style</Label>
            <select
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
              value={style}
              onChange={(e) => setStyle(e.target.value as LearningStyle)}
            >
              <option value="visual">Visual (diagrams, charts)</option>
              <option value="auditory">Auditory (videos, lectures)</option>
              <option value="kinesthetic">Kinesthetic (practice, problems)</option>
              <option value="reading">Reading (textbook)</option>
            </select>
          </div>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Creating…" : "Get started"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
