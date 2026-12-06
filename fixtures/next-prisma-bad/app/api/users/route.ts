declare const prisma: any;

export async function GET() {
  const users = await prisma.user.findMany();
  for (const user of users) {
    await prisma.post.findMany({ where: { userId: user.id } });
  }
  const upstream = await fetch("https://api.example.test/users");
  return Response.json({ users, upstream });
}
