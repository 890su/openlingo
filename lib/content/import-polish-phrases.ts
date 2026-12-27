import { db } from "../db";
import { srsCard } from "../db/schema";
import { sql } from "drizzle-orm";
import { loadPolishPhrasePack } from "./polish-phrase-pack";

/** Update teaching notes only; never reset an existing card's review schedule. */
export async function importPolishPhrases(userIds: string[]) {
  if (!userIds.length) return 0;
  const cards = loadPolishPhrasePack();
  await db.transaction(async tx => {
    for (const userId of userIds) {
      await tx.insert(srsCard).values(cards.map(card => ({
        word: card.word, language: "pl", userId, translation: card.back,
        cefrLevel: "B1", pos: "phrase", exampleNative: card.example,
        status: "new", nextReviewAt: null,
      }))).onConflictDoUpdate({
        target: [srsCard.word, srsCard.language, srsCard.userId],
        set: {
          translation: sql`excluded.translation`, exampleNative: sql`excluded.example_native`,
        },
      });
    }
  });
  return cards.length;
}
