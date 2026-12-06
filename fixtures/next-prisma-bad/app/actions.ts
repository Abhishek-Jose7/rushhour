"use server";

declare const prisma: any;

export async function saveUser(id: string) {
  return prisma.user.update({ where: { id }, data: { active: true } });
}
