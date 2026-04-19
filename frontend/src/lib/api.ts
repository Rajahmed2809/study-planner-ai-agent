const API_BASE = (import.meta.env.VITE_API_BASE_URL as string) || "http://localhost:8000";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (init.body && !(init.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // users
  listUsers: () => request<User[]>("/api/users"),
  createUser: (body: NewUser) =>
    request<User>("/api/users", { method: "POST", body: JSON.stringify(body) }),

  // plans
  createPlan: (body: NewPlan) =>
    request<Plan>("/api/plans", { method: "POST", body: JSON.stringify(body) }),
  listPlans: (userId?: string) =>
    request<Plan[]>(`/api/plans${userId ? `?user_id=${userId}` : ""}`),
  getPlan: (planId: string) => request<PlanDetail>(`/api/plans/${planId}`),
  adjustPlan: (planId: string, reason: string) =>
    request<{ updated_plan: unknown }>(`/api/plans/${planId}/adjust`, {
      method: "POST",
      body: JSON.stringify({ reason, hints: {} }),
    }),

  // notes
  listNotes: (userId?: string) =>
    request<NoteSummary[]>(`/api/notes${userId ? `?user_id=${userId}` : ""}`),
  getNote: (id: string) => request<Note>(`/api/notes/${id}`),
  createTextNote: (body: { user_id: string; title: string; text: string }) =>
    request<{ id: string; content: NoteContent }>("/api/notes/text", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  uploadPdf: async (userId: string, title: string, file: File) => {
    const fd = new FormData();
    fd.append("user_id", userId);
    fd.append("title", title);
    fd.append("file", file);
    return request<{ id: string; content: NoteContent }>("/api/notes/upload", {
      method: "POST",
      body: fd,
    });
  },

  // videos
  startVideo: (body: { user_id: string; url: string; title?: string }) =>
    request<VideoJob>("/api/videos/process", { method: "POST", body: JSON.stringify(body) }),
  videoStatus: (jobId: string) => request<VideoJob>(`/api/videos/status/${jobId}`),

  // progress
  logProgress: (body: ProgressEntry) =>
    request<{ id: string }>("/api/progress/log", { method: "POST", body: JSON.stringify(body) }),
  getProgress: (userId: string, sinceDays = 30) =>
    request<ProgressStats>(`/api/progress?user_id=${userId}&since_days=${sinceDays}`),

  // reminders
  dispatchReminders: (userId?: string) =>
    request<{ dispatched: number; details: Array<{ user_id: string; message?: string; error?: string }> }>(
      "/api/reminders/dispatch",
      { method: "POST", body: JSON.stringify({ user_id: userId ?? null }) }
    ),
  listReminders: (userId: string) =>
    request<Reminder[]>(`/api/reminders?user_id=${userId}`),
};

export type LearningStyle = "visual" | "auditory" | "kinesthetic" | "reading";

export interface NewUser {
  email: string;
  name: string;
  timezone?: string;
  study_hours_per_day?: number;
  learning_style?: LearningStyle;
}

export interface User {
  id: string;
  email: string;
  name: string;
  timezone: string;
  study_hours_per_day: number;
  learning_style: LearningStyle;
  created_at: string;
}

export interface SubjectInput {
  name: string;
  difficulty: number;
  weight: number;
  description?: string;
  prerequisites?: string[];
}

export interface NewPlan {
  user_id: string;
  title: string;
  exam_date: string;
  subjects: SubjectInput[];
  hours_per_day: number;
  learning_style: LearningStyle;
}

export interface Plan {
  id: string;
  user_id: string;
  title: string;
  exam_date: string;
  start_date: string;
  status: string;
  total_days: number;
  difficulty_level: string;
  meta: unknown;
}

export interface ScheduleItem {
  id: string;
  subject_id: string | null;
  scheduled_date: string;
  duration_minutes: number;
  status: string;
  completion_percentage: number;
  notes: string;
  ai_recommendations: { topics?: string[]; resources?: string[] };
}

export interface Subject {
  id: string;
  name: string;
  weight: number;
  difficulty: number;
  order: number;
}

export interface PlanDetail extends Plan {
  subjects: Subject[];
  schedule_items: ScheduleItem[];
}

export interface NoteContent {
  summary?: { short?: string; detailed?: string; key_points?: string[] };
  structured_notes?: {
    concepts?: Array<{ term: string; definition: string; importance: number }>;
    sections?: Array<{ title: string; content: string; start_time?: number; end_time?: number }>;
  };
  flashcards?: Array<{ front: string; back: string; difficulty?: string }>;
  memorization?: string[];
}

export interface NoteSummary {
  id: string;
  user_id: string;
  title: string;
  source_type: "pdf" | "youtube" | "text";
  source_url?: string;
  created_at: string;
  content: NoteContent;
}

export interface Note extends NoteSummary {
  transcript?: { text: string; segments: Array<{ start: number; end: number; text: string }> };
}

export interface VideoJob {
  job_id: string;
  status: "queued" | "downloading" | "transcribing" | "summarizing" | "done" | "error";
  progress: number;
  note_id?: string | null;
  error?: string | null;
}

export interface ProgressEntry {
  user_id: string;
  subject_id?: string | null;
  log_type: "study" | "quiz" | "review";
  duration_minutes: number;
  score?: number | null;
  difficulty_rating?: number | null;
}

export interface ProgressStats {
  total_minutes: number;
  sessions: number;
  average_score: number | null;
  completion_percentage: number;
  by_subject: Array<{ subject: string; minutes: number; average_score: number }>;
}

export interface Reminder {
  id: string;
  type: string;
  content: string;
  sent: boolean;
  opened: boolean;
  channel: string;
  scheduled_time: string;
}
