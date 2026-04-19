import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import engine
from .models import Base
from .routes import notes, plans, progress, reminders, users, videos

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(
    title="Study Planner + Auto Notes AI Agent",
    version="0.1.0",
    description="AI agent that plans your study, takes notes from videos and PDFs, and reminds you to review.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)


@app.get("/")
def root():
    return {
        "name": "study-planner-ai-agent",
        "version": "0.1.0",
        "provider": settings.llm_provider,
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(users.router)
app.include_router(plans.router)
app.include_router(notes.router)
app.include_router(videos.router)
app.include_router(progress.router)
app.include_router(reminders.router)
