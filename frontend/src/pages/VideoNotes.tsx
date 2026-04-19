import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type User, type VideoJob } from "../lib/api";
import { Button, Card, Input, Label } from "../components/Card";

export default function VideoNotes({ user }: { user: User }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [job, setJob] = useState<VideoJob | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const j = await api.startVideo({ user_id: user.id, url, title: title || undefined });
      setJob(j);
      if (timer.current) window.clearInterval(timer.current);
      timer.current = window.setInterval(async () => {
        try {
          const next = await api.videoStatus(j.job_id);
          setJob(next);
          if (next.status === "done" || next.status === "error") {
            if (timer.current) window.clearInterval(timer.current);
          }
        } catch { /* ignore */ }
      }, 2000);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const pct = job ? Math.round(job.progress * 100) : 0;

  return (
    <div className="space-y-4">
      <Card title="YouTube → Notes">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>YouTube URL</Label>
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              required
            />
          </div>
          <div>
            <Label>Title (optional)</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <Button type="submit" disabled={!!job && job.status !== "done" && job.status !== "error"}>
            Transcribe & summarize
          </Button>
        </form>
      </Card>

      {err && <p className="text-sm text-red-600">{err}</p>}

      {job && (
        <Card title="Processing job">
          <div className="text-sm mb-2">
            Status: <span className="font-medium">{job.status}</span>{" "}
            <span className="text-slate-400">({pct}%)</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div className="bg-brand-600 h-2" style={{ width: `${pct}%` }} />
          </div>
          {job.status === "done" && job.note_id && (
            <Link to={`/notes/${job.note_id}`} className="text-sm text-brand-600 mt-3 inline-block">
              Open generated notes →
            </Link>
          )}
          {job.status === "error" && (
            <div className="text-sm text-red-600 mt-2">{job.error}</div>
          )}
          <div className="text-xs text-slate-500 mt-3">
            Tip: processing a 20-min video usually takes ~1-2 minutes.
          </div>
        </Card>
      )}
    </div>
  );
}
