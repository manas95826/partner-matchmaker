// Copies the canonical blog draft (../docs/blog-post.md) into the app so /blog can render it.
// On Vercel only web/ is uploaded, so ../docs is absent there: keep the copy made at deploy time.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

const src = new URL("../../docs/blog-post.md", import.meta.url);
const dst = new URL("../src/content/blog-post.md", import.meta.url);
mkdirSync(new URL("../src/content/", import.meta.url), { recursive: true });
if (existsSync(src)) {
  copyFileSync(src, dst);
  console.log("sync-blog: copied docs/blog-post.md");
} else if (!existsSync(dst)) {
  throw new Error("sync-blog: no docs/blog-post.md and no existing copy");
} else {
  console.log("sync-blog: using existing copy");
}
