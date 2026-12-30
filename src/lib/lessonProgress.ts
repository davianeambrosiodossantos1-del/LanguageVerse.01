import { supabase } from '@/lib/supabase';

export type LessonRow = { id: string; title: string; pdf_path: string; created_at: string; languages: { name: string } };
export type PendingQuizRow = { id: string; topic_id: string; after_lesson_id: string | null };

export async function loadCompletedLessonIds(userId: string): Promise<Set<string>> {
  if (!supabase) return new Set();
  const { data, error } = await supabase
    .from('lesson_progress')
    .select('lesson_id')
    .eq('user_id', userId);
  if (error || !data) return new Set();
  return new Set((data as Array<{ lesson_id: string }>).map((row) => row.lesson_id));
}

export async function completeLesson(userId: string, lessonId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('lesson_progress').insert({ user_id: userId, lesson_id: lessonId });
}

export async function loadPendingQuiz(userId: string): Promise<PendingQuizRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('pending_quizzes')
    .select('id, topic_id, after_lesson_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return data as PendingQuizRow;
}

export async function createPendingQuiz(userId: string, topicId: string, afterLessonId: string | null): Promise<void> {
  if (!supabase) return;
  await supabase.from('pending_quizzes').insert({ user_id: userId, topic_id: topicId, after_lesson_id: afterLessonId });
}

export async function resolvePendingQuiz(quizId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('pending_quizzes').delete().eq('id', quizId);
}
