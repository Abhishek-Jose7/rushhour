import { loadUsers } from "../../../lib/users";

export async function GET() {
  return Response.json(await loadUsers());
}
