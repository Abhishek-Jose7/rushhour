import { UserRepository } from "../../../src/users/user-repository";
import { UserService } from "../../../src/users/user-service";

export async function GET() {
  const service = new UserService(new UserRepository());
  return Response.json(await service.dashboard());
}
