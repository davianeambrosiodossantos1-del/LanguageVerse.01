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
- Quizzes appear in Aulas as highlighted "gate" cards at top ("Quiz da sua dúvida: ...") while pending, locking lessons until resolved.
- Stack conventions: Vite + React, Tailwind, lucide-react icons, `@/` path alias (per `.bolt/prompt`).

## Decisions, constraints & rationale

- Registration mandatory before dashboard access; admin panel gated by both email allowlist and password (never exposed to client).
- PDFs stored in a Supabase storage bucket; lessons keyed by language so students see only their target language's lessons.
- **Quizzes come from student doubts, not lessons**: Davi answers in chat and an AI generates a 3-question multiple-choice quiz (thought-provoking, with hints and AI-reviewed answer key), saved per account with the original student question.
- **Deduplication by topic**: if the student asks about a topic that already has a pending quiz, Davi does not create another — she acknowledges the quiz is stored. If the prior quiz was resolved and the doubt returns, a new variation of the same topic is generated (same theme, different questions).
- **Quiz vault with spaced release (implemented)**: quizzes never appear immediately after the question; they go to a vault and launch at most **one per day**. First quiz of a new topic releases after ~1 week. After answering, next variation is scheduled by rating: **difícil** ~3 days, **no ponto** ~21 days, **fácil** ~90 days.
- Quiz creation via DB functions; chat confirms vault storage; vault quiz appears as mandatory gate before lessons, resolving unlocks lessons.
- Auth/profile persistence via Supabase; profile stores name and language choices.
- Avoid installing extra UI/icon packages unless necessary (per `.bolt/prompt`).

## Open questions & assumptions

- Whether Davi's pre-lesson "reading" should analyze actual PDF content vs. simulated delay — currently simulated with animation.
- Davi chat: doubt detection + topic dedup + quiz generation implemented; deeper conversational behavior still evolving.
- Password recovery/reset flow for admin not defined.
- Assumed Supabase auth (email/password only, no social login) remains acceptable.
- Davi avatar image exists in the project and is used for her representation.
- Vault scheduling intervals (1 day / 1 week / 3 / 21 / 90 days) are initial values; may need tuning based on student feedback.