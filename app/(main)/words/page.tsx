import { getAllCards, getSrsStats } from "@/lib/actions/srs";
import { getTargetLanguage } from "@/lib/actions/preferences";
import { loadLanguageRaw } from "@/lib/words";
import { WordExplorer } from "./word-explorer";
import { redirect } from "next/navigation";
import Link from "next/link";
import { loadPolishPhrasePack } from "@/lib/content/polish-phrase-pack";


export default async function WordsPage({ searchParams }: {
  searchParams: Promise<{ deck?: string }>;
}) {
  const params = await searchParams;
  const polishDeck = params.deck === "polish-nuances";
  const language = polishDeck ? "pl" : await getTargetLanguage();
  if (!language) redirect("/chat");

  const [words, srsCards, stats] = await Promise.all([
    loadLanguageRaw(language),
    getAllCards(language),
    getSrsStats(language),
  ]);

  return (
    <div className="mx-auto max-w-2xl">
      {language !== "pl" && (
        <Link href="/words?deck=polish-nuances" className="mb-4 block text-sm font-bold text-lingo-blue underline">
          Polski: warianty i użycie
        </Link>
      )}
      <WordExplorer
        key={`${language}-${polishDeck ? "nuances" : "all"}`}
        words={words}
        srsCards={srsCards}
        srsStats={stats}
        language={language}
        phrasePack={language === "pl" ? loadPolishPhrasePack() : []}
        initialPhraseFilter={polishDeck}
      />
    </div>
  );
}
