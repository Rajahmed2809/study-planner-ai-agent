import { useEffect, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { api, type User } from "./lib/api";
import { getStoredUser, setStoredUser } from "./lib/currentUser";
import Dashboard from "./pages/Dashboard";
import PlanCreator from "./pages/PlanCreator";
import PlanDetail from "./pages/PlanDetail";
import NotesLibrary from "./pages/NotesLibrary";
import NoteDetail from "./pages/NoteDetail";
import VideoNotes from "./pages/VideoNotes";
import Progress from "./pages/Progress";
import UserOnboard from "./pages/UserOnboard";

const NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/plan/new", label: "New Plan" },
  { to: "/notes", label: "Notes" },
  { to: "/video", label: "Video → Notes" },
  { to: "/progress", label: "Progress" },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loaded, setLoaded] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const stored = getStoredUser();
    if (stored) {
      setUser(stored);
      setLoaded(true);
      return;
    }
    api
      .listUsers()
      .then((us) => {
        if (us.length > 0) {
          setUser(us[0]);
          setStoredUser(us[0]);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded) return <div className="p-8 text-slate-500">Loading…</div>;

  if (!user) {
    return (
      <UserOnboard
        onCreated={(u) => {
          setUser(u);
          setStoredUser(u);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="font-semibold text-lg">
            📚 Study Agent
          </Link>
          <nav className="flex gap-4 text-sm">
            {NAV.map((n) => {
              const active = location.pathname === n.to || (n.to !== "/" && location.pathname.startsWith(n.to));
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`px-3 py-1.5 rounded-md ${
                    active ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="text-sm text-slate-600">
            {user.name}{" "}
            <button
              className="ml-2 text-xs text-slate-400 hover:text-slate-600 underline"
              onClick={() => {
                setStoredUser(null);
                setUser(null);
              }}
            >
              switch
            </button>
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-6">
        <Routes>
          <Route path="/" element={<Dashboard user={user} />} />
          <Route path="/plan/new" element={<PlanCreator user={user} />} />
          <Route path="/plan/:id" element={<PlanDetail />} />
          <Route path="/notes" element={<NotesLibrary user={user} />} />
          <Route path="/notes/:id" element={<NoteDetail />} />
          <Route path="/video" element={<VideoNotes user={user} />} />
          <Route path="/progress" element={<Progress user={user} />} />
        </Routes>
      </main>
      <footer className="text-xs text-slate-400 text-center py-4">
        Study Planner + Auto Notes AI Agent · open source scaffold
      </footer>
    </div>
  );
}
