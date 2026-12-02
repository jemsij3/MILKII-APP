const fs = require("fs");

let apiCode = fs.readFileSync("functions/api/[[route]].js", "utf8");

// 1. Update serializeBuyerRequest signature and slots_left
apiCode = apiCode.replace(
  "function serializeBuyerRequest(row) {",
  "function serializeBuyerRequest(row, maxOffers = 5) {"
);
apiCode = apiCode.replace(
  "slots_left: Math.max(0, 5 - offersCount),",
  "slots_left: Math.max(0, maxOffers - offersCount),"
);

// 2. Update GET /api/buyer-requests to fetch settings and pass maxOffers
apiCode = apiCode.replace(
  `const requests = (results || []).map((row) => {\n         const s = serializeBuyerRequest(row);`,
  `const settings = await getSettings(env.DB);\n       const maxOffers = Number(settings?.plans?.max_offers ?? 5);\n       const requests = (results || []).map((row) => {\n         const s = serializeBuyerRequest(row, maxOffers);`
);

// 3. Update GET /api/buyer-requests/mine
apiCode = apiCode.replace(
  `const requests = (reqRes.results || []).map((row) => {\n         const base = serializeBuyerRequest(row);`,
  `const maxOffers = Number(settings?.plans?.max_offers ?? 5);\n       const requests = (reqRes.results || []).map((row) => {\n         const base = serializeBuyerRequest(row, maxOffers);`
);

// 4. Update GET /api/admin/buyer-requests
apiCode = apiCode.replace(
  `return json({ requests: (results || []).map(serializeBuyerRequest) });`,
  `const settings = await getSettings(env.DB);\n       const maxOffers = Number(settings?.plans?.max_offers ?? 5);\n       return json({ requests: (results || []).map((row) => serializeBuyerRequest(row, maxOffers)) });`
);

// 5. Update POST /api/buyer-requests/:id/offers check and sql
apiCode = apiCode.replace(
  `if (Number(reqRow.offers_count || 0) >= 5) {\n         return err("All 5 offer slots for this Buyer Request are already filled.", 400);\n       }`,
  `const maxOffers = Number(settings.plans?.max_offers ?? 5);\n       if (Number(reqRow.offers_count || 0) >= maxOffers) {\n         return err("All " + maxOffers + " offer slots for this Buyer Request are already filled.", 400);\n       }`
);

apiCode = apiCode.replace(
  `WHERE id = ? AND status = 'approved' AND COALESCE(offers_count, 0) < 5`,
  `WHERE id = ? AND status = 'approved' AND COALESCE(offers_count, 0) < ?`
);

apiCode = apiCode.replace(
  `.bind(reqId).run();`,
  `.bind(reqId, maxOffers).run();`
);

apiCode = apiCode.replace(
  `if (Number(reqRow.offers_count || 0) >= 5) {\n           return err("All 5 offer slots for this Buyer Request are already filled.", 400);\n         }`,
  `if (Number(reqRow.offers_count || 0) >= maxOffers) {\n           return err("All " + maxOffers + " offer slots for this Buyer Request are already filled.", 400);\n         }`
);

// 6. Update admin approve offer check and sql
apiCode = apiCode.replace(
  `if (o.req_status !== 'approved' || Number(o.req_offers_count || 0) >= 5) {\n            return err("Cannot approve: This Buyer Request is already closed or has reached 5 offers.", 409);\n          }`,
  `const settings = await getSettings(env.DB);\n          const maxOffers = Number(settings.plans?.max_offers ?? 5);\n          if (o.req_status !== 'approved' || Number(o.req_offers_count || 0) >= maxOffers) {\n            return err("Cannot approve: This Buyer Request is already closed or has reached " + maxOffers + " offers.", 409);\n          }`
);

apiCode = apiCode.replace(
  `"UPDATE buyer_requests SET offers_count = COALESCE(offers_count, 0) + 1 WHERE id = ? AND status = 'approved' AND COALESCE(offers_count, 0) < 5"`,
  `"UPDATE buyer_requests SET offers_count = COALESCE(offers_count, 0) + 1 WHERE id = ? AND status = 'approved' AND COALESCE(offers_count, 0) < ?"`
);

apiCode = apiCode.replace(
  `.bind(reqId)`,
  `.bind(reqId, maxOffers)`
);

fs.writeFileSync("functions/api/[[route]].js", apiCode, "utf8");
console.log("Backend updated successfully.");

// --- Frontend Updates ---
let html = fs.readFileSync("public/index.html", "utf8");

html = html.replace(/offersCountBadge:\s*"\{count\}\/5 Offers"/g, 'offersCountBadge: "{count}/{max} Offers"');
html = html.replace(/receivedOffersHeading:\s*"💬 Received Offers \(\{count\}\/5\)"/g, 'receivedOffersHeading: "💬 Received Offers ({count}/{max})"');

html = html.replace(/offersCountBadge:\s*"Dhiyeessii \{count\}\/5"/g, 'offersCountBadge: "Dhiyeessii {count}/{max}"');
html = html.replace(/receivedOffersHeading:\s*"💬 Dhiyeessiiwwan Dhufan \(\{count\}\/5\)"/g, 'receivedOffersHeading: "💬 Dhiyeessiiwwan Dhufan ({count}/{max})"');

html = html.replace(/offersCountBadge:\s*"\{count\}\/5 ቅናሾች"/g, 'offersCountBadge: "{count}/{max} ቅናሾች"');
html = html.replace(/receivedOffersHeading:\s*"💬 የመጡ ዋጋዎች \(\{count\}\/5\)"/g, 'receivedOffersHeading: "💬 የመጡ ዋጋዎች ({count}/{max})"');

html = html.replace(
  `t("offersCountBadge", { count: offersCount })`,
  `t("offersCountBadge", { count: offersCount, max: Number(state.config?.plans?.max_offers ?? 5) })`
);
html = html.replace(
  `t("offersCountBadge", { count: Number(req.offers_count || 0) })`,
  `t("offersCountBadge", { count: Number(req.offers_count || 0), max: Number(state.config?.plans?.max_offers ?? 5) })`
);
html = html.replace(
  `t("receivedOffersHeading", { count: offers.length })`,
  `t("receivedOffersHeading", { count: offers.length, max: Number(state.config?.plans?.max_offers ?? 5) })`
);

const oldAdminOffers = `function renderAdminRequestOffersSection() {
         const list = Array.isArray(state.adminRequestOffers) ? state.adminRequestOffers : [];
         return \`
           <div class="admin-tabs">`;

const newAdminOffers = `function renderAdminRequestOffersSection() {
         const list = Array.isArray(state.adminRequestOffers) ? state.adminRequestOffers : [];
         const maxOffers = Number(state.config?.plans?.max_offers ?? state.adminMaxOffers ?? 5);
         return \`
           <div class="row-card" style="margin-bottom:12px;background:rgba(15,26,20,0.6);border:1px solid rgba(16,185,129,0.2);display:flex;align-items:center;justify-content:space-between;padding:12px 16px;">
             <div>
               <div style="font-weight:700;font-size:14px;color:var(--text-main);">Maximum Allowed Offers per Buyer Request</div>
               <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Controls how many seller offers each approved Buyer Request can receive.</div>
             </div>
             <div style="display:flex;align-items:center;gap:8px;">
               <button type="button" class="btn btn-sm" id="decMaxOffersBtn" style="width:32px;height:32px;padding:0;font-weight:800;">-</button>
               <span id="maxOffersDisplay" style="font-size:16px;font-weight:800;min-width:32px;text-align:center;color:var(--accent-primary);">\${maxOffers}</span>
               <button type="button" class="btn btn-sm" id="incMaxOffersBtn" style="width:32px;height:32px;padding:0;font-weight:800;">+</button>
               <button type="button" class="btn btn-sm btn-primary" id="saveMaxOffersBtn" style="margin-left:8px;">Save</button>
             </div>
           </div>
           <div class="admin-tabs">`;

if (html.includes(oldAdminOffers)) {
  html = html.replace(oldAdminOffers, newAdminOffers);
  console.log("Admin offers section layout injected.");
} else {
  console.log("Warning: oldAdminOffers not found exactly.");
}

const eventBindingTarget = `if (state.adminTab === "request_offers") loadAdminRequestOffers();`;
const eventBindingAddition = `
         const decMaxOffersBtn = document.getElementById("decMaxOffersBtn");
         const incMaxOffersBtn = document.getElementById("incMaxOffersBtn");
         const saveMaxOffersBtn = document.getElementById("saveMaxOffersBtn");
         if (decMaxOffersBtn) {
           decMaxOffersBtn.addEventListener("click", () => {
             let cur = Number(state.adminMaxOffers ?? state.config?.plans?.max_offers ?? 5);
             if (cur > 1) {
               state.adminMaxOffers = cur - 1;
               renderApp();
             }
           });
         }
         if (incMaxOffersBtn) {
           incMaxOffersBtn.addEventListener("click", () => {
             let cur = Number(state.adminMaxOffers ?? state.config?.plans?.max_offers ?? 5);
             if (cur < 50) {
               state.adminMaxOffers = cur + 1;
               renderApp();
             }
           });
         }
         if (saveMaxOffersBtn) {
           saveMaxOffersBtn.addEventListener("click", async () => {
             const cur = Number(state.adminMaxOffers ?? state.config?.plans?.max_offers ?? 5);
             try {
               const currentPlans = state.config?.plans || {};
               await api("/api/admin/settings", {
                 method: "PUT",
                 body: JSON.stringify({
                   section: "plans",
                   data: { ...currentPlans, max_offers: cur }
                 })
               });
               state.config = await api("/api/config");
               showToast("Max offers limit saved successfully.");
               renderApp();
             } catch (e) {
               showToast(e.message || "Failed to save max offers limit.");
             }
           });
         }
         if (state.adminTab === "request_offers") loadAdminRequestOffers();`;

if (html.includes(eventBindingTarget)) {
  html = html.replace(eventBindingTarget, eventBindingAddition);
  console.log("Admin event bindings injected.");
} else {
  console.log("Warning: eventBindingTarget not found.");
}

fs.writeFileSync("public/index.html", html, "utf8");
console.log("public/index.html updated successfully.");
