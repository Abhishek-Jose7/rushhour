import { eq } from "drizzle-orm";
import { db } from "../../../db/index";
import { posts, users } from "../../../db/schema";

export async function GET() {
  const people = await db.select().from(users);
  for (const person of people) {
    await db.query.posts.findMany({ where: eq(posts.userId, person.id) });
  }
  const allPosts = await db.select().from(posts);
  const oldPage = await db.select().from(posts).offset(250);
  return Response.json({ people, allPosts, oldPage });
}
