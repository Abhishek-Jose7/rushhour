declare const prisma: any;

export async function GET(request: Request) {
  const users = await prisma.user.findMany({ take: 20, select: { id: true, name: true } });
  const upstream = await fetch("https://api.example.test/users", { signal: request.signal });
  return Response.json({ users, upstream });
}
