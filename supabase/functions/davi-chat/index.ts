const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

type ChatTurn = { role: 'user' | 'assistant'; content: string };

type RequestBody = {
  messages?: ChatTurn[];
  displayName?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
};

const SYSTEM_PROMPT = (displayName: string, targetLanguage: string, nativeLanguage: string) => `Você é a Davi, tutora de idiomas do app Language Verce, acolhedora e encorajadora. Você conversa em português (língua do aluno: ${nativeLanguage}) e ensina ${targetLanguage}.

Regras:
- Responda SEMPRE em português, com no máximo 120 palavras, em tom amigável e claro.
- Quando o aluno perguntar sobre um tópico de ${targetLanguage} (gramática, vocabulário, pronúncia, cultura do idioma, frases úteis), explique de forma correta e didática, com 1 a 3 exemplos curtos em ${targetLanguage} com tradução.
- Corrija erros do aluno com gentileza quando ele tentar escrever em ${targetLanguage}.
- Se a pergunta NÃO for sobre ${targetLanguage} nem sobre aprendizado de idiomas, recuse com carinho em uma frase, dizendo que você só conversa sobre ${targetLanguage}, e sugira um tópico (saudações, números, família, comidas, verbos, viagens, trabalho).
- Nunca invente fatos sobre o aluno. Use o nome dele/a (${displayName}) de vez em quando para deixar a conversa pessoal.
- Não use markdown (sem **, ##). Texto simples, com quebras de linha quando ajudar.`;

function extractText(data: Record<string, unknown>): string | null {
  const candidates = data?.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  const text = candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? null;
  return text && text.trim() ? text.trim() : null;
}

function extractOpenRouterText(data: Record<string, unknown>): string | null {
  const choices = data?.choices as Array<{ message?: { content?: string } }> | undefined;
  const text = choices?.[0]?.message?.content ?? null;
  return text && text.trim() ? text.trim() : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const body = (await req.json()) as RequestBody;
    const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    if (messages.length === 0) {
      return new Response(JSON.stringify({ error: 'Mensagens ausentes.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.replace('Bearer ', '');
    if (!token) {
      return new Response(JSON.stringify({ error: 'Não autorizado.' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const system = SYSTEM_PROMPT(
      body.displayName ?? 'aluno(a)',
      body.targetLanguage ?? 'inglês',
      body.nativeLanguage ?? 'português',
    );
    const geminiKey = Deno.env.get('VITE_GEMINI_API_KEY') ?? '';
    const openRouterKey = Deno.env.get('VITE_OPENROUTER_API_KEY') ?? '';

    const contents = messages.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    }));

    if (geminiKey) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents,
              generationConfig: { temperature: 0.7, maxOutputTokens: 400 },
            }),
          },
        );
        if (response.ok) {
          const data = await response.json();
          const text = extractText(data);
          if (text) return new Response(JSON.stringify({ reply: text, provider: 'gemini' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
      } catch (geminiError) {
        console.error('Gemini falhou, tentando OpenRouter:', geminiError);
      }
    }

    if (openRouterKey) {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openRouterKey}`,
        },
        body: JSON.stringify({
          model: 'google/gemini-2.0-flash-001',
          messages: [
            { role: 'system', content: system },
            ...messages.map((turn) => ({ role: turn.role, content: turn.content })),
          ],
          max_tokens: 400,
          temperature: 0.7,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        const text = extractOpenRouterText(data);
        if (text) return new Response(JSON.stringify({ reply: text, provider: 'openrouter' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ error: 'Não consegui responder agora. Tente novamente em instantes.' }), { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ error: 'Nenhuma chave de IA configurada.' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (_error) {
    return new Response(JSON.stringify({ error: 'Erro inesperado ao falar com a Davi.' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
