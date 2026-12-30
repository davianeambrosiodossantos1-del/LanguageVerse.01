/*
# Quiz vault with spaced release and topic deduplication

1. Plain-English explanation
- Quizzes created from chat doubts are no longer shown immediately. They go to a "vault" with a release date and appear between lessons only at the right moment.
- At most ONE quiz is released per day. When there is a queue:
  - Topics the student rated "difícil" come back with short intervals (every ~3 days).
  - "No ponto" topics wait a few weeks (~21 days).
  - "Fácil" topics can take months (~90 days).
- A brand-new topic waits about a week before its first quiz appears (never instant).
- If the student asks about a topic that already has a pending (unanswered) quiz, Davi does NOT create a duplicate — she just notes that the quiz is already saved. If the previous quiz was already answered, a fresh variation of the quiz is created (same topic, new questions).

2. Modified Tables
- `doubt_quizzes`:
  - `topic_key` (text): normalized topic identifier used to recognize repeated doubts.
  - `released` (boolean, default false): whether the quiz has left the vault.
  - `released_at` (timestamp): when it was released (used for the one-per-day rule).
  - `release_at` (timestamp, defaults to now): the earliest moment the quiz may be released.

3. Security
- No policy changes: the new columns live inside the already owner-scoped `doubt_quizzes` table (RLS with auth.uid() policies remains).

4. Important Notes
- Additive change only: no columns were dropped or renamed, and existing rows keep working (they default to unreleased with release_at = their creation moment).
- Re-running is safe thanks to IF NOT EXISTS.
*/

ALTER TABLE public.doubt_quizzes ADD COLUMN IF NOT EXISTS topic_key text;
ALTER TABLE public.doubt_quizzes ADD COLUMN IF NOT EXISTS released boolean NOT NULL DEFAULT false;
ALTER TABLE public.doubt_quizzes ADD COLUMN IF NOT EXISTS released_at timestamptz;
ALTER TABLE public.doubt_quizzes ADD COLUMN IF NOT EXISTS release_at timestamptz NOT NULL DEFAULT now();
