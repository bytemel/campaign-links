// Campaign Links front end. Home (/) and stats (/s/slug#key=...).
import qrcode from "./vendor/qrcode.mjs";

const $ = (id) => document.getElementById(id);
const path = location.pathname.split("/").filter(Boolean);
const slug = path[0] === "s" ? (path[1] || "").toLowerCase() : "";
const key = new URLSearchParams(location.hash.slice(1)).get("key") || "";
// Same ids as lib/core.js CHANNELS; the server checks them again.
const CHANNELS = [["whatsapp", "WhatsApp"], ["linkedin", "LinkedIn"], ["x", "X"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["tiktok", "TikTok"], ["email", "Email"], ["sms", "SMS"], ["poster", "Poster QR"], ["partner", "Partner shares"]];
const DEFAULT_ON = new Set(["whatsapp", "linkedin", "instagram", "email", "poster"]);
const SVG = "http://www.w3.org/2000/svg";
const nf = new Intl.NumberFormat("en-KE");

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k != null && k !== false));
  return node;
}
function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
function status(message, kind = "") {
  $("status").hidden = !message;
  $("status").textContent = message || "";
  $("status").className = `notice ${kind}`;
}
async function api(url, { method = "GET", body } = {}) {
  const headers = { "content-type": "application/json" };
  if (key) headers["x-manage-key"] = key;
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({ ok: false, message: "The server did not answer properly." }));
  if (!res.ok || data.ok === false) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  const out = svg("svg", { viewBox: `-4 -4 ${n + 8} ${n + 8}`, role: "img", "aria-label": `QR code for ${text}`, "shape-rendering": "crispEdges", xmlns: SVG });
  out.append(svg("rect", { x: -4, y: -4, width: n + 8, height: n + 8, fill: "#fff" }), svg("path", { d, fill: "#000" }));
  return out;
}

// Poster-ready PNG: the modules painted straight onto a canvas (no image load, so the CSP stays strict),
// with the channel name and the link printed under the code.
function qrPng(text, label) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const W = 1200, px = Math.floor(W / (n + 8)), off = Math.floor((W - px * n) / 2);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: W + 170 });
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#000";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(off + c * px, off + r * px, px, px);
  g.textAlign = "center";
  g.font = "700 64px Geist, system-ui, sans-serif";
  g.fillText(label, W / 2, W + 40, W - 80);
  g.font = "500 40px Geist, system-ui, sans-serif";
  g.fillStyle = "#333";
  g.fillText(text.replace(/^https?:\/\//, ""), W / 2, W + 115, W - 80);
  return new Promise((done) => canvas.toBlob(done, "image/png"));
}

const fileName = (label) => `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "campaign"}-qr`;
function showQr(link, label) {
  const code = qrSvg(link);
  $("qr").replaceChildren(code);
  $("qr-h").textContent = `QR code: ${label}`;
  $("qr-link").textContent = link;
  $("qr-download").href = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(code)], { type: "image/svg+xml" }));
  $("qr-download").download = `${fileName(label)}.svg`;
  $("qr-png").removeAttribute("href");
  $("qr-png").setAttribute("aria-disabled", "true");
  qrPng(link, label).then((blob) => {
    $("qr-png").href = URL.createObjectURL(blob);
    $("qr-png").download = `${fileName(label)}.png`;
    $("qr-png").removeAttribute("aria-disabled");
  });
  $("qr-dialog").showModal();
}

function drawDays(s, demo) {
  const totals = s.days.map((_, i) => s.channels.reduce((sum, c) => sum + c.series[i], 0));
  const max = Math.max(1, ...totals);
  // Bars only in the SVG; dates and the scale are HTML, so they stay readable when the chart shrinks on a phone.
  const W = 560, H = 160, top = 8, gap = 4;
  const colW = (W - gap * (totals.length - 1)) / totals.length;
  const chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", role: "img", "aria-label": `People per day: ${totals.map((t, i) => `${s.days[i]} ${t}`).join(", ")}` });
  chart.append(svg("line", { class: "grid", x1: 0, x2: W, y1: top + 0.5, y2: top + 0.5 }), svg("line", { class: "axis", x1: 0, x2: W, y1: H - 0.5, y2: H - 0.5 }));
  const tip = el("div", { className: "tip", hidden: true });
  const fmt = new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", timeZone: "UTC" });
  const dayName = (i) => fmt.format(new Date(`${s.days[i]}T00:00:00Z`));
  totals.forEach((t, i) => {
    const x = i * (colW + gap);
    const h = t ? Math.max(3, ((H - top) * t) / max) : 0;
    const label = `${dayName(i)}: ${t} ${t === 1 ? "person" : "people"}`;
    const hit = svg("rect", { class: "col-hit", x, y: 0, width: colW, height: H, tabindex: 0, "aria-label": label });
    const col = svg("rect", { class: "col", x, y: H - h, width: colW, height: h, rx: 3 });
    const show = () => {
      tip.hidden = false;
      tip.textContent = label;
      tip.style.left = `${((x + colW / 2) / W) * 100}%`;
      tip.style.top = `${((H - h) / H) * 100}%`;
    };
    hit.addEventListener("pointerenter", show);
    hit.addEventListener("focus", show);
    hit.addEventListener("pointerleave", () => { tip.hidden = true; });
    hit.addEventListener("blur", () => { tip.hidden = true; });
    chart.append(hit, col);
  });
  const mid = Math.floor(totals.length / 2);
  const plot = el("div", { className: "days-plot" }, el("span", { className: "days-max", ariaHidden: "true", textContent: nf.format(max) }), el("div", { className: "days-svg" }, chart, tip));
  const axis = el("div", { className: "days-axis", ariaHidden: "true" }, ...[0, mid, totals.length - 1].map((i) => el("span", { textContent: dayName(i) })));
  $("days").replaceChildren(plot, axis);
  const peak = totals.indexOf(Math.max(...totals));
  const sample = demo && s.seeded ? " Sample clicks are spread over the last 14 days so the chart is never empty." : "";
  $("days-hint").textContent = totals[peak] ? `Busiest day: ${dayName(peak)} with ${totals[peak]}. Hover or tab through the columns for each day.${sample}` : "No clicks in the last 14 days yet.";
}

function render(data) {
  const s = data.stats;
  $("title").textContent = data.campaign.name;
  document.title = `${data.campaign.name} | Campaign Links`;
  $("lead").textContent = data.campaign.demo ? "The demo campaign. Click any link below, then reload: your visit shows up." : "Your campaign. Share each link only in its own channel so the counts mean something.";
  $("t-people").textContent = nf.format(s.people);
  $("t-people-sub").textContent = s.seeded ? `${nf.format(s.seeded)} are sample clicks from setup` : "clicked a link";
  const top = s.channels[0];
  $("t-top").textContent = top && top.people ? top.label : "None yet";
  $("t-top-sub").textContent = top && top.people && s.people ? `${Math.round((top.people / s.people) * 100)}% of people` : "";
  $("t-phone").textContent = s.people ? `${Math.round(((s.devices.phone || 0) / s.people) * 100)}%` : "0%";
  $("t-previews").textContent = nf.format(s.previews);

  const max = Math.max(1, ...s.channels.map((c) => c.people));
  $("bars").replaceChildren(...s.channels.map((c) => el("li", { className: "bar-row" },
    el("span", { className: "bar-label", textContent: c.label }),
    el("span", { className: "bar-track", role: "img", ariaLabel: `${c.label}: ${c.people} people` }, (() => { const f = el("span", { className: "bar-fill" }); f.style.width = `${(c.people / max) * 100}%`; f.style.display = "block"; return f; })()),
    el("span", { className: "bar-num", textContent: nf.format(c.people) }),
    c.previews ? el("span", { className: "bar-sub", textContent: `plus ${c.previews} link previews, not counted` }) : null)));
  drawDays(s, data.campaign.demo);

  const host = `${location.host}/c/`;
  $("link-rows").replaceChildren(...data.links.map((l) => {
    const url = `${location.origin}/c/${l.code}`;
    // The WhatsApp link is the one meant for WhatsApp, so only that row gets a share button.
    const wa = l.channel === "whatsapp" ? el("a", { className: "btn", href: `https://wa.me/?text=${encodeURIComponent(`${data.campaign.name}: ${url}`)}`, target: "_blank", rel: "noopener", textContent: "WhatsApp" }) : null;
    return el("tr", {},
      el("td", {}, el("strong", { textContent: l.label })),
      el("td", { className: "code" }, el("a", { href: url, target: "_blank", rel: "noopener" }, el("span", { className: "code-host", textContent: host }), el("wbr"), el("span", { className: "code-id", textContent: l.code }))),
      el("td", {}, el("div", { className: "actions" },
        el("button", { className: "btn", type: "button", textContent: "Copy", onclick: async (e) => { try { await navigator.clipboard.writeText(url); e.target.textContent = "Copied"; setTimeout(() => { e.target.textContent = "Copy"; }, 1500); } catch { showQr(url, l.label); } } }),
        el("button", { className: "btn", type: "button", textContent: "QR", onclick: () => showQr(url, l.label) }),
        wa)));
  }));
  $("dest").textContent = data.campaign.destination;
  $("expires").textContent = data.campaign.expiresAt ? `Links work until ${new Date(data.campaign.expiresAt).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}` : "";
  $("demo-note").hidden = !data.campaign.demo;
  if (!data.campaign.demo) {
    $("private-card").hidden = false;
    $("stats-link").value = location.href;
    $("manage-card").hidden = false;
    const used = new Set(data.links.map((l) => l.channel));
    const free = CHANNELS.filter(([id]) => !used.has(id));
    const ticked = new Set([...document.querySelectorAll("#add-boxes input:checked")].map((i) => i.value));
    $("add-boxes").replaceChildren(...free.map(([id, label]) => checkbox(id, label, ticked.has(id))));
    if (document.activeElement !== $("m-dest")) $("m-dest").value = data.campaign.destination;
  }
}

const checkbox = (id, label, on) => el("label", { className: "check" }, el("input", { type: "checkbox", name: "channels", value: id, checked: on }), label);

async function change(body, form, done) {
  const btn = form.querySelector("[type=submit]");
  btn.disabled = true;
  try {
    const r = await api("/api/campaigns", { method: "PATCH", body: { slug, ...body } });
    status(done(r), "notice-ok");
    form.reset();
    await load();
  } catch (err) {
    status(err.message, "notice-alert");
  } finally {
    btn.disabled = false;
  }
}

async function load() {
  try {
    render(await api(`/api/campaigns?slug=${encodeURIComponent(slug)}`));
  } catch (e) {
    status(e.message, "notice-alert");
  }
}

$("qr-close").addEventListener("click", () => $("qr-dialog").close());
document.addEventListener("click", async (e) => {
  const id = e.target.dataset?.copy;
  if (!id) return;
  $(id).select();
  try { await navigator.clipboard.writeText($(id).value); e.target.textContent = "Copied"; } catch { document.execCommand("copy"); }
  setTimeout(() => { e.target.textContent = "Copy"; }, 1500);
});

if (slug) {
  $("stats").hidden = false;
  $("add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    change({ channels: f.getAll("channels"), custom: f.get("custom") }, e.target, (r) => `${r.added} new ${r.added === 1 ? "link" : "links"} added. Find ${r.added === 1 ? "it" : "them"} in Your links.`);
  });
  $("dest-form").addEventListener("submit", (e) => {
    e.preventDefault();
    change({ destination: new FormData(e.target).get("destination") }, e.target, () => "Saved. Every short link now sends people to the new page.");
  });
  load();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") load(); });
} else {
  $("home").hidden = false;
  $("channel-boxes").replaceChildren(...CHANNELS.map(([id, label]) => checkbox(id, label, DEFAULT_ON.has(id))));
  $("create").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    try {
      const data = await api("/api/campaigns", { method: "POST", body: { name: form.get("name"), destination: form.get("destination"), channels: form.getAll("channels"), custom: form.get("custom") } });
      location.assign(`/s/${data.slug}#key=${data.key}`);
    } catch (err) {
      status(err.message, "notice-alert");
    }
  });
}
