import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../lib/types";

type DaviChatProps = {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  onSend: (text: string) => void;
};

export default function DaviChat({ messages, loading, error, onSend }: DaviChatProps) {
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  function submit() {
    const text = draft.trim();
    if (!text || loading) return;
    onSend(text);
    setDraft("");
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-stone-200 px-5 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 font-display text-lg font-bold text-white">
          D
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-stone-900">Davi</h2>
          <p className="text-xs text-stone-500">Sua tutora de estudos com IA</p>
        </div>
        <span
          className={`ml-auto h-2.5 w-2.5 rounded-full ${loading ? "bg-accent-500 animate-pulse" : "bg-emerald-500"}`}
          title={loading ? "Davi está escrevendo" : "Davi disponível"}
        />
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.length === 0 && !loading && (
          <div className="mt-8 text-center">
            <p className="font-display text-lg font-semibold text-stone-800">
              Oi! Eu sou a Davi.
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-stone-500">
              Me pergunte qualquer coisa sobre o que você está estudando. Algumas
              das suas perguntas viram cartões de quiz que aparecem entre as aulas
              para você revisar depois.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "student" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.role === "student"
                  ? "rounded-br-md bg-brand-600 text-white"
                  : "rounded-bl-md bg-stone-100 text-stone-800"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="flex gap-1 rounded-2xl rounded-bl-md bg-stone-100 px-4 py-3">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="h-2 w-2 animate-bounce rounded-full bg-stone-400"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="mx-5 mb-2 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="border-t border-stone-200 p-4">
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Pergunte algo para a Davi..."
            className="flex-1 rounded-full border border-stone-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          />
          <button
            onClick={submit}
            disabled={loading || draft.trim().length === 0}
            className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}
