import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import { askDavi } from "./lib/davi";
import type { ChatMessage, Lesson, QuizCard } from "./lib/types";
import DaviChat from "./components/DaviChat";
import QuizCardView from "./components/QuizCardView";

/**
 * Flow: student reads a lesson; between lessons the app randomly inserts a
 * quiz card (built from questions students asked the Davi chat). Quiz cards
 * never appear inside the chat itself.
 */
type Phase =
  | { kind: "lesson"; lesson: Lesson }
  | { kind: "quiz"; card: QuizCard; nextLesson: Lesson | null };

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function App() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [currentLessonId, setCurrentLessonId] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [quizQueue, setQuizQueue] = useState<QuizCard[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lessonsError, setLessonsError] = useState<string | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;

  const openLesson = useCallback(
    (lesson: Lesson, cards: QuizCard[]) => {
      setCurrentLessonId(lesson.id);
      // ~50% chance a quiz card shows between lessons, when one is available.
      if (cards.length > 0 && Math.random() < 0.5) {
        const [next, ...rest] = shuffle(cards);
        setQuizQueue(rest);
        setPhase({ kind: "quiz", card: next, nextLesson: lesson });
      } else {
        setQuizQueue(cards);
        setPhase({ kind: "lesson", lesson });
      }
    },
    [],
  );

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("lessons")
        .select("id, title, content, position")
        .order("position", { ascending: true });
      if (error) {
        setLessonsError("Não foi possível carregar as aulas. Recarregue a página.");
        return;
      }
      const loaded = (data ?? []) as Lesson[];
      setLessons(loaded);

      const [{ data: quizData }, { data: chatData }] = await Promise.all([
        supabase.from("quiz_cards").select("*"),
        supabase.from("chat_messages").select("id, role, content, created_at").order("created_at", { ascending: true }).limit(100),
      ]);
      if (chatData) {
        setMessages(chatData as ChatMessage[]);
      }
      const cards = (quizData ?? []) as QuizCard[];
      const first = loaded[0];
      if (first) openLesson(first, cards);
      else if (loaded.length === 0 && cards.length > 0) {
        // No lessons yet: start on the chat so questions can seed quiz cards.
        setPhase(null);
      }
    })();
  }, [openLesson]);

  async function handleSend(text: string) {
    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "student",
      content: text,
    };
    const history = messagesRef.current
      .filter((m) => m.id.startsWith("local-") || m.created_at)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, optimistic]);
    setChatLoading(true);
    setChatError(null);
    try {
      const res = await askDavi(text, currentLessonId, history);
      setMessages((prev) => [
        ...prev,
        { id: `local-davi-${Date.now()}`, role: "davi", content: res.reply },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Algo deu errado. Tente novamente.");
    } finally {
      setChatLoading(false);
    }
  }

  async function handleQuizAnswered() {
    if (phase?.kind !== "quiz") return;
    const { nextLesson } = phase;
    if (nextLesson) {
      setPhase({ kind: "lesson", lesson: nextLesson });
    } else {
      setPhase(null);
    }
    // Pull in any quiz cards generated in the meantime.
    const { data } = await supabase.from("quiz_cards").select("*");
    if (data) setQuizQueue((prev) => shuffle([...prev, ...((data as QuizCard[]).filter((c) => !prev.some((p) => p.id === c.id)))]));
  }

  function goToNextLesson() {
    if (phase?.kind !== "lesson") return;
    const idx = lessons.findIndex((l) => l.id === phase.lesson.id);
    const next = lessons[idx + 1];
    if (next) openLesson(next, quizQueue);
  }

  const currentLesson = phase?.kind === "lesson" ? phase.lesson : null;

  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 font-display text-lg font-bold text-white">
              D
            </div>
            <span className="font-display text-xl font-bold text-stone-900">Estudos com a Davi</span>
          </div>
          <span className="hidden rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 sm:block">
            Cartões de quiz aparecem entre as aulas
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_400px]">
        <section className="min-w-0">
          {lessonsError && (
            <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{lessonsError}</div>
          )}

          {phase?.kind === "quiz" && (
            <QuizCardView card={phase.card} onAnswered={handleQuizAnswered} />
          )}

          {phase?.kind === "lesson" && (
            <article className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="font-display text-2xl font-bold text-stone-900 sm:text-3xl">
                {phase.lesson.title}
              </h2>
              <div className="mt-4 whitespace-pre-wrap text-[15px] leading-[1.7] text-stone-700">
                {phase.lesson.content}
              </div>
              <button
                onClick={goToNextLesson}
                className="mt-8 rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
              >
                Próxima aula
              </button>
            </article>
          )}

          {phase === null && !lessonsError && (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center">
              <p className="font-display text-xl font-semibold text-stone-800">
                Nenhuma aula publicada ainda
              </p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-stone-500">
                Converse com a Davi ao lado: as suas perguntas viram cartões de
                quiz que aparecerão aleatoriamente entre as aulas assim que elas
                forem adicionadas.
              </p>
            </div>
          )}

          <nav className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-400">Aulas</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {lessons.map((lesson, i) => (
                <li key={lesson.id}>
                  <button
                    onClick={() => openLesson(lesson, quizQueue)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                      currentLesson?.id === lesson.id
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-stone-200 bg-white text-stone-600 hover:border-brand-400 hover:text-brand-700"
                    }`}
                  >
                    {i + 1}. {lesson.title}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        <aside className="lg:sticky lg:top-6 lg:h-[calc(100vh-6rem)]">
          <DaviChat
            messages={messages}
            loading={chatLoading}
            error={chatError}
            onSend={handleSend}
          />
        </aside>
      </main>
    </div>
  );
}
