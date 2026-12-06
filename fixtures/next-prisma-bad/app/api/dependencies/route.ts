declare const prisma: any;
declare function syncGraph(): Promise<void>;
declare function getProfile(): Promise<{ id: string }>;
declare function getItems(userId: string): Promise<unknown[]>;

export async function GET() {
  await syncGraph();
  await prisma.post.create({ data: { title: "first" } });
  await prisma.post.update({ where: { id: "1" }, data: { title: "second" } });
  const profile = await getProfile();
  const items = await getItems(profile.id);
  return Response.json({ items });
}
