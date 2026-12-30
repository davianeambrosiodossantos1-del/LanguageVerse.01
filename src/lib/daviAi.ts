import { supabase } from '@/lib/supabase';

export type ChatTurn = { role: 'davi' | 'user'; text: string };

export async function askDavi(params: {
  history: ChatTurn[];
  displayName: string;
  targetLanguage: string;
  nativeLanguage: string;
}): Promise<string> {
  if (!supabase) return 'O espaço de dados ainda não está conectado neste preview.';
  const session = (await supabase.auth.getSession()).data.session;
  if (!session) return 'Sua sessão expirou. Entre novamente para continuar conversando comigo.';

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
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data.reply !== 'string' || !data.reply.trim()) {
    return 'Não consegui pensar em uma resposta agora. Pode tentar de novo em instantes?';
  }
  return data.reply;
}
