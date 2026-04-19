import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, type Note } from "../lib/api";
import { Card } from "../components/Card";

function fmtTime(s?: number) {
  if (s == null) return "";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

export default function NoteDetail() {
  const { id } = useParams();
  const [note, setNote] = useState<Note | null>(null);
  const [tab, setTab] = useState<"summary" | "concepts" | "sections" | "flashcards" | "transcript">("summary");

  useEffect(() => {
    if (!id) return;
    api.getNote(id).then(setNote).catch(() => {});
  }, [id]);

  if (!note) return <div className="text-slate-500">Loading…</div>;

  const c = note.content ?? {};
  const tabs = [
    { id: "summary", label: "Summary" },
    { id: "concepts", label: "Key concepts" },
    { id: "sections", label: "Sections" },
    { id: "flashcards", label: "Flashcards" },
  ] as const;
  const allTabs = note.transcript ? [...tabs, { id: "transcript", label: "Transcript" } as const] : tabs;

  return (
    <div className="space-y-4">
      <Card title={note.title}>
        <div className="text-xs text-slate-500 mb-3">
          {note.source_type} · {note.source_url ?? "—"} · {new Date(note.created_at).toLocaleString()}
        </div>
        <div className="flex gap-1 mb-3 border-b border-slate-100">
          {allTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 text-sm border-b-2 ${
                tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "summary" && (
          <div className="space-y-4 text-sm">
            {c.summary?.short && (
              <div>
                <div className="text-xs uppercase text-slate-400 mb-1">TL;DR</div>
                <p>{c.summary.short}</p>
              </div>
            )}
            {c.summary?.detailed && (
              <div>
                <div className="text-xs uppercase text-slate-400 mb-1">Detailed summary</div>
                <p className="whitespace-pre-line">{c.summary.detailed}</p>
              </div>
            )}
            {c.summary?.key_points && c.summary.key_points.length > 0 && (
              <div>
                <div className="text-xs uppercase text-slate-400 mb-1">Key points</div>
                <ul className="list-disc ml-6">
                  {c.summary.key_points.map((kp, i) => (
                    <li key={i}>{kp}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === "concepts" && (
          <ul className="space-y-3 text-sm">
            {(c.structured_notes?.concepts ?? []).map((k, i) => (
              <li key={i} className="border-l-4 border-brand-500 pl-3">
                <div className="font-medium">{k.term}</div>
                <div className="text-slate-600">{k.definition}</div>
                <div className="text-xs text-slate-400">Importance: {k.importance}/10</div>
              </li>
            ))}
          </ul>
        )}

        {tab === "sections" && (
          <div className="space-y-4 text-sm">
            {(c.structured_notes?.sections ?? []).map((s, i) => (
              <div key={i}>
                <div className="font-medium">
                  {s.title}{" "}
                  {s.start_time != null && (
                    <span className="text-xs text-slate-400">
                      ({fmtTime(s.start_time)} – {fmtTime(s.end_time)})
                    </span>
                  )}
                </div>
                <div className="whitespace-pre-line text-slate-700">{s.content}</div>
              </div>
            ))}
          </div>
        )}

        {tab === "flashcards" && (
          <div className="grid md:grid-cols-2 gap-3">
            {(c.flashcards ?? []).map((f, i) => (
              <div key={i} className="border border-slate-200 rounded-md p-3">
                <div className="text-xs text-slate-400">Q</div>
                <div className="font-medium mb-2">{f.front}</div>
                <div className="text-xs text-slate-400">A</div>
                <div className="text-slate-700">{f.back}</div>
              </div>
            ))}
          </div>
        )}

        {tab === "transcript" && note.transcript && (
          <div className="text-sm space-y-2 max-h-[500px] overflow-y-auto">
            {note.transcript.segments.map((s, i) => (
              <div key={i} className="flex gap-3">
                <span className="text-xs text-slate-400 w-14 shrink-0">{fmtTime(s.start)}</span>
                <span>{s.text}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
