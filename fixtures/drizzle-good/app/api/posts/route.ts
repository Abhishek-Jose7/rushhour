import { gt } from "drizzle-orm";
import { db } from "../../../db/index";
import { posts, users } from "../../../db/schema";

export async function GET() {
  const people = await db.select({ id: users.id, name: users.name }).from(users).limit(20);
  const page = await db.select({ id: posts.id, title: posts.title }).from(posts).where(gt(posts.id, 0)).limit(20);
  return Response.json({ people, page });
}
