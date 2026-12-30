import { supabase } from '@/lib/supabase';

export type DaviQuizQuestion = { prompt: string; options: string[]; answerIndex: number; hint: string };
export type DaviQuiz = { doubt: string; topicTitle: string; questions: DaviQuizQuestion[] };

export type ChatTurn = { role: 'davi' | 'user'; text: string };

export async function askDavi(params: {
  history: ChatTurn[];
  displayName: string;
  targetLanguage: string;
  nativeLanguage: string;
  generateQuiz?: boolean;
  doubt?: string;
}): Promise<{ reply?: string; quiz?: DaviQuiz }> {
  if (!supabase) return { reply: 'O espaço de dados ainda não está conectado neste preview.' };
  const session = (await supabase.auth.getSession()).data.session;
  if (!session) return { reply: 'Sua sessão expirou. Entre novamente para continuar conversando comigo.' };

  const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/davi-chat`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages: params.history.slice(-12).map((turn) => ({
        role: turn.role === 'davi' ? 'assistant' : 'user',
        content: turn.text,
      })),
      displayName: params.displayName,
      targetLanguage: params.targetLanguage,
      nativeLanguage: params.nativeLanguage,
      generateQuiz: params.generateQuiz,
      doubt: params.doubt,
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    return { reply: 'Não consegui pensar em uma resposta agora. Pode tentar de novo em instantes?' };
  }
  if (params.generateQuiz) {
    const quiz = data.quiz as DaviQuiz | undefined;
    if (quiz && Array.isArray(quiz.questions) && quiz.questions.length > 0) return { quiz };
    return { reply: 'Entendi sua dúvida, mas não consegui montar o quiz agora. Tente perguntar de novo em instantes.' };
  }
  if (typeof data.reply === 'string' && data.reply.trim()) return { reply: data.reply };
  return { reply: 'Não consegui pensar em uma resposta agora. Pode tentar de novo em instantes?' };
}
