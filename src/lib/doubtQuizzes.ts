import { supabase } from '@/lib/supabase';

export type StoredDoubtQuiz = {
  id: string;
  doubt: string;
  topic_title: string;
  questions: Array<{ prompt: string; options: string[]; answerIndex: number; hint: string }>;
};

export async function saveDoubtQuiz(userId: string, quiz: { doubt: string; topicTitle: string; questions: Array<{ prompt: string; options: string[]; answerIndex: number; hint: string }> }): Promise<StoredDoubtQuiz | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('doubt_quizzes')
    .insert({ user_id: userId, doubt: quiz.doubt, topic_title: quiz.topicTitle, questions: quiz.questions })
    .select('id, doubt, topic_title, questions')
    .maybeSingle();
  if (error || !data) return null;
  return data as StoredDoubtQuiz;
}

export async function loadOpenDoubtQuizzes(userId: string): Promise<StoredDoubtQuiz[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('doubt_quizzes')
    .select('id, doubt, topic_title, questions')
    .eq('user_id', userId)
    .eq('resolved', false)
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return (data as StoredDoubtQuiz[]).filter((quiz) => Array.isArray(quiz.questions) && quiz.questions.length > 0);
}

export async function resolveDoubtQuiz(quizId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('doubt_quizzes').update({ resolved: true }).eq('id', quizId);
}
