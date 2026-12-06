declare const prisma: any;

export async function GET() {
  const data = await prisma.record.findMany();
  return Response.json(data);
}
