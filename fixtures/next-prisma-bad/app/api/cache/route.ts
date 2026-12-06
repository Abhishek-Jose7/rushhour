declare const prisma: any;
declare function unstable_cache<T>(callback: () => Promise<T>): () => Promise<T>;

export async function POST() {
  const getUsers = unstable_cache(() => prisma.user.findMany());
  await prisma.user.update({ where: { id: "1" }, data: { name: "Updated" } });
  return Response.json(await getUsers());
}
