import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { ensureSchemaExists } from './bootstrap.ts';
import { users } from './schema.ts';

const OWNER_ADMIN_EMAIL = 'manikharjai635@gmail.com';

export async function getOrCreateUser(uid: string, email: string, fullName?: string) {
  try {
    await ensureSchemaExists();
    const normalizedEmail = email.trim().toLowerCase();
    const isOwner = normalizedEmail === OWNER_ADMIN_EMAIL;

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      if (isOwner && current.role !== 'admin') {
        const updated = await db
          .update(users)
          .set({ role: 'admin', email: normalizedEmail })
          .where(eq(users.id, current.id))
          .returning();
        return updated[0];
      }
      return current;
    }

    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingByEmail.length > 0) {
      const current = existingByEmail[0];
      const updated = await db
        .update(users)
        .set({
          uid,
          fullName:
            current.fullName ||
            fullName?.trim() ||
            normalizedEmail.split('@')[0] ||
            'URBANFLEX Member',
          ...(isOwner ? { role: 'admin' } : {}),
        })
        .where(eq(users.id, current.id))
        .returning();
      return updated[0];
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        fullName: fullName?.trim() || normalizedEmail.split('@')[0] || 'URBANFLEX Member',
        role: isOwner ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          ...(isOwner ? { role: 'admin' } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Failed to sync user in database:', error);
    throw new Error('Unable to sync user account. Please try again.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to fetch user by uid:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
