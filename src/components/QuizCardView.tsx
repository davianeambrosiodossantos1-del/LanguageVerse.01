import { useState } from "react";
import type { QuizCard as QuizCardType } from "../lib/types";

const LETTERS = ["A", "B", "C", "D"] as const;

type QuizCardProps = {
  card: QuizCardType;
  onAnswered: (correct: boolean) => void;
};

export default function QuizCardView({ card, onAnswered }: QuizCardProps) {
  const [selected, setSelected] = useState<string | null>(null);

  const answered = selected !== null;
  const correct = selected === card.correct_option;
  const options = {
    A: card.option_a,
    B: card.option_b,
    C: card.option_c,
    D: card.option_d,
  } as Record<string, string>;

  function choose(letter: string) {
    if (answered) return;
    setSelected(letter);
    onAnswered(letter === card.correct_option);
  }

  return (
    <div className="mx-auto w-full max-w-xl rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-accent-400/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent-600">
          Cartão de quiz
        </span>
        <span className="text-xs text-stone-400">gerado das suas conversas com a Davi</span>
      </div>

      <h3 className="mt-4 font-display text-xl font-bold leading-snug text-stone-900">
        {card.question}
      </h3>

      <div className="mt-5 space-y-3">
        {LETTERS.map((letter) => {
          const isCorrect = letter === card.correct_option;
          const isChosen = letter === selected;
          let style =
            "border-stone-200 bg-white hover:border-brand-400 hover:bg-brand-50";
          if (answered && isCorrect) {
            style = "border-emerald-500 bg-emerald-50";
          } else if (answered && isChosen && !isCorrect) {
            style = "border-red-400 bg-red-50";
          } else if (answered) {
            style = "border-stone-200 bg-white opacity-60";
          }
          return (
            <button
              key={letter}
              onClick={() => choose(letter)}
              disabled={answered}
              className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${style}`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  answered && isCorrect
                    ? "bg-emerald-500 text-white"
                    : answered && isChosen
                      ? "bg-red-500 text-white"
                      : "bg-stone-100 text-stone-600"
                }`}
              >
                {letter}
              </span>
              <span className="pt-0.5 text-stone-800">{options[letter]}</span>
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="mt-5">
          <p
            className={`font-semibold ${correct ? "text-emerald-700" : "text-red-700"}`}
          >
            {correct ? "Isso mesmo! Resposta correta." : `Quase! A resposta certa é a ${card.correct_option}.`}
          </p>
          {card.explanation && (
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {card.explanation}
            </p>
          )}
        </div>
      )}

      <p className="mt-6 border-t border-stone-100 pt-4 text-xs italic text-stone-400">
        Pergunta original: "{card.source_message}"
      </p>
    </div>
  );
}
