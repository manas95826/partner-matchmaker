import { talent } from "@/lib/graft";
import { fail, ok, str, strs } from "@/lib/http";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await talent.marketSnapshot(strs(b.skills), str(b.city)));
  } catch (e) {
    return fail(e);
  }
}
