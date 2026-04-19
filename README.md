# Study Planner + Auto Notes AI Agent

An AI agent that builds personalized study plans, turns PDFs and YouTube videos into structured notes, reminds students with spaced-repetition, and tracks progress.

> **Status:** full-stack scaffold. All services boot via `docker compose`; AI calls work as soon as you drop a Groq API key into `.env`. Flowise + n8n are wired in and ready for you to import the included flow/workflow JSONs.

## Architecture

```
User ─▶ React (Vite)  ──▶  FastAPI  ──▶  n8n (automation)  ──▶  Flowise (AI)
                                │             │                      │
                                ▼             ▼                      ▼
                          Postgres       Scheduled jobs         Groq / Whisper
                          MongoDB        (reminders, jobs)      Pinecone (opt)
                          Redis
```

- **Backend:** FastAPI (Python 3.11), SQLAlchemy → Postgres, Motor → MongoDB, redis-py → Redis
- **Frontend:** React + Vite + TypeScript + TailwindCSS
- **AI:** Groq (Llama-3 + Whisper-large-v3) by default; swap `LLM_PROVIDER=openai` for GPT-4
- **Orchestration:** Flowise (visual agent builder) + n8n (automation)
- **Storage:** Postgres (relational), MongoDB (notes), Redis (cache/queues), optional Pinecone (vectors)
- **Media:** yt-dlp + ffmpeg for YouTube → audio → transcript

## Quick Start

1. **Clone & configure**
   ```bash
   git clone https://github.com/Rajahmed2809/study-planner-ai-agent.git
   cd study-planner-ai-agent
   cp .env.example .env
   # edit .env: add GROQ_API_KEY at minimum
   ```
2. **Boot the stack**
   ```bash
   docker compose up -d --build
   ```
3. **Open the apps**
   - Web app: http://localhost:3000
   - API docs: http://localhost:8000/docs
   - n8n: http://localhost:5678 (admin / changeme)
   - Flowise: http://localhost:3100 (admin / changeme)
4. **Import flows** (one-time)
   - In **n8n** → Workflows → Import from file → `infra/n8n/daily-reminders.json`
   - In **Flowise** → Chatflows → Load Chatflow → `infra/flowise/study-planner-agent.json`

## Features

| Feature | Endpoint | Status |
|---|---|---|
| Create study plan | `POST /api/plans` | ✓ |
| List / get / adjust plan | `GET/PUT /api/plans/:id`, `POST /api/plans/:id/adjust` | ✓ |
| PDF / text → notes | `POST /api/notes/upload` | ✓ |
| YouTube → notes | `POST /api/videos/process` | ✓ (async job) |
| Progress log | `POST /api/progress/log` | ✓ |
| Daily reminders | n8n cron → `POST /api/reminders/dispatch` | ✓ |
| Spaced repetition (SM-2) | internal | ✓ |

## Environment Variables

See [`.env.example`](./.env.example). Minimum to start generating plans & notes:

```
GROQ_API_KEY=gsk_...
```

## Project Layout

```
backend/           FastAPI app
  app/
    main.py
    db.py
    models/        SQLAlchemy + Pydantic schemas
    routes/        plans, notes, videos, progress, reminders
    services/      llm, transcription, spaced_repetition, video_pipeline
    prompts/       system prompts for agents
frontend/          React + Vite app
  src/
    pages/        Dashboard, PlanCreator, NotesLibrary, VideoNotes, Progress
    components/
    lib/          api client
infra/
  n8n/            importable workflow JSON
  flowise/        importable chatflow JSON
  postgres/       init.sql
docker-compose.yml
```

## Development (without Docker)

```bash
# backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload

# frontend
cd frontend
npm install && npm run dev
```

## Roadmap

- [ ] WhatsApp reminders via Twilio
- [ ] Voice input
- [ ] Gamification (streaks, badges)
- [ ] AI tutor mode (RAG over your notes)
- [ ] Collaborative study groups
- [ ] Notion / Obsidian / Anki export

## License

MIT
