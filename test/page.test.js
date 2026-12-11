import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withMeta, metaFor, pageTarget } from "../lib/page.js";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

test("the demo stats link gets its campaign name in the title, preview and heading", () => {
  const out = withMeta(html, metaFor("s", "demo", { name: "Demo Hub cohort 5 applications" }));
  assert.match(out, /<title>Demo Hub cohort 5 applications: clicks by channel<\/title>/);
  assert.match(out, /<meta property="og:title" content="Demo Hub cohort 5 applications: clicks by channel">/);
  assert.match(out, /<meta property="og:url" content="https:\/\/campaign-links-theta.vercel.app\/s\/demo">/);
  assert.match(out, /<link rel="canonical" href="https:\/\/campaign-links-theta.vercel.app\/s\/demo">/);
  assert.match(out, /<h1 id="title">Demo Hub cohort 5 applications<\/h1>/);
});

test("names are escaped and never read as replacement patterns", () => {
  const out = withMeta(html, metaFor("s", "demo", { name: `<script>x</script> "$1" & $&` }));
  assert.ok(!out.includes("<script>x"));
  assert.match(out, /<h1 id="title">&lt;script&gt;x&lt;\/script&gt; &quot;\$1&quot; &amp; \$&amp;<\/h1>/);
});

test("the page and slug come from the rewrite query or the path", () => {
  assert.deepEqual(pageTarget("https://x.app/api/page?view=s&slug=Demo", ["s"]), { view: "s", slug: "demo" });
  assert.deepEqual(pageTarget("https://x.app/s/demo", ["s"]), { view: "s", slug: "demo" });
  assert.equal(pageTarget("https://x.app/api/page?view=s&slug=../etc", ["s"]), null);
  assert.equal(pageTarget("https://x.app/", ["s"]), null);
});
