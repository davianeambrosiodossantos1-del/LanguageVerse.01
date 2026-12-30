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
  generateQuiz?: boolean;
  doubt?: string;
};

type GeneratedQuestion = { prompt: string; options: string[]; answerIndex: number; hint: string };

type QuizPayload = { doubt: string; topicTitle: string; questions: GeneratedQuestion[] };

const SYSTEM_PROMPT = (displayName: string, targetLanguage: string, nativeLanguage: string) => `Você é a Davi, tutora de idiomas do app Language Verce, acolhedora e encorajadora. Você conversa em português (língua do aluno: ${nativeLanguage}) e ensina ${targetLanguage}.

Regras:
- Responda SEMPRE em português, com no máximo 120 palavras, em tom amigável e claro.
- Quando o aluno perguntar sobre um tópico de ${targetLanguage} (gramática, vocabulário, pronúncia, cultura do idioma, frases úteis), explique de forma correta e didática, com 1 a 3 exemplos curtos em ${targetLanguage} com tradução.
- Corrija erros do aluno com gentileza quando ele tentar escrever em ${targetLanguage}.
- Se a pergunta NÃO for sobre ${targetLanguage} nem sobre aprendizado de idiomas, recuse com carinho em uma frase, dizendo que você só conversa sobre ${targetLanguage}, e sugira um tópico (saudações, números, família, comidas, verbos, viagens, trabalho).
- Nunca invente fatos sobre o aluno. Use o nome dele/a (${displayName}) de vez em quando para deixar a conversa pessoal.
- Não use markdown (sem **, ##). Texto simples, com quebras de linha quando ajudar.`;

const QUIZ_PROMPT = (displayName: string, targetLanguage: string, doubt: string) => `Você é a Davi, tutora do app Language Verce. A aluna ${displayName} está aprendendo ${targetLanguage} e fez esta dúvida: "${doubt}".

Gere um pequeno quiz de revisão sobre EXATAMENTE essa dúvida, para fixar o conteúdo. Responda APENAS com um objeto JSON válido, sem markdown e sem texto fora do JSON, neste formato:
{"topicTitle": "título curto da dúvida em português", "questions": [{"prompt": "pergunta em português sobre a dúvida", "options": ["opção A", "opção B", "opção C"], "answerIndex": 0, "hint": "dica curta em português"}]}

Regras do quiz:
- 3 perguntas. Elas devem fazer a aluna PENSAR (aplicar, completar frases, escolher o uso correto), não apenas decorar.
- Cada pergunta tem exatamente 3 opções e uma única correta (answerIndex de 0 a 2).
- Perguntas e dicas em português; os exemplos do conteúdo em ${targetLanguage}.
- As respostas devem estar semanticamente corretas — revise cada gabarito antes de responder.`;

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

function parseQuizJson(raw: string): QuizPayload | null {
  const cleaned = raw.replace(/```json|```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as QuizPayload;
    if (!parsed || typeof parsed.topicTitle !== 'string' || !Array.isArray(parsed.questions)) return null;
    const valid = parsed.questions.filter((question) =>
      question && typeof question.prompt === 'string'
      && Array.isArray(question.options) && question.options.length >= 2
      && typeof question.answerIndex === 'number' && question.answerIndex >= 0 && question.answerIndex < question.options.length
      && typeof question.hint === 'string',
    );
    if (valid.length === 0) return null;
    return { doubt: parsed.doubt ?? '', topicTitle: parsed.topicTitle, questions: valid };
  } catch {
    return null;
  }
}

async function callGemini(system: string, contents: Array<{ role: string; parts: Array<{ text: string }>}>, key: string, maxTokens = 400) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: maxTokens, responseMimeType: 'application/json' },
      }),
    },
  );
  if (!response.ok) return null;
  const data = await response.json();
  return extractText(data);
}

async function callOpenRouter(system: string, turns: Array<{ role: string; content: string }>, key: string, maxTokens = 400, jsonMode = false) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: 'google/gemini-2.0-flash-001',
      messages: [{ role: 'system', content: system }, ...turns],
      max_tokens: maxTokens,
      temperature: 0.7,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!response.ok) return null;
  const data = await response.json();
  return extractOpenRouterText(data);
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

    const system = SYSTEM_PROMPT(body.displayName ?? 'aluno(a)', body.targetLanguage ?? 'inglês', body.nativeLanguage ?? 'português');
    const geminiKey = Deno.env.get('VITE_GEMINI_API_KEY') ?? '';
    const openRouterKey = Deno.env.get('VITE_OPENROUTER_API_KEY') ?? '';

    const contents = messages.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    }));

    if (body.generateQuiz) {
      const doubt = (body.doubt ?? messages[messages.length - 1].content).trim();
      const quizSystem = QUIZ_PROMPT(body.displayName ?? 'aluno(a)', body.targetLanguage ?? 'inglês', doubt);
      let quizRaw: string | null = null;
      if (geminiKey) {
        quizRaw = await callGemini(quizSystem, contents, geminiKey, 800).catch(() => null);
      }
      if (!quizRaw && openRouterKey) {
        quizRaw = await callOpenRouter(quizSystem, messages.map((turn) => ({ role: turn.role, content: turn.content })), openRouterKey, 800, true).catch(() => null);
      }
      const parsed = quizRaw ? parseQuizJson(quizRaw) : null;
      if (parsed) {
        return new Response(JSON.stringify({ quiz: { ...parsed, doubt } }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ error: 'Não consegui criar o quiz agora.' }), { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let reply: string | null = null;
    if (geminiKey) {
      reply = await callGemini(system, contents, geminiKey).catch((error) => {
        console.error('Gemini falhou, tentando OpenRouter:', error);
        return null;
      });
    }
    if (!reply && openRouterKey) {
      reply = await callOpenRouter(system, messages.map((turn) => ({ role: turn.role, content: turn.content })), openRouterKey).catch(() => null);
    }
    if (reply) {
      return new Response(JSON.stringify({ reply }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({ error: 'Não consegui responder agora. Tente novamente em instantes.' }), { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (_error) {
    return new Response(JSON.stringify({ error: 'Erro inesperado ao falar com a Davi.' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
