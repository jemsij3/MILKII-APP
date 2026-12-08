const EMPTY_STATE_CTA = "can't find it? post a free buyer request";

let phoneColumnsEnsured = false;
let resellerColumnsEnsured = false;

const RESELLER_ITEM_COLUMNS = [
  { name: "allow_resell", def: "allow_resell INTEGER DEFAULT 0" },
  { name: "wholesale_price", def: "wholesale_price REAL DEFAULT NULL" },
  { name: "parent_product_id", def: "parent_product_id TEXT DEFAULT NULL" },
  { name: "supplier_user_id", def: "supplier_user_id TEXT DEFAULT NULL" },
  { name: "supplier_username", def: "supplier_username TEXT DEFAULT NULL" }
];

async function ensureResellerSchema(db) {
  if (resellerColumnsEnsured) return true;
  if (!db || typeof db.prepare !== "function") return false;
  try {
    const info = await db.prepare("PRAGMA table_info(items)").all();
    const cols = Array.isArray(info?.results) ? info.results : [];
    if (cols.length === 0) return false;

    const existing = new Set(cols.map((col) => String(col.name || "").toLowerCase()));
    for (const col of RESELLER_ITEM_COLUMNS) {
      if (!existing.has(col.name.toLowerCase())) {
        try {
          await db.prepare(`ALTER TABLE items ADD COLUMN ${col.def}`).run();
        } catch (error) {
          const message = String(error?.message || error).toLowerCase();
          if (!message.includes("duplicate column")) {
            return false;
          }
        }
      }
    }
    try {
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_items_parent_product ON items(parent_product_id)").run();
    } catch {}
    resellerColumnsEnsured = true;
    return true;
  } catch {
    return false;
  }
}

function removeBuyerRequestEmptyState(html) {
  const cleanupScript = `<script>
    (() => {
      const target = ${JSON.stringify(EMPTY_STATE_CTA)};
      const removePrompt = (root = document) => {
        const candidates = root.querySelectorAll ? root.querySelectorAll("button, a, [role=button]") : [];
        for (const element of candidates) {
          const text = (element.innerText || element.textContent || "").replace(/\\s+/g, " ").trim().toLowerCase();
          if (text.includes(target)) element.remove();
        }
      };
      const start = () => {
        removePrompt();
        const rootTarget = document.body || document.documentElement;
        if (rootTarget && typeof MutationObserver === "function") {
          new MutationObserver((records) => {
            for (const record of records) {
              for (const node of record.addedNodes) {
                if (node.nodeType === Node.ELEMENT_NODE) removePrompt(node);
              }
            }
          }).observe(rootTarget, { childList: true, subtree: true });
        }
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
      else start();
    })();
  </script>`;

  return html.replace(/<\/body\s*>/i, () => `${cleanupScript}</body>`);
}

export async function onRequest(context) {
  const { request, env } = context;
  const pathname = new URL(request.url).pathname;

  // D1 schema revisions can be marked current on older deployments even when
  // newer columns are absent. Repair those databases before API handlers
  // issue any item or buyer-request queries. On a fresh database the handler's
  // regular schema initialization creates the tables and performs the migration.
  if (pathname.startsWith("/api/") && env?.DB && typeof env.DB.prepare === "function") {
    if (!phoneColumnsEnsured) {
      let missingTable = false;
      for (const sql of [
        "ALTER TABLE items ADD COLUMN phone TEXT DEFAULT '';",
        "ALTER TABLE buyer_requests ADD COLUMN phone TEXT DEFAULT '';"
      ]) {
        try {
          await env.DB.prepare(sql).run();
        } catch (error) {
          const message = String(error?.message || error).toLowerCase();
          if (message.includes("no such table")) {
            missingTable = true;
          } else if (!message.includes("duplicate column name")) {
            throw error;
          }
        }
      }
      if (!missingTable) {
        phoneColumnsEnsured = true;
      }
    }
    if (!resellerColumnsEnsured) {
      await ensureResellerSchema(env.DB);
    }
  }

  const response = await context.next();
  if (pathname !== "/" || !response.headers.get("content-type")?.includes("text/html")) {
    return response;
  }

  const html = await response.text();
  const updatedHtml = removeBuyerRequestEmptyState(html);
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(updatedHtml, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
