# Architecture

## Service Map

```
┌──────────┐     ┌──────────┐     ┌────────────┐
│ Frontend │────▶│ Backend  │────▶│ Postgres   │
│ (React)  │     │ (FastAPI)│     │  Mongo     │
└──────────┘     │          │     │  Redis     │
                 │          │     └────────────┘
                 │          │
                 │          │     ┌────────────┐
                 │          │────▶│ Groq LLM   │
                 │          │     │ Groq Whisp │
                 │          │     └────────────┘
                 │          │
                 │          │     ┌────────────┐
                 │          │────▶│ Pinecone   │ (optional)
                 │          │     └────────────┘
                 └──────────┘
                       ▲
                       │  scheduled
                 ┌──────────┐
                 │   n8n    │ cron → /api/reminders/dispatch
                 └──────────┘
                       │
                 ┌──────────┐
                 │ Flowise  │ visual agent designer (optional)
                 └──────────┘
```

## Data Stores

| Store      | Purpose                                         |
| ---------- | ----------------------------------------------- |
| Postgres   | Users, plans, subjects, schedule, progress logs |
| MongoDB    | Generated notes + transcripts                   |
| Redis      | Background job state (video pipeline)           |
| Pinecone   | (optional) vector search over notes             |

## Key Flows

### Creating a study plan
1. Frontend `POST /api/plans` with subjects, exam date, hours.
2. Backend validates (exam date in future) and calls `services/planner.generate_plan_json`.
3. Planner asks LLM for a JSON schedule using `STUDY_PLANNER_SYSTEM_PROMPT`.
4. Plan + subjects + schedule items are persisted to Postgres.
5. Frontend redirects to plan detail page.

### YouTube → Notes
1. Frontend `POST /api/videos/process` with YouTube URL.
2. Backend enqueues a job in Redis and spawns a background task.
3. Background task: `yt-dlp` → mp3 → Whisper (verbose_json + segments) → LLM summary.
4. Note doc written to Mongo; status updated in Redis.
5. Frontend polls `/api/videos/status/{jobId}` every 2s.

### Reminders
1. n8n cron at 06:00 local hits `/api/reminders/dispatch`.
2. Backend walks users, builds a per-user context (today's schedule + overdue items), asks LLM to write a motivational message.
3. Reminder persisted to Postgres; channels (email/push/WhatsApp) are currently stubs.

## Extension Points

- **Auth:** add `routes/auth.py` with JWT + dependency injection into routes (currently single-user demo).
- **Vector search:** call Pinecone upsert from `services/notes.save_note` and expose `/api/search`.
- **Workers:** swap the FastAPI `BackgroundTasks` in `routes/videos.py` for Celery/RQ when scale demands.
- **WhatsApp:** add a channel in `routes/reminders._dispatch` (Twilio or Meta Cloud API).
