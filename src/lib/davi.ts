import type { DaviChatResponse } from "./types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export async function askDavi(
  message: string,
  lessonId: string | null,
  history: { role: "student" | "davi"; content: string }[],
): Promise<DaviChatResponse> {
  const response = await fetch(`${supabaseUrl}/functions/v1/davi-chat`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${anonKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message, lessonId, history }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      body && typeof body.error === "string"
        ? body.error
        : `Falha na conversa com a Davi (${response.status})`,
    );
  }

  const data = await response.json();
  if (typeof data?.reply !== "string") {
    throw new Error("Resposta inesperada da Davi");
  }
  return data as DaviChatResponse;
}
