import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, client } from "../lib/db";
import { user, article, dictionaryWord, srsCard } from "../lib/db/schema";

const language = z.enum(["en", "pl"]);
const level = z.enum(["A2", "B1"]);
const packSchema = z.object({
  version: z.literal(1),
  articles: z.array(z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    language, level, title: z.string().min(1),
    blocks: z.array(z.object({ original: z.string().min(1), translated: z.string().min(1) })).min(4),
  })).length(8),
  phrases: z.array(z.object({
    language, level, word: z.string().min(1),
    translation: z.string().min(1), english: z.string().min(1),
  })).length(48),
});

try {
  const pack = packSchema.parse(JSON.parse(readFileSync("content/reading-practice.json", "utf8")));
  const articleIds = new Set(pack.articles.map(a => a.id));
  const phraseIds = new Set(pack.phrases.map(p => `${p.language}:${p.word.toLowerCase()}`));
  if (articleIds.size !== pack.articles.length || phraseIds.size !== pack.phrases.length) {
    throw new Error("Duplicate material IDs or phrases");
  }
  for (const code of ["en", "pl"]) {
    if (pack.articles.filter(a => a.language === code).length !== 4 ||
        pack.phrases.filter(p => p.language === code).length !== 24) {
      throw new Error(`Unexpected material count for ${code}`);
    }
  }
  if (process.argv.includes("--check")) {
    console.log("Reading pack validated: 8 texts with translations and 48 unique phrases.");
  } else {
    const userIndex = process.argv.indexOf("--user-id");
    const selectedUser = userIndex >= 0 ? process.argv[userIndex + 1] : undefined;
    if (userIndex >= 0 && !selectedUser) throw new Error("--user-id requires an ID");
    const users = selectedUser
      ? await db.select({ id: user.id }).from(user).where(eq(user.id, selectedUser))
      : await db.select({ id: user.id }).from(user);
    if (users.length === 0) throw new Error("No matching accounts; nothing imported");

    await db.transaction(async tx => {
      await tx.insert(dictionaryWord).values(pack.phrases.map(p => ({
        word: p.word.toLowerCase(), language: p.language, pos: "phrase",
        cefrLevel: p.level, englishTranslation: p.english,
        exampleSentenceNative: p.word, exampleSentenceEnglish: p.english,
        usefulForFlashcard: true,
      }))).onConflictDoNothing();

      for (const account of users) {
        await tx.insert(article).values(pack.articles.map(a => ({
          id: "practice-read-" + createHash("sha256").update(`${account.id}:${a.id}`).digest("hex").slice(0, 32),
          userId: account.id,
          sourceUrl: "https://github.com/890su/openlingo/blob/main/content/reading-practice.json",
          title: a.title, sourceLanguage: "Russian",
          targetLanguage: a.language === "en" ? "English" : "Polish",
          cefrLevel: a.level,
          originalContent: a.blocks.map(b => b.original).join("\n\n"),
          translatedContent: JSON.stringify(a.blocks),
          status: "completed", translationProgress: a.blocks.length,
          totalParagraphs: a.blocks.length,
          wordCount: a.blocks.map(b => b.translated).join(" ").trim().split(/\s+/).length,
        }))).onConflictDoNothing();

        await tx.insert(srsCard).values(pack.phrases.map(p => ({
          word: p.word.toLowerCase(), language: p.language, userId: account.id,
          translation: p.translation, cefrLevel: p.level, pos: "phrase",
          exampleNative: p.word, exampleEnglish: p.english,
          status: "new", nextReviewAt: null,
        }))).onConflictDoNothing();
      }
    });
    console.log(`Read/Words material imported for ${users.length} account(s): 4 texts and 24 phrases per language.`);
    console.log("Existing articles, cards and review schedules preserved.");
  }
} finally {
  await client.end();
}
