export type Lesson = {
  id: string;
  title: string;
  content: string;
  position: number;
};

export type ChatMessage = {
  id: string;
  role: "student" | "davi";
  content: string;
  created_at?: string;
};

export type QuizCard = {
  id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: "A" | "B" | "C" | "D";
  explanation: string | null;
  source_message: string;
};

export type DaviChatResponse = {
  reply: string;
  quizCard: QuizCard | null;
  usedProvider: string;
};
