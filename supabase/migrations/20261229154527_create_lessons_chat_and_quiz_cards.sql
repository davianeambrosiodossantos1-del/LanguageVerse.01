/*
# Create lessons, chat messages, and quiz cards tables (single-tenant, no auth)

1. Plain-English explanation
   This creates the database foundation for a study app where students chat
   with an AI tutor called "Davi" and take lessons. When a student asks a
   question in the Davi chat, the AI can turn that question into a quiz card.
   Quiz cards are NOT shown in the chat itself — they appear randomly between
   lessons as the student progresses.

2. New Tables
   - `lessons`
     - `id` (uuid, primary key)
     - `title` (text, not null) — lesson name shown in the course list
     - `content` (text, not null) — lesson body the student reads
     - `position` (integer, not null) — ordering of the lesson in the course
     - `created_at` (timestamp)
   - `chat_messages`
     - `id` (uuid, primary key)
     - `lesson_id` (uuid, nullable, references lessons) — the lesson open when the question was asked
     - `role` (text, not null) — 'student' or 'davi'
     - `content` (text, not null) — message text
     - `created_at` (timestamp)
   - `quiz_cards`
     - `id` (uuid, primary key)
     - `lesson_id` (uuid, nullable, references lessons) — lesson the question was asked in
     - `question` (text, not null) — quiz question
     - `option_a`, `option_b`, `option_c`, `option_d` (text, not null) — answer options
     - `correct_option` (text, not null) — 'A', 'B', 'C' or 'D'
     - `explanation` (text) — why the answer is correct, shown after answering
     - `source_message` (text, not null) — the student question that generated this card
     - `created_at` (timestamp)

3. Security
   - RLS enabled on all three tables.
   - Grant SELECT/INSERT/UPDATE/DELETE to anon + authenticated (single-tenant
     app with no sign-in; data is intentionally shared).
   - Four separate policies per table (select, insert, update, delete) with
     USING (true) / WITH CHECK (true) because the data is intentionally public.
   - service_role granted full access for edge function reads/writes.
*/

CREATE TABLE IF NOT EXISTS lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid REFERENCES lessons(id) ON DELETE SET NULL,
  role text NOT NULL CHECK (role IN ('student', 'davi')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quiz_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid REFERENCES lessons(id) ON DELETE SET NULL,
  question text NOT NULL,
  option_a text NOT NULL,
  option_b text NOT NULL,
  option_c text NOT NULL,
  option_d text NOT NULL,
  correct_option text NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
  explanation text,
  source_message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_cards ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON lessons, chat_messages, quiz_cards TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON lessons, chat_messages, quiz_cards TO service_role;

DROP POLICY IF EXISTS "anon_select_lessons" ON lessons;
CREATE POLICY "anon_select_lessons" ON lessons FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_lessons" ON lessons;
CREATE POLICY "anon_insert_lessons" ON lessons FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_lessons" ON lessons;
CREATE POLICY "anon_update_lessons" ON lessons FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_lessons" ON lessons;
CREATE POLICY "anon_delete_lessons" ON lessons FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_chat_messages" ON chat_messages;
CREATE POLICY "anon_select_chat_messages" ON chat_messages FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_chat_messages" ON chat_messages;
CREATE POLICY "anon_insert_chat_messages" ON chat_messages FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_chat_messages" ON chat_messages;
CREATE POLICY "anon_update_chat_messages" ON chat_messages FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_chat_messages" ON chat_messages;
CREATE POLICY "anon_delete_chat_messages" ON chat_messages FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_quiz_cards" ON quiz_cards;
CREATE POLICY "anon_select_quiz_cards" ON quiz_cards FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_quiz_cards" ON quiz_cards;
CREATE POLICY "anon_insert_quiz_cards" ON quiz_cards FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_quiz_cards" ON quiz_cards;
CREATE POLICY "anon_update_quiz_cards" ON quiz_cards FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_quiz_cards" ON quiz_cards;
CREATE POLICY "anon_delete_quiz_cards" ON quiz_cards FOR DELETE
TO anon, authenticated USING (true);
