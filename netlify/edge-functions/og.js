// Adds WhatsApp / Facebook / Telegram link previews.
// Crawlers do not run JavaScript, so the preview tags must be in the HTML the server sends.
const FALLBACK_URL = "https://ckssrujoryxlolecmjlf.supabase.co";
const FALLBACK_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNrc3NydWpvcnl4bG9sZWNtamxmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNzU5ODksImV4cCI6MjExMTY1MTk4OX0.FhNP_9tneYBewK-YfH7RdtnBRfjfoiThfqZYZJUIdpQ";

export default async (request, context) => {
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/a\/([a-z0-9-]+)\/?$/);
  const isHome = url.pathname === "/";
  if (!match && !isHome) return context.next();

  const response = await context.next();
  const html = await response.text();
  const done = (body) =>
    new Response(body, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=300, s-maxage=600",
      },
    });

  let title = "Frontline Journal";
  let description = "News. Insight. Opportunities.";
  let image = "";
  let pageUrl = url.origin + "/";
  let type = "website";

  if (match) {
    const slug = match[1];
    let article = null;
    try {
      const base = (Deno.env.get("SUPABASE_URL") || FALLBACK_URL).replace(/\/$/, "");
      const key = Deno.env.get("SUPABASE_ANON_KEY") || FALLBACK_KEY;
      const api =
        base + "/rest/v1/articles?select=title,summary,cover_image&status=eq.published&slug=eq." +
        encodeURIComponent(slug) + "&limit=1";
      const r = await fetch(api, { headers: { apikey: key, authorization: "Bearer " + key } });
      if (r.ok) article = (await r.json())[0] || null;
    } catch (e) {}
    if (!article) return done(html);
    title = article.title || title;
    description = article.summary || description;
    if (/^https:\/\//.test(article.cover_image || "")) image = article.cover_image;
    pageUrl = url.origin + "/a/" + slug;
    type = "article";
  }
  if (!image) image = url.origin + "/share-default.jpg";

  const e = escapeHtml;
  const block = [
    '<meta name="description" content="' + e(description) + '">',
    '<meta property="og:type" content="' + type + '">',
    '<meta property="og:site_name" content="Frontline Journal">',
    '<meta property="og:title" content="' + e(title) + '">',
    '<meta property="og:description" content="' + e(description) + '">',
    '<meta property="og:url" content="' + e(pageUrl) + '">',
    '<meta property="og:image" content="' + e(image) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + e(title) + '">',
    '<meta name="twitter:description" content="' + e(description) + '">',
    '<meta name="twitter:image" content="' + e(image) + '">',
  ].join("\n");

  // Remove any existing preview tags (works even if Netlify minified the HTML and stripped comments),
  // then put the new ones at the very top of <head>.
  let out = html
    .replace(/<!--og-->[\s\S]*?<!--\/og-->/g, "")
    .replace(/<meta\s+(?:property|name)=["']?(?:og:[\w:.-]+|twitter:[\w:.-]+|description)["']?[^>]*>/gi, "");
  out = out.replace(/<head[^>]*>/i, (m) => m + block);
  if (match) out = out.replace(/<title>[^<]*<\/title>/i, () => "<title>" + e(title) + " · Frontline Journal</title>");
  return done(out);
};

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
