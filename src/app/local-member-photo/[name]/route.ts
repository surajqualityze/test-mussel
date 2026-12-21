import { readFile } from "node:fs/promises";
import { join } from "node:path";

// FQ-02: owner-approved Figma photos are local demo references only.
export async function GET(_request: Request, { params }: RouteContext<"/local-member-photo/[name]">) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const { name } = await params;
  if (!["detail", "kavya", "rohan", "progress", "membership", "attendance", "profile", "notifications", "settings", "workout"].includes(name)) return new Response(null, { status: 404 });
  try {
    const photo = await readFile(join(process.cwd(), ".local-testing", "member-photos", name + ".png"));
    return new Response(new Uint8Array(photo), { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
