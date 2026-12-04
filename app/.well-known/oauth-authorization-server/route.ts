import { authServerMeta } from "@/lib/oauth";

export const GET = (req: Request) => Response.json(authServerMeta(new URL(req.url).origin));
