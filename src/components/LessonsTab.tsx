import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Download, FileText, Lock, Sparkles } from 'lucide-react';
import daviImage from '@/assets/davi-neutra.jpg';
import { supabase } from '@/lib/supabase';
import { labelForLanguage, type Profile } from '@/lib/types';
import { getTopics, type Difficulty, type LanguageName, type TopicId } from '@/lib/daviKnowledge';
import {
  decrementDueCounters, loadTopicProgress, saveQuizResultAndProgress, startQuiz,
  type QuizCard, type TopicProgressRow,
} from '@/lib/daviEngine';
import {
  completeLesson, createPendingQuiz, loadCompletedLessonIds, loadPendingQuiz, resolvePendingQuiz,
  type LessonRow, type PendingQuizRow,
} from '@/lib/lessonProgress';
import TopicQuiz from '@/components/TopicQuiz';

type ViewerState = { lesson: LessonRow; stage: 'reading' | 'ready'; pdfUrl: string | null };

const READING_MS = 3200;
const QUIZ_CHANCE = 0.6;

export default function LessonsTab({ profile }: { profile: Profile }) {
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [viewer, setViewer] = useState<ViewerState | null>(null);
  const [quiz, setQuiz] = useState<QuizCard | null>(null);
  const [activePendingQuiz, setActivePendingQuiz] = useState<PendingQuizRow | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [pendingQuiz, setPendingQuiz] = useState<PendingQuizRow | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const language = labelForLanguage(profile.learning_language) as LanguageName | null;
  const availableTopics = language ? getTopics(language).map((topic) => topic.id) : [];

  const refreshState = useCallback(async () => {
    if (!supabase) { setIsLoading(false); return; }
    const { data, error } = await supabase
      .from('lessons')
      .select('id, title, pdf_path, created_at, languages!inner(name)')
      .eq('published', true)
      .eq('languages.name', profile.learning_language)
      .order('created_at', { ascending: true });
    if (error) { setLoadError(true); setIsLoading(false); return; }
    setLessons((data ?? []) as unknown as LessonRow[]);
    setCompletedIds(await loadCompletedLessonIds(profile.id));
    setPendingQuiz(await loadPendingQuiz(profile.id));
    setIsLoading(false);
  }, [profile.id, profile.learning_language]);

  useEffect(() => {
    void refreshState();
    return () => { if (timerRef.current) window.clearTimeout(timerRef.current); };
  }, [refreshState]);

  const nextLessonIndex = lessons.findIndex((lesson) => !completedIds.has(lesson.id));
  const firstUnfinished = nextLessonIndex === -1 ? lessons.length : nextLessonIndex;

  const isLessonLocked = (index: number) => {
    if (pendingQuiz) return true;
    return index > firstUnfinished;
  };

  const pickRandomTopic = async (): Promise<TopicId | null> => {
    if (!language || availableTopics.length === 0) return null;
    const progress: Map<TopicId, TopicProgressRow> = await loadTopicProgress(profile.id);
    const dueHard = availableTopics.filter((id) => progress.get(id)?.difficulty === 'hard');
    const dueOk = availableTopics.filter((id) => (progress.get(id)?.quizzes_until_due ?? 0) <= 0);
    const pool = dueHard.length > 0 ? dueHard : dueOk.length > 0 ? dueOk : availableTopics.filter((id) => progress.get(id)?.difficulty === 'easy');
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const openLesson = async (lesson: LessonRow) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setQuiz(null);
    setQuizFeedback(null);
    setViewer({ lesson, stage: 'reading', pdfUrl: null });
    if (supabase) {
      const { data } = await supabase.storage.from('lesson-pdfs').createSignedUrl(lesson.pdf_path, 3600);
      if (data?.signedUrl) {
        setViewer((current) => (current && current.lesson.id === lesson.id ? { ...current, pdfUrl: data.signedUrl } : current));
      }
    }
    timerRef.current = window.setTimeout(() => {
      setViewer((current) => (current && current.lesson.id === lesson.id ? { ...current, stage: 'ready' } : current));
    }, READING_MS);
  };

  const closeLesson = async () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const finished = viewer;
    setViewer(null);
    if (!finished) return;
    const alreadyDone = completedIds.has(finished.lesson.id);
    if (!alreadyDone) {
      await completeLesson(profile.id, finished.lesson.id);
      setCompletedIds((current) => new Set(current).add(finished.lesson.id));
      if (!pendingQuiz && Math.random() < QUIZ_CHANCE) {
        const topic = await pickRandomTopic();
        if (topic) {
          await createPendingQuiz(profile.id, topic, finished.lesson.id);
          const created = await loadPendingQuiz(profile.id);
          if (created) {
            setPendingQuiz(created);
            setActivePendingQuiz(created);
            if (language) setQuiz(startQuiz(created.topic_id as TopicId, language));
            return;
          }
        }
      }
    }
    await refreshState();
  };

  const openPendingQuiz = async (row: PendingQuizRow) => {
    if (!language) return;
    setActivePendingQuiz(row);
    setQuizFeedback(null);
    setQuiz(startQuiz(row.topic_id as TopicId, language));
  };

  const finishQuiz = async (rating: Difficulty) => {
    if (!quiz) return;
    await saveQuizResultAndProgress({ userId: profile.id, quiz, rating });
    const feedback: Record<Difficulty, string> = {
      hard: 'Esse tema ainda merece atenção: vou trazer ele de novo em breve até você dominar.',
      ok: 'No ponto! Vou revisar esse tema de vez em quando para você não esquecer.',
      easy: 'Mandou bem! Vou deixar esse tema descansar e trazer novidades.',
    };
    setQuizFeedback(`Você acertou ${quiz.correctCount} de ${quiz.questions.length}. ${feedback[rating]}`);
    setQuiz(null);
    if (activePendingQuiz) {
      await resolvePendingQuiz(activePendingQuiz.id);
      setActivePendingQuiz(null);
    }
    void decrementDueCounters(profile.id);
    await refreshState();
  };

  const activeLesson = viewer?.lesson;
  return (
    <div className="lessons-page">
      <section className="lessons-heading">
        <div>
          <div className="eyebrow"><span className="online-dot" /> Biblioteca da Davi</div>
          <h1>Aulas de <em>{language ? labelForLanguage(language) : ''}.</em></h1>
          <p>Estude na ordem, sem pressa. A Davi lê cada aula com você e, de vez em quando, solta um quiz antes da próxima.</p>
        </div>
        <div className="language-chip"><BookOpen size={15} /> {completedIds.size}/{lessons.length} {lessons.length === 1 ? 'aula concluída' : 'aulas concluídas'}</div>
      </section>

      {viewer ? (
        <section className="lesson-viewer">
          <div className="viewer-header">
            <button className="viewer-back" onClick={() => void closeLesson()} aria-label="Concluir aula e voltar"><ArrowLeft size={17} /></button>
            <div className="viewer-title">
              <strong>{activeLesson?.title}</strong>
              <span>{labelForLanguage(activeLesson?.languages?.name ?? profile.learning_language)} · aula preparada pela Davi</span>
            </div>
            <span className="davi-ready"><Sparkles size={13} /> Lida pela Davi</span>
          </div>
          <div className="viewer-body">
            {viewer.stage === 'reading' ? (
              <div className="davi-row">
                <div className="davi-reading-avatar"><img src={daviImage} alt="Davi lendo a aula" /></div>
                <div className="reading-bubble">
                  Um instante... estou lendo <strong>“{viewer.lesson.title}”</strong> para preparar sua aula
                  <span className="reading-dots"><span /><span /><span /></span>
                </div>
              </div>
            ) : (
              <>
                <div className="davi-row">
                  <div className="davi-ready-avatar"><img src={daviImage} alt="Davi" /></div>
                  <div className="reading-bubble">
                    Terminei de ler <strong>“{viewer.lesson.title}”</strong> e separei os pontos principais para você. Ao voltar, a aula fica marcada como concluída!
                  </div>
                </div>
                {viewer.pdfUrl ? (
                  <>
                    <iframe className="pdf-frame" src={viewer.pdfUrl} title={viewer.lesson.title} />
                    <div className="viewer-actions">
                      <a className="download-button" href={viewer.pdfUrl} target="_blank" rel="noreferrer"><Download size={16} /> Abrir ou baixar o PDF</a>
                    </div>
                  </>
                ) : (
                  <div className="form-error" role="alert">Não conseguimos abrir o PDF desta aula agora. Tente novamente em instantes.</div>
                )}
              </>
            )}
          </div>
        </section>
      ) : quiz && activePendingQuiz ? (
        <TopicQuiz quiz={quiz} onChange={setQuiz} onFinish={(rating) => void finishQuiz(rating)} />
      ) : (
        <>
          {quizFeedback && <div className="quiz-feedback"><Sparkles size={14} /> {quizFeedback}</div>}
          {pendingQuiz && !activePendingQuiz && (
            <button className="pending-quiz-banner" onClick={() => void openPendingQuiz(pendingQuiz)}>
              <Sparkles size={16} />
              <span><strong>Quiz obrigatório da Davi</strong><small>Responda para liberar a próxima aula.</small></span>
              <ArrowRight size={17} />
            </button>
          )}
          <section className="lesson-grid">
            {isLoading && <div className="lessons-note">Carregando suas aulas...</div>}
            {!isLoading && loadError && <div className="lessons-note error">Não foi possível carregar as aulas agora. Tente novamente.</div>}
            {!isLoading && !loadError && lessons.length === 0 && (
              <div className="lesson-empty">
                <FileText size={23} />
                <p>Nenhuma aula publicada ainda para este idioma.</p>
                <small>Assim que uma aula nova for preparada, ela aparece aqui.</small>
              </div>
            )}
            {!isLoading && !loadError && lessons.map((lesson, index) => {
              const done = completedIds.has(lesson.id);
              const locked = isLessonLocked(index);
              return (
                <article className={'lesson-card' + (locked ? ' locked' : '')} key={lesson.id}>
                  <div className="lesson-card-top">
                    <div className="lesson-card-icon"><FileText size={19} /></div>
                    {done && <span className="lesson-done-check">Concluída</span>}
                    {locked && <span className="lesson-lock"><Lock size={12} /></span>}
                  </div>
                  <h3>{lesson.title}</h3>
                  <small>Adicionada em {new Date(lesson.created_at).toLocaleDateString('pt-BR')}</small>
                  <button
                    className="study-button"
                    disabled={locked}
                    onClick={() => void openLesson(lesson)}
                  >
                    {done ? 'Revisar aula' : 'Estudar com a Davi'} <ArrowRight size={15} />
                  </button>
                </article>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
