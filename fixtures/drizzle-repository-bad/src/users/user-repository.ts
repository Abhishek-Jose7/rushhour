import { eq } from "drizzle-orm";
import { db } from "../db";
import { permissions, preferences, userRoles, users } from "../schema";

const relatedReads = {
  rolesFor: async (userId: number) => db.select().from(userRoles).where(eq(userRoles.userId, userId)),
};

export class UserRepository {
  async list() {
    return db.select().from(users);
  }

  async rolesFor(userId: number) {
    return relatedReads.rolesFor(userId);
  }

  async preferences() {
    return db.select().from(preferences);
  }

  async permissions() {
    return db.select().from(permissions);
  }
}
