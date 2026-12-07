class UserQueries {
  static async activeUsers() {
    return db.select();
  }
}

export async function loadUsers() {
  return UserQueries.activeUsers();
}

export async function unusedAdminOverview() {
  await db.select();
  await db.select();
}

const db = { select: async () => [] };
