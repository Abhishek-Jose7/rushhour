declare const prisma: any;
declare const session: any;
declare function scryptSync(value: string): string;

export async function GET() {
  const userId = session.user.id;
  const users = await prisma.user.findMany();
  for (const user of users) {
    await prisma.post.findMany({ where: { userId: user.id } });
  }
  const upstream = await fetch("https://api.example.test/users");
  const duplicate = await fetch("https://api.example.test/users");
  const first = await fetch("https://api.example.test/first");
  const second = await fetch("https://api.example.test/second");
  const allPosts = await Promise.all(users.map((user: any) => prisma.post.findMany({ where: { userId: user.id } })));
  const oldPage = await prisma.post.findMany({ skip: 100 });
  const synchronous = scryptSync(userId);
  const publicResponse = new Response("ok", { headers: { "Cache-Control": "public, s-maxage=600" } });
  return Response.json({ users, upstream, duplicate, first, second, allPosts, oldPage, synchronous, publicResponse, userId });
}
