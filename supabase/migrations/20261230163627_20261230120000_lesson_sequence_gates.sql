/*
# Lesson sequence with mandatory quizzes

1. Plain-English explanation
- Lessons are now studied in order: a student can only open the next lesson after finishing the previous one.
- After finishing a lesson, a quiz may randomly appear. While that quiz is pending, the next lesson stays locked until the student completes it.
- Both completions and pending quizzes are saved per account, so progress survives reloads and new accounts start from zero.

2. New Tables
- `lesson_progress`: one row per completed lesson.
  - `user_id` (uuid, defaults to the signed-in user), `lesson_id` (uuid, references lessons), `completed_at` (timestamp).
  - Primary key on (user_id, lesson_id) so each lesson is completed once per user.
- `pending_quizzes`: a mandatory quiz waiting to be done before the next lesson unlocks.
  - `id` (uuid), `user_id` (defaults to the signed-in user), `topic_id` (text, quiz topic), `after_lesson_id` (uuid, lesson after which the quiz appeared), `created_at` (timestamp).

3. Security
- RLS enabled on both tables with owner-scoped policies (auth.uid()), so each user only sees and writes their own progress and pending quizzes.
- Grants match the verbs used: SELECT/INSERT on lesson_progress; SELECT/INSERT/DELETE on pending_quizzes (a pending quiz is removed when completed). No anon access.

4. Important Notes
- Re-running this migration is safe (idempotent creates and DROP POLICY IF EXISTS).
- No existing tables were modified.
*/

CREATE TABLE IF NOT EXISTS public.lesson_progress (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS public.pending_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id text NOT NULL,
  after_lesson_id uuid REFERENCES public.lessons(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_quizzes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON public.lesson_progress TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.pending_quizzes TO authenticated;

DROP POLICY IF EXISTS "Users can view own lesson progress" ON public.lesson_progress;
CREATE POLICY "Users can view own lesson progress" ON public.lesson_progress FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can complete own lessons" ON public.lesson_progress;
CREATE POLICY "Users can complete own lessons" ON public.lesson_progress FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own pending quizzes" ON public.pending_quizzes;
CREATE POLICY "Users can view own pending quizzes" ON public.pending_quizzes FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own pending quizzes" ON public.pending_quizzes;
CREATE POLICY "Users can create own pending quizzes" ON public.pending_quizzes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove own pending quizzes" ON public.pending_quizzes;
CREATE POLICY "Users can remove own pending quizzes" ON public.pending_quizzes FOR DELETE TO authenticated USING (auth.uid() = user_id);
