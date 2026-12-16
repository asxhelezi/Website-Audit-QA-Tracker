// Turns the `actor` sent by the browser into the display name stored in history.
// There is no login: this is a consistency rule, not security (see Known limitations).
import "server-only";
import { TESTER_NAME } from "./constants";
import { getDeveloper } from "./db";
import type { ActorT } from "./validation";

export async function actorName(actor: ActorT): Promise<string | null> {
  if (actor.role === "tester") return TESTER_NAME;
  return (await getDeveloper(actor.developer_id))?.name ?? null;
}
