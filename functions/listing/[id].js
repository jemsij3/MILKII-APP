const CATEGORY_LABELS = {
  properties: "Properties",
  vehicle: "Vehicle",
  electronics: "Electronics",
  fashion: "Fashion & Beauty",
  home: "Home & Furniture",
  babies_kids: "Babies & Kids",
  health_beauty: "Health & Beauty",
  agriculture_food: "Agriculture & Food",
  sports_outdoors: "Sports & Outdoors",
  education: "Books & Education",
  community: "Community & Events",
  jobs: "Jobs",
  services: "Services"
};

const SUBCATEGORY_LABELS = {
  houses: "Houses",
  apartments: "Apartments",
  villas: "Villas",
  land_plots: "Land & Plots",
  offices: "Offices",
  shops: "Shops",
  warehouses: "Warehouses",
  hotels: "Hotels",
  commercial_buildings: "Commercial Buildings",
  property_services: "Property Services",
  cars: "Cars",
  motorcycles: "Motorcycles",
  trucks: "Trucks",
  buses: "Buses",
  heavy_equipment: "Heavy Equipment",
  vehicle_parts: "Vehicle Parts",
  vehicle_accessories: "Vehicle Accessories",
  vehicle_services: "Vehicle Services",
  smartphones: "Smartphones",
  tablets: "Tablets",
  laptops: "Laptops",
  desktops: "Desktop Computers",
  tvs: "TVs",
  cameras: "Cameras",
  audio: "Audio Devices"
};

const ATTR_LABELS = {
  offer_type: "Listing Type",
  condition: "Condition",
  bedrooms: "Bedrooms",
  bathrooms: "Bathrooms",
  area_sqm: "Area (sqm)",
  brand: "Brand",
  model: "Model",
  year: "Year",
  transmission: "Transmission",
  fuel_type: "Fuel Type",
  mileage: "Mileage",
  storage: "Storage",
  ram: "RAM",
  screen_size: "Screen Size",
  size: "Size",
  color: "Color",
  gender: "Gender",
  material: "Material",
  job_type: "Job Type",
  salary: "Salary",
  experience: "Experience",
  quantity: "Quantity",
  unit: "Unit",
  service_type: "Service Type"
};

function escHtml(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJsonParse(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function sanitizeMediaId(id) {
  if (typeof id !== "string") return "";
  const trimmed = id.trim();
  if (!trimmed || trimmed.includes("..") || !/^[a-zA-Z0-9/_-]+$/.test(trimmed)) {
    return "";
  }
  return trimmed;
}

function encodePublicIdPath(id) {
  return String(id || "")
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

function formatAttrLabel(key) {
  if (ATTR_LABELS[key]) return ATTR_LABELS[key];
  return String(key || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatAttrValue(key, rawVal) {
  if (rawVal === undefined || rawVal === null || rawVal === "") return "";
  if (Array.isArray(rawVal)) {
    return rawVal.map((v) => String(v || "").trim()).filter(Boolean).join(", ");
  }
  const str = String(rawVal).trim();
  if (!str) return "";
  if (key === "area_sqm" && !/sqm|m²/i.test(str)) {
    return `${str} sqm`;
  }
  return str;
}

function truncateText(text, maxLen) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean || clean.length <= maxLen) return clean;
  return clean.slice(0, Math.max(0, maxLen - 1)).trimEnd() + "…";
}

function formatPrice(price) {
  const num = Number(price || 0);
  if (!Number.isFinite(num) || num < 0) return "0 Birr";
  return `${num.toLocaleString("en-US")} Birr`;
}

function buildLocation(row) {
  const parts = [];
  const seen = new Set();
  for (const part of [row.city, row.place, row.region]) {
    const clean = String(part || "").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      parts.push(clean);
    }
  }
  return parts.join(", ");
}

function getBotToken(env) {
  return String((env && (env.TELEGRAM_BOT_TOKEN || env.BOT_TOKEN)) || "").trim();
}

async function resolveBotUsername(env) {
  const fromEnv = String((env && (env.TELEGRAM_BOT_USERNAME || env.BOT_USERNAME)) || "")
    .trim()
    .replace(/^@/, "");
  if (/^[a-zA-Z0-9_]{3,64}$/.test(fromEnv)) {
    return fromEnv;
  }

  try {
    if (env && env.DB) {
      const cached = await env.DB.prepare("SELECT value FROM settings WHERE key = 'bot_username'").first();
      const cachedName = String(cached?.value || "").trim().replace(/^@/, "");
      if (/^[a-zA-Z0-9_]{3,64}$/.test(cachedName)) {
        return cachedName;
      }
    }
  } catch {}

  const token = getBotToken(env);
  if (!token) return "";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return "";
    const data = await res.json();
    const uname = String(data?.result?.username || "").trim().replace(/^@/, "");
    if (!/^[a-zA-Z0-9_]{3,64}$/.test(uname)) return "";
    if (env && env.DB) {
      const nowSec = Math.floor(Date.now() / 1000);
      await env.DB.prepare(
        `INSERT INTO settings (key, value, updated_by, updated_at)
         VALUES ('bot_username', ?, 'system', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
        .bind(uname, nowSec)
        .run()
        .catch(() => {});
    }
    return uname;
  } catch {
    return "";
  }
}

function buildAppDeepLink(origin, botUsername, itemId) {
  if (botUsername && itemId) {
    return `https://t.me/${encodeURIComponent(botUsername)}?startapp=listing_${encodeURIComponent(String(itemId))}`;
  }
  if (botUsername) {
    return `https://t.me/${encodeURIComponent(botUsername)}`;
  }
  if (itemId) {
    return `${origin}/?item=${encodeURIComponent(String(itemId))}`;
  }
  return `${origin}/`;
}

function htmlResponse(html, status = 200, cacheControl = "public, max-age=60, s-maxage=120", method = "GET") {
  return new Response(method === "HEAD" ? null : html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    }
  });
}

function renderUnavailablePage(origin, botUsername, status = 404, method = "GET") {
  const openUrl = buildAppDeepLink(origin, botUsername, null);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Listing Unavailable | MILKII APP</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f6f8f7;
      --surface: #ffffff;
      --text: #111b15;
      --muted: #5a6c61;
      --border: #dfe6e1;
      --primary: #1f7a4d;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f1612;
        --surface: #17211b;
        --text: #eef4f0;
        --muted: #9eb0a5;
        --border: #26352c;
        --primary: #2ca368;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .box {
      width: 100%;
      max-width: 440px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 28px 22px;
      text-align: center;
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.08);
    }
    .brand {
      display: inline-block;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--primary);
      margin-bottom: 12px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 20px;
      font-weight: 800;
    }
    p {
      margin: 0 0 20px;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.5;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 46px;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--primary);
      color: #ffffff;
      font-size: 15px;
      font-weight: 700;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <main class="box">
    <div class="brand">MILKII APP</div>
    <h1>Listing Not Available</h1>
    <p>This marketplace listing has been sold, removed, or is no longer published.</p>
    <a class="btn" href="${escHtml(openUrl)}">Browse MILKII APP</a>
  </main>
</body>
</html>`;
  return htmlResponse(html, status, "no-store", method);
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const method = request.method.toUpperCase();

  if (method !== "GET" && method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const reqUrl = new URL(request.url);
  if (reqUrl.hostname !== "localhost" && reqUrl.hostname !== "127.0.0.1" && reqUrl.protocol === "http:") {
    reqUrl.protocol = "https:";
  }
  const origin = reqUrl.origin;

  const rawId = String(params?.id || "").trim();
  const botUsernamePromise = resolveBotUsername(env);

  if (!/^\d{1,12}$/.test(rawId)) {
    const botUsername = await botUsernamePromise;
    return renderUnavailablePage(origin, botUsername, 404, method);
  }
  const itemId = Number(rawId);
  if (!Number.isSafeInteger(itemId) || itemId <= 0) {
    const botUsername = await botUsernamePromise;
    return renderUnavailablePage(origin, botUsername, 404, method);
  }

  if (!env || !env.DB || typeof env.DB.prepare !== "function") {
    const botUsername = await botUsernamePromise;
    return renderUnavailablePage(origin, botUsername, 503, method);
  }

  let row = null;
  try {
    row = await env.DB.prepare(
      `SELECT i.id, i.cat, i.subcat, i.title, i.price, i.negotiable,
              i.region, i.city, i.place, i.descr, i.attrs, i.media,
              i.featured, i.status, i.created_at, i.approved_at,
              CASE WHEN b.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_banned,
              COALESCE(u.security_status, 'normal') AS security_status
       FROM items i
       LEFT JOIN users u ON u.user_id = i.owner_id
       LEFT JOIN banned b ON b.user_id = i.owner_id
       WHERE i.id = ?
       LIMIT 1`
    )
      .bind(itemId)
      .first();
  } catch {
    const botUsername = await botUsernamePromise;
    return renderUnavailablePage(origin, botUsername, 503, method);
  }

  const botUsername = await botUsernamePromise;

  if (
    !row ||
    row.status !== "approved" ||
    Number(row.is_banned) === 1 ||
    row.security_status === "blocked"
  ) {
    return renderUnavailablePage(origin, botUsername, 404, method);
  }

  const title = String(row.title || "Marketplace Listing").trim();
  const priceText = formatPrice(row.price);
  const fullPriceText = row.negotiable ? `${priceText} (Negotiable)` : priceText;
  const locationText = buildLocation(row);
  const catLabel = CATEGORY_LABELS[row.cat] || String(row.cat || "Marketplace");
  const subcatLabel = row.subcat
    ? SUBCATEGORY_LABELS[row.subcat] || formatAttrLabel(row.subcat)
    : "";

  const attrs = safeJsonParse(row.attrs, {});
  const specPairs = [];
  if (subcatLabel) {
    specPairs.push({ label: "Category", value: `${catLabel} › ${subcatLabel}` });
  } else if (catLabel) {
    specPairs.push({ label: "Category", value: catLabel });
  }
  for (const [key, rawVal] of Object.entries(attrs)) {
    const formatted = formatAttrValue(key, rawVal);
    if (!formatted) continue;
    specPairs.push({
      label: formatAttrLabel(key),
      value: formatted
    });
    if (specPairs.length >= 8) break;
  }

  const media = safeJsonParse(row.media, []);
  const cloudName = String((env && env.CLOUDINARY_CLOUD_NAME) || "").trim();
  let ogImageUrl = "";
  let displayImageUrl = "";

  if (cloudName && Array.isArray(media)) {
    const firstImg = media.find((m) => m && m.type === "image" && sanitizeMediaId(m.id));
    if (firstImg) {
      const cleanId = encodePublicIdPath(sanitizeMediaId(firstImg.id));
      ogImageUrl = `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/c_fill,w_1200,h_630,q_auto,f_jpg/${cleanId}`;
      displayImageUrl = `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/w_1000,q_auto,f_auto/${cleanId}`;
    } else {
      const firstVid = media.find((m) => m && m.type === "video" && sanitizeMediaId(m.id));
      if (firstVid) {
        const cleanId = encodePublicIdPath(sanitizeMediaId(firstVid.id));
        ogImageUrl = `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/video/upload/so_0,w_1200,h_630,c_fill/${cleanId}.jpg`;
        displayImageUrl = ogImageUrl;
      }
    }
  }

  const rawDesc = String(row.descr || "").trim();
  const specSummary = specPairs
    .slice(1, 4)
    .map((s) => `${s.label}: ${s.value}`)
    .join(" · ");

  const ogParts = [`Price: ${fullPriceText}`];
  if (locationText) ogParts.push(`Location: ${locationText}`);
  if (specSummary) ogParts.push(specSummary);
  if (rawDesc) ogParts.push(truncateText(rawDesc, 140));
  ogParts.push("MILKII APP");

  const ogTitle = `${title} — ${priceText} | MILKII APP`;
  const ogDescription = truncateText(ogParts.join(" · "), 260);
  const canonicalUrl = `${origin}/listing/${itemId}`;
  const telegramDeepLink = buildAppDeepLink(origin, botUsername, itemId);

  const specRowsHtml = specPairs
    .map(
      (s) =>
        `<tr><th>${escHtml(s.label)}</th><td>${escHtml(s.value)}</td></tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${escHtml(ogTitle)}</title>
  <meta name="description" content="${escHtml(ogDescription)}" />
  <link rel="canonical" href="${escHtml(canonicalUrl)}" />
  <meta property="og:site_name" content="MILKII APP" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escHtml(ogTitle)}" />
  <meta property="og:description" content="${escHtml(ogDescription)}" />
  ${
    ogImageUrl
      ? `<meta property="og:image" content="${escHtml(ogImageUrl)}" />
  <meta property="og:image:secure_url" content="${escHtml(ogImageUrl)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escHtml(title)}" />`
      : ""
  }
  <meta name="twitter:card" content="${ogImageUrl ? "summary_large_image" : "summary"}" />
  <meta name="twitter:title" content="${escHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escHtml(ogDescription)}" />
  ${ogImageUrl ? `<meta name="twitter:image" content="${escHtml(ogImageUrl)}" />` : ""}
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f6f8f7;
      --surface: #ffffff;
      --surface-2: #edf2ee;
      --text: #111b15;
      --muted: #5a6c61;
      --border: #dfe6e1;
      --primary: #1f7a4d;
      --primary-soft: #e3f4eb;
      --yellow: #f4c430;
      --yellow-text: #1d1600;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f1612;
        --surface: #17211b;
        --surface-2: #212e26;
        --text: #eef4f0;
        --muted: #9eb0a5;
        --border: #26352c;
        --primary: #2ca368;
        --primary-soft: #1a3727;
        --yellow: #eab308;
        --yellow-text: #141000;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.45;
      padding: 16px 14px 36px;
    }
    .wrap {
      max-width: 560px;
      margin: 0 auto;
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 800;
      font-size: 16px;
      color: var(--primary);
      text-decoration: none;
    }
    .cat-pill {
      font-size: 12px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      overflow: hidden;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.07);
    }
    .hero-media {
      position: relative;
      width: 100%;
      background: #101813;
      max-height: 360px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .hero-media img {
      width: 100%;
      max-height: 360px;
      object-fit: cover;
      display: block;
    }
    .hero-empty {
      width: 100%;
      padding: 46px 20px;
      text-align: center;
      background: linear-gradient(135deg, var(--primary-soft), var(--surface-2));
      color: var(--primary);
      font-weight: 800;
      font-size: 16px;
    }
    .badge-featured {
      position: absolute;
      top: 12px;
      left: 12px;
      background: var(--yellow);
      color: var(--yellow-text);
      font-size: 12px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 999px;
    }
    .body {
      padding: 16px;
    }
    .price-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }
    .price-tag {
      background: var(--yellow);
      color: var(--yellow-text);
      font-weight: 800;
      font-size: 18px;
      padding: 4px 10px;
      border-radius: 8px;
    }
    .neg-pill {
      background: var(--primary-soft);
      color: var(--primary);
      font-size: 12px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 800;
      line-height: 1.3;
    }
    .location {
      color: var(--muted);
      font-size: 14px;
      margin-bottom: 14px;
    }
    .desc {
      background: var(--surface-2);
      border-radius: 12px;
      padding: 12px;
      font-size: 14px;
      white-space: pre-wrap;
      margin-bottom: 14px;
      word-break: break-word;
    }
    .specs {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
      font-size: 14px;
    }
    .specs th,
    .specs td {
      text-align: left;
      padding: 8px 6px;
      border-bottom: 1px solid var(--border);
    }
    .specs th {
      color: var(--muted);
      font-weight: 600;
      width: 42%;
    }
    .cta-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 48px;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--primary);
      color: #ffffff;
      font-size: 15px;
      font-weight: 800;
      text-decoration: none;
      margin-bottom: 10px;
    }
    .sub-note {
      text-align: center;
      font-size: 12px;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <a class="brand" href="${escHtml(telegramDeepLink)}">🛍️ MILKII APP</a>
      <span class="cat-pill">${escHtml(catLabel)}</span>
    </header>

    <article class="card">
      <div class="hero-media">
        ${
          displayImageUrl
            ? `<img src="${escHtml(displayImageUrl)}" alt="${escHtml(title)}" />`
            : `<div class="hero-empty">MILKII APP · ${escHtml(catLabel)}</div>`
        }
        ${row.featured ? `<span class="badge-featured">★ Featured</span>` : ""}
      </div>
      <div class="body">
        <div class="price-row">
          <span class="price-tag">${escHtml(priceText)}</span>
          ${row.negotiable ? `<span class="neg-pill">Negotiable</span>` : ""}
        </div>
        <h1>${escHtml(title)}</h1>
        ${locationText ? `<div class="location">📍 ${escHtml(locationText)}</div>` : ""}
        ${rawDesc ? `<div class="desc">${escHtml(truncateText(rawDesc, 500))}</div>` : ""}
        ${specRowsHtml ? `<table class="specs">${specRowsHtml}</table>` : ""}
        <a class="cta-btn" href="${escHtml(telegramDeepLink)}">Open in MILKII APP</a>
        <div class="sub-note">Ethiopia Marketplace · Verified via Telegram Mini App</div>
      </div>
    </article>
  </div>
  <script>
    (function () {
      try {
        var tg = window.Telegram && window.Telegram.WebApp;
        if (tg && tg.initData) {
          window.location.replace("/?item=" + ${Number(itemId)});
        }
      } catch (e) {}
    })();
  </script>
</body>
</html>`;

  return htmlResponse(html, 200, "public, max-age=60, s-maxage=120", method);
}
