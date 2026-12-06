declare class PrismaClient { user: any; }

export async function GET() {
  const prisma = new PrismaClient();
  return Response.json(await prisma.user.findMany({ take: 10, select: { id: true } }));
}
