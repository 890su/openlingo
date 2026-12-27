"use client";

import { useRef, useState, useTransition } from "react";
import { reviewCard } from "@/lib/actions/srs";
import type { Quality } from "@/lib/srs";
import type { PolishPhraseCard } from "@/lib/content/polish-phrase-pack";

export function WordsReview({ cards, language, phrasePack, onClose }: {
  cards: { word: string; translation: string }[];
  language: string;
  phrasePack: PolishPhraseCard[];
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const saving = useRef(false);
  const polish = language === "pl";
  const card = cards[index];
  const note = card && phrasePack.find(item => item.word === card.word);

  function rate(quality: Quality) {
    if (!card || pending || saving.current || !revealed) return;
    saving.current = true;
    setError("");
    startTransition(async () => {
      try {
        await reviewCard(card.word, language, quality);
        setIndex(value => value + 1);
        setRevealed(false);
      } catch {
        setError(polish ? "Nie zapisano powtórki. Spróbuj ponownie." : "Could not save this review. Please try again.");
      } finally {
        saving.current = false;
      }
    });
  }

  return (
    <section className="mb-5 rounded-2xl border-2 border-lingo-blue bg-lingo-card p-5" aria-label={polish ? "Powtórka wyrażeń" : "Word review"}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-lingo-text-light">
          {Math.min(index + 1, cards.length)} / {cards.length}
        </p>
        <button type="button" disabled={pending} onClick={onClose} className="text-sm font-bold text-lingo-blue">
          {polish ? "Zakończ" : "Close"}
        </button>
      </div>
      {!card ? (
        <div>
          <p role="status" className="text-lg font-bold text-lingo-text">{polish ? "Powtórka zakończona." : "Review complete."}</p>
          <button type="button" onClick={onClose} className="mt-3 font-bold text-lingo-blue">{polish ? "Wróć do Words" : "Back to Words"}</button>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-lingo-text-light">
            {polish ? "Powiedz po polsku. Podaj drugi wariant i wyjaśnij różnicę." : "Say it in the target language before revealing the answer."}
          </p>
          <p className="text-xl font-black text-lingo-text">{note?.meaning ?? card.translation.split("\n")[0]}</p>
          {note && <p className="mt-3 text-sm text-lingo-text">Sytuacja: {note.context}</p>}
          {!revealed ? (
            <button type="button" onClick={() => setRevealed(true)} className="mt-5 w-full rounded-xl bg-lingo-blue px-4 py-3 font-bold text-white">
              {polish ? "Odkryj odpowiedź" : "Reveal answer"}
            </button>
          ) : (
            <div className="mt-5 border-t border-lingo-border pt-4">
              <p className="text-lg font-black text-lingo-text">{note?.phrase ?? card.word}</p>
              <p className="mt-3 whitespace-pre-line text-sm text-lingo-text">{card.translation}</p>
              <p className="mt-4 text-xs text-lingo-text-light">
                {polish ? "Oceń przypomnienie i wyjaśnienie różnicy. To samoocena, bez automatycznej oceny wymowy." : "Rate your recall. This is self-assessment."}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {([
                  [0, polish ? "Jeszcze raz" : "Again"], [3, polish ? "Trudno" : "Hard"],
                  [4, polish ? "Dobrze" : "Good"], [5, polish ? "Łatwo" : "Easy"],
                ] as const).map(([quality, label]) => (
                  <button type="button" key={quality} disabled={pending} onClick={() => rate(quality)}
                    className="rounded-lg border-2 border-lingo-border px-2 py-3 text-sm font-bold text-lingo-text hover:border-lingo-blue disabled:opacity-50">
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-lingo-red">{error}</p>}
        </>
      )}
    </section>
  );
}
