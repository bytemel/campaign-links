// Gives the demo stats page its campaign name in the title and share preview.
// Private campaigns keep the generic page: their stats link is secret and the key never reaches the server.
export const SITE = "https://campaign-links-theta.vercel.app";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Function replacers, so a "$" in a programme name is never read as a replacement pattern.
export function withMeta(html, { title, description, url, heading, noindex }) {
  const t = esc(title), d = esc(description), u = esc(url);
  let out = html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${t}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + d)
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, a) => a + t)
    .replace(/(<meta property="og:description" content=")[^"]*/, (_, a) => a + d)
    .replace(/(<meta property="og:url" content=")[^"]*/, (_, a) => a + u)
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => a + u);
  if (heading) out = out.replace(/(<h1 id="title">)[^<]*/, (_, a) => a + esc(heading));
  if (noindex) out = out.replace("</head>", () => '  <meta name="robots" content="noindex">\n</head>');
  return out;
}

export function metaFor(view, slug, c) {
  const name = String(c.name || "").slice(0, 90);
  return { title: `${name}: clicks by channel`, description: `Which channel brought people to ${name}: one short link per channel, link previews left out.`, url: `${SITE}/${view}/${slug}`, heading: name };
}

// Which page a request is for: from the rewrite's query, or from the path itself.
export function pageTarget(url, views) {
  const u = new URL(url);
  const m = u.pathname.match(/^\/([a-z])\/([a-z0-9]{3,16})\/?$/i);
  const view = u.searchParams.get("view") || m?.[1] || "";
  const slug = (u.searchParams.get("slug") || m?.[2] || "").toLowerCase();
  return views.includes(view) && /^[a-z0-9]{3,16}$/.test(slug) ? { view, slug } : null;
}
