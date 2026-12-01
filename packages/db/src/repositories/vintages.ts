import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { vintages } from "../schema/index.ts";

export type Vintage = typeof vintages.$inferSelect;

/** The vintage the API serves, if one is live. */
export async function activeVintage(db: Db): Promise<Vintage | null> {
  const [row] = await db
    .select()
    .from(vintages)
    .where(eq(vintages.status, "active"))
    .limit(1);
  return row ?? null;
}

export async function findVintage(db: Db, id: string): Promise<Vintage | null> {
  const [row] = await db
    .select()
    .from(vintages)
    .where(eq(vintages.id, id))
    .limit(1);
  return row ?? null;
}

export async function listVintages(db: Db): Promise<Vintage[]> {
  return db.select().from(vintages).orderBy(desc(vintages.id));
}

/** Notes a vintage being loaded, starting it over if an earlier load didn't finish. */
export async function startVintage(
  db: Db,
  values: Pick<Vintage, "id" | "schemaName" | "asOf" | "filesFingerprint">,
): Promise<void> {
  await db
    .insert(vintages)
    .values({ ...values, status: "loading" })
    .onConflictDoUpdate({
      target: vintages.id,
      set: {
        schemaName: values.schemaName,
        asOf: values.asOf,
        filesFingerprint: values.filesFingerprint,
        status: "loading",
        stats: null,
        loadedAt: null,
      },
    });
}

export async function finishVintage(
  db: Db,
  id: string,
  stats: Record<string, unknown>,
): Promise<void> {
  await db
    .update(vintages)
    .set({ status: "loaded", stats, loadedAt: sql`now()` })
    .where(eq(vintages.id, id));
}

/** Makes a loaded vintage the live one, retiring the one before it, in one go. */
export async function activateVintage(db: Db, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(vintages)
      .where(eq(vintages.id, id));
    if (!target) throw new Error(`No vintage ${id}`);
    if (target.status === "loading") {
      throw new Error(`Vintage ${id} hasn't finished loading`);
    }
    if (target.status === "active") return;
    await tx
      .update(vintages)
      .set({ status: "retired" })
      .where(eq(vintages.status, "active"));
    await tx
      .update(vintages)
      .set({ status: "active", activatedAt: sql`now()` })
      .where(eq(vintages.id, id));
  });
}
