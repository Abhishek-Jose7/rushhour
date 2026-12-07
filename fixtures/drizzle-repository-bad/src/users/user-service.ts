import type { UserRepository } from "./user-repository";

export class UserService {
  constructor(private readonly repository: UserRepository) {}

  async dashboard() {
    const users = await this.repository.list();
    for (const user of users) {
      await this.repository.rolesFor(user.id);
    }

    const preferences = await this.repository.preferences();
    const permissions = await this.repository.permissions();
    return { users, preferences, permissions };
  }
}
