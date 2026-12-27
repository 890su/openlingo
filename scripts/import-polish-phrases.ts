import { db, client } from "../lib/db";
import { user } from "../lib/db/schema";
import { eq } from "drizzle-orm";
import { importPolishPhrases } from "../lib/content/import-polish-phrases";
import { loadPolishPhrasePack } from "../lib/content/polish-phrase-pack";

try {
  const cards = loadPolishPhrasePack();
  if (process.argv.includes("--check")) {
    console.log(`Validated ${cards.length} Polish phrases with contexts and comparisons.`);
  } else {
    const index = process.argv.indexOf("--user-id");
    const userId = index >= 0 ? process.argv[index + 1] : undefined;
    if (index >= 0 && !userId) throw new Error("--user-id requires an ID");
    const accounts = userId
      ? await db.select({ id: user.id }).from(user).where(eq(user.id, userId))
      : await db.select({ id: user.id }).from(user);
    if (!accounts.length) throw new Error("No matching accounts");
    await importPolishPhrases(accounts.map(account => account.id));
    console.log(`Imported ${cards.length} Polish phrase cards for ${accounts.length} accounts; schedules preserved.`);
  }
} finally {
  await client.end();
}
