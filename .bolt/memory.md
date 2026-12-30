# Project memory

## Product intent & audience

- **Language Verce** — language learning app; onboarding, dashboard, lessons, admin panel and Davi chat implemented.
- Flow: Davi (study guide with custom avatar) welcomes user → collects name, spoken language, target language → Supabase email/password registration → dashboard with Aulas tab, Davi chat, and admin panel for authorized account.
- Admin panel: restricted to **vivianeambrosio72@gmail.com**; first access defines a password (with confirmation), later accesses require it. Stored securely in DB via secure set/verify functions.
- Admin capabilities: add/remove languages; add lessons per language via PDF upload with lesson name and language selection.
- Lesson flow: when student opens a lesson, Davi "reads the content" for a few seconds (reading animation), then the lesson is released (PDF viewable + downloadable in-app).
- Only available languages: Portuguese, English, French (admin can change).
- Slogan: "Viva o idioma, não apenas estude". Primary audience: Portuguese-speaking learners.

## Brand personality & voice

- Davi: friendly, welcoming guide persona; conversational and encouraging.
- UX copy in Portuguese.

## Visual design & UX direction

- Guided step-based onboarding; responsive sidebar-menu dashboard for mobile and desktop.
- Lessons shown as cards (name + date) with "Estudar com a Davi" CTA; Davi reading state has dedicated animation before lesson unlock.
- Doubt-quizzes appear in Aulas as highlighted "gate" cards at top ("Quiz da sua dúvida: ...") while pending, locking lessons until resolved.
- Stack conventions: Vite + React, Tailwind, lucide-react icons, `@/` path alias (per `.bolt/prompt`).

## Decisions, constraints & rationale

- Registration mandatory before dashboard access; admin panel gated by both email allowlist and password (never exposed to client).
- PDFs stored in a Supabase storage bucket; lessons keyed by language so students see only their target language's lessons.
- **Quizzes come from student doubts, not lessons**: when the student asks Davi something (e.g. how to use the auxiliary verb "DO"), the AI answers and simultaneously generates a 3-question multiple-choice quiz about that exact point (thought-provoking questions with hints and AI-reviewed answer key). Quiz stores the original student question and is saved per account.
- Quiz created via a DB function; chat confirms quiz creation; quizzes queue one at a time as mandatory gates between lessons — all lessons stay locked until the pending quiz is answered; after answering and rating (difícil/no ponto/fácil), quiz is marked resolved and lessons unlock.
- Auth/profile persistence via Supabase; profile stores name and language choices.
- Avoid installing extra UI/icon packages unless necessary (per `.bolt/prompt`).

## Open questions & assumptions

- Whether Davi's pre-lesson "reading" should analyze actual PDF content vs. simulated delay — currently simulated with animation.
- Davi chat: AI-driven doubt detection + quiz generation implemented; deeper conversational behavior still evolving.
- Password recovery/reset flow for admin not defined.
- Assumed Supabase auth (email/password only, no social login) remains acceptable.
- Davi avatar image exists in the project and is used for her representation.