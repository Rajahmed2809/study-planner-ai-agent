import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type NoteSummary, type User } from "../lib/api";
import { Button, Card, Input, Label } from "../components/Card";

export default function NotesLibrary({ user }: { user: User }) {
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [textTitle, setTextTitle] = useState("");
  const [pdfTitle, setPdfTitle] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function refresh() {
    const list = await api.listNotes(user.id);
    setNotes(list);
  }

  useEffect(() => {
    refresh().catch(() => {});
  }, [user.id]);

  async function submitText(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !textTitle.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await api.createTextNote({ user_id: user.id, title: textTitle, text });
      setText("");
      setTextTitle("");
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitPdf(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !pdfTitle.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await api.uploadPdf(user.id, pdfTitle, file);
      setFile(null);
      setPdfTitle("");
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card title="Generate notes from text">
        <form onSubmit={submitText} className="space-y-3">
          <div>
            <Label>Title</Label>
            <Input value={textTitle} onChange={(e) => setTextTitle(e.target.value)} required />
          </div>
          <div>
            <Label>Paste text / article / chapter</Label>
            <textarea
              className="w-full h-40 px-3 py-2 border border-slate-300 rounded-md text-sm"
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Generating…" : "Generate notes"}
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Upload a PDF">
        <form onSubmit={submitPdf} className="space-y-3">
          <div>
            <Label>Title</Label>
            <Input value={pdfTitle} onChange={(e) => setPdfTitle(e.target.value)} required />
          </div>
          <div>
            <Label>PDF file</Label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <Button type="submit" disabled={busy || !file}>
            {busy ? "Processing…" : "Upload & summarize"}
          </Button>
        </form>
      </Card>

      {err && <p className="text-sm text-red-600">{err}</p>}

      <Card title="Your notes">
        {notes.length === 0 ? (
          <div className="text-sm text-slate-500">No notes yet.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notes.map((n) => (
              <li key={n.id} className="py-3 flex items-center justify-between">
                <div>
                  <Link to={`/notes/${n.id}`} className="font-medium hover:underline">
                    {n.title}
                  </Link>
                  <div className="text-xs text-slate-500">
                    {n.source_type} · {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
                <Link to={`/notes/${n.id}`} className="text-sm text-brand-600">
                  Open →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
