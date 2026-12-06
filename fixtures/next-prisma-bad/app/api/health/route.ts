declare const prisma: any;

export async function GET() {
  const rows = await prisma.user.findMany();
  return Response.json({ ok: true, database: rows.length });
}
