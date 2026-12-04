import { resourceMeta } from "@/lib/oauth";

export const GET = (req: Request) => Response.json(resourceMeta(new URL(req.url).origin));
