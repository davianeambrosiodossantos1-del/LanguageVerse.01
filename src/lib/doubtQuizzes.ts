import { supabase } from '@/lib/supabase';

export type StoredDoubtQuiz = {
  id: string;
  doubt: string;
  topic_title: string;
  topic_key: string | null;
  questions: Array<{ prompt: string; options: string[]; answerIndex: number; hint: string }>;
  release_at: string;
};

export type Difficulty = 'hard' | 'ok' | 'easy';

// "No ponto" waits ~3 weeks; "fácil" ~3 months; "difícil" every ~3 days. First quiz of a new topic waits ~7 days.
export const DELAY_DAYS: Record<Difficulty, number> = { hard: 3, ok: 21, easy: 90 };
export const FIRST_QUIZ_DELAY_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function scheduleRelease(difficulty: Difficulty): Date {
  return new Date(Date.now() + DELAY_DAYS[difficulty] * MS_PER_DAY);
}

export function scheduleFirstRelease(): Date {
  return new Date(Date.now() + FIRST_QUIZ_DELAY_DAYS * MS_PER_DAY);
}

// One quiz per day max: the newest release moment must be at least 24h after the last released one.
export async function nextDailySlot(userId: string): Promise<Date> {
  if (!supabase) return new Date();
  const { data, error } = await supabase
    .from('doubt_quizzes')
    .select('released_at')
    .eq('user_id', userId)
    .eq('released', true)
    .order('released_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastReleased = error || !data ? null : (data as { released_at: string | null }).released_at;
  const floor = lastReleased ? new Date(new Date(lastReleased).getTime() + MS_PER_DAY) : new Date();
  return floor.getTime() > Date.now() ? floor : new Date();
}

export async function saveDoubtQuiz(userId: string, quiz: { doubt: string; topicTitle: string; topicKey: string; questions: Array<{ prompt: string; options: string[]; answerIndex: number; hint: string }> }, releaseAt: Date): Promise<StoredDoubtQuiz | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('doubt_quizzes')
    .insert({ user_id: userId, doubt: quiz.doubt, topic_title: quiz.topicTitle, topic_key: quiz.topicKey, questions: quiz.questions, release_at: releaseAt.toISOString() })
    .select('id, doubt, topic_title, topic_key, questions, release_at')
    .maybeSingle();
  if (error || !data) return null;
  return data as StoredDoubtQuiz;
}

// Vault: unreleased quizzes whose time has come, oldest first.
export async function loadReadyDoubtQuizzes(userId: string): Promise<StoredDoubtQuiz[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('doubt_quizzes')
    .select('id, doubt, topic_title, topic_key, questions, release_at')
    .eq('user_id', userId)
    .eq('released', false)
    .lte('release_at', new Date().toISOString())
    .order('release_at', { ascending: true })
    .limit(5);
  if (error || !data) return [];
  return (data as StoredDoubtQuiz[]).filter((quiz) => Array.isArray(quiz.questions) && quiz.questions.length > 0);
}

// Marks one quiz as released today (one per day), so it leaves the vault and shows between lessons.
export async function releaseDoubtQuiz(quizId: string, releaseAt: Date): Promise<void> {
  if (!supabase) return;
  await supabase.from('doubt_quizzes').update({ released: true, released_at: releaseAt.toISOString() }).eq('id', quizId);
}

export async function resolveDoubtQuiz(quizId: string, difficulty: Difficulty): Promise<void> {
  if (!supabase) return;
  await supabase.from('doubt_quizzes').update({ resolved: true }).eq('id', quizId);
}

// Finds an open (unanswered) quiz on the same topic so Davi doesn't duplicate quizzes.
export async function findOpenQuizByTopic(userId: string, topicKey: string): Promise<StoredDoubtQuiz | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('doubt_quizzes')
    .select('id, doubt, topic_title, topic_key, questions, release_at')
    .eq('user_id', userId)
    .eq('topic_key', topicKey)
    .eq('resolved', false)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return data as StoredDoubtQuiz;
}
