import { createClient } from "npm:@supabase/supabase-js@2.47.10";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type QuizCard = {
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: "A" | "B" | "C" | "D";
  explanation: string;
};

type ChatTurn = { role: "student" | "davi"; content: string };

type DaviReply = {
  reply: string;
  quiz_card: QuizCard | null;
};

const SYSTEM_PROMPT = `Você é a Davi, uma tutora de IA simpática e didática que ajuda alunos a estudar.

Diretrizes:
- Responda em português, de forma clara, encorajadora e objetiva (máximo 3 parágrafos curtos).
- Use exemplos simples quando ajudar.

Regra do cartão de quiz:
- Depois de responder, decida se a pergunta do aluno vale um cartão de quiz (fato memorizável, conceito importante, ou uma boa pergunta de revisão).
- Se valer, preencha quiz_card com UMA pergunta de múltipla escolha baseada exatamente no que o aluno perguntou, com 4 opções plausíveis, a correta (A/B/C/D) e uma explicação curta.
- Se a pergunta do aluno for trivial (saudação, elogio, pedido de ajuda sobre a plataforma), devolva quiz_card: null.

FORMATO OBRIGATÓRIO da resposta — exatamente este JSON, sem texto fora dele:
{
  "reply": "sua resposta ao aluno aqui",
  "quiz_card": {
    "question": "...",
    "option_a": "...",
    "option_b": "...",
    "option_c": "...",
    "option_d": "...",
    "correct_option": "A",
    "explanation": "..."
  }
}
ou, se não houver cartão:
{"reply": "...", "quiz_card": null}`;

function extractJson(text: string): DaviReply | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    if (typeof parsed?.reply !== "string") return null;
    return parsed as DaviReply;
  } catch {
    return null;
  }
}

function isValidQuizCard(card: unknown): card is QuizCard {
  if (!card || typeof card !== "object") return false;
  const c = card as Record<string, unknown>;
  return (
    typeof c.question === "string" && c.question.length > 0 &&
    typeof c.option_a === "string" && c.option_a.length > 0 &&
    typeof c.option_b === "string" && c.option_b.length > 0 &&
    typeof c.option_c === "string" && c.option_c.length > 0 &&
    typeof c.option_d === "string" && c.option_d.length > 0 &&
    typeof c.correct_option === "string" && ["A", "B", "C", "D"].includes(c.correct_option)
  );
}

async function callGemini(apiKey: string, history: ChatTurn[]): Promise<DaviReply> {
  const contents = history.map((turn) => ({
    role: turn.role === "student" ? "user" : "model",
    parts: [{ text: turn.content }],
  }));
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      }),
    },
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? "")
    .join("");
  if (!text) throw new Error("Gemini: resposta vazia");
  const parsed = extractJson(text);
  if (!parsed) throw new Error("Gemini: não retornou JSON válido");
  return parsed;
}

async function callOpenRouter(apiKey: string, history: ChatTurn[]): Promise<DaviReply> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://davi-study.app",
      "X-Title": "Davi Study App",
    },
    body: JSON.stringify({
      model: "openai/gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.map((turn) => ({
          role: turn.role === "student" ? "user" : "assistant",
          content: turn.content,
        })),
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 1024,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenRouter ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = await res.json();
  const text: string | undefined = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenRouter: resposta vazia");
  const parsed = extractJson(text);
  if (!parsed) throw new Error("OpenRouter: não retornou JSON válido");
  return parsed;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { message, lessonId, history } = await req.json();
    if (typeof message !== "string" || message.trim().length === 0) {
      return new Response(JSON.stringify({ error: "Mensagem inválida" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const history: ChatTurn[] = Array.isArray(history)
      ? history
          .filter((t: { role?: string; content?: string }) =>
            (t?.role === "student" || t?.role === "davi") && typeof t?.content === "string")
          .slice(-10)
      : [];

    const geminiKey = Deno.env.get("VITE_GEMINI_API_KEY");
    const openRouterKey = Deno.env.get("VITE_OPENROUTER_API_KEY");

    if (!geminiKey && !openRouterKey) {
      return new Response(
        JSON.stringify({ error: "Nenhuma chave de IA configurada (VITE_GEMINI_API_KEY ou VITE_OPENROUTER_API_KEY)" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Fallback chain: Gemini first, OpenRouter as backup.
    let result: DaviReply;
    let usedProvider = "gemini";
    try {
      if (geminiKey) {
        result = await callGemini(geminiKey, history);
      } else {
        throw new Error("Gemini: chave não configurada");
      }
    } catch (geminiError) {
      console.error("Gemini failed:", geminiError instanceof Error ? geminiError.message : geminiError);
      if (!openRouterKey) {
        return new Response(
          JSON.stringify({ error: "Gemini falhou e VITE_OPENROUTER_API_KEY não está configurada" }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      usedProvider = "openrouter";
      result = await callOpenRouter(openRouterKey, history);
    }

    const quizCard = isValidQuizCard(result.quiz_card) ? result.quiz_card : null;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: studentMsg, error: studentErr } = await supabase
      .from("chat_messages")
      .insert({ lesson_id: lessonId ?? null, role: "student", content: message })
      .select()
      .single();
    if (studentErr) throw studentErr;

    const { data: daviMsg, error: daviErr } = await supabase
      .from("chat_messages")
      .insert({ lesson_id: lessonId ?? null, role: "davi", content: result.reply })
      .select()
      .single();
    if (daviErr) throw daviErr;

    let savedQuizCard = null;
    if (quizCard) {
      const { data, error: quizErr } = await supabase
        .from("quiz_cards")
        .insert({
          lesson_id: lessonId ?? null,
          question: quizCard.question,
          option_a: quizCard.option_a,
          option_b: quizCard.option_b,
          option_c: quizCard.option_c,
          option_d: quizCard.option_d,
          correct_option: quizCard.correct_option,
          explanation: quizCard.explanation ?? null,
          source_message: message,
        })
        .select()
        .single();
      if (quizErr) throw quizErr;
      savedQuizCard = data;
    }

    return new Response(
      JSON.stringify({ reply: result.reply, quizCard: savedQuizCard, usedProvider }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("davi-chat error:", err instanceof Error ? err.message : err);
    return new Response(
      JSON.stringify({ error: "Não foi possível obter a resposta da Davi agora. Tente novamente." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
