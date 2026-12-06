declare const prisma: any;

export async function GET(request: Request) {
  const [users, upstream] = await Promise.all([
    prisma.user.findMany({ take: 20, select: { id: true, name: true } }),
    fetch("https://api.example.test/users", { signal: request.signal }),
  ]);
  return Response.json({ users, upstream });
}
