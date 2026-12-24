"use strict";
/* =====================================================================
   لوحة المتابعة + الإنتاج (أوامر، مراحل التنفيذ، أمر جديد، الاحتياج، التشغيلات)
   ===================================================================== */
const STAGES = () => [
  ["draft", L("مسودة", "Draft"), "📝"], ["approved", L("معتمد", "Approved"), "✅"], ["issued", L("تم صرف الخامات", "Materials issued"), "📤"],
  ["running", L("قيد التشغيل", "In production"), "⚙️"], ["done", L("تم الإنتاج", "Produced"), "📦"], ["posted", L("مرحل للمتكامل", "Posted to ERP"), "🗂️"]
];
const stageName = s => s === "cancelled" ? L("ملغي", "Cancelled") : ((STAGES().find(x => x[0] === s) || [])[1] || s);
const stageIdx = s => STAGES().findIndex(x => x[0] === s);
const stageTag = s => `<span class="tag st-${s}">${esc(stageName(s))}</span>`;
function stageBar(o) {
  if (o.status === "cancelled") return `<div class="sum bad">⛔ ${L("أمر ملغي", "Cancelled")} ${o.cancel_reason ? "— " + esc(o.cancel_reason) : ""}</div>`;
  const i = stageIdx(o.status);
  return `<div class="stages">${STAGES().map((s, k) => `<div class="stg ${k < i || (k === i && k === 5) ? "done" : k === i ? "cur" : ""}"><span class="dot">${k < i || (k === i && k === 5) ? "✓" : k + 1}</span>${esc(s[1])}</div>`).join("")}</div>${apprBar(o)}`;
}
// شريط مراحل الاعتماد: من اعتمد، وأين الأمر الآن
function apprBar(o) {
  const steps = apprSteps(), got = o.appr || [];
  if (!steps.length && !got.length) return "";
  const list = steps.length ? steps : got.map(g => ({ id: g.step, name: g.name, name_en: g.name_en }));
  const curI = o.status === "draft" ? got.length : -1;
  return `<div class="appr">${o.returned ? `<div class="as cur" style="border-color:var(--coral)">↩️ ${L("مُرجع للتعديل", "Returned")}: ${esc(o.returned.reason || "")} <small>${esc(o.returned.by || "")}</small></div>` : ""}${list.map((st, k) => {
    const g = got[k], ok = !!g || (o.status !== "draft" && o.status !== "cancelled" && !steps.length);
    const who = g ? `${esc(g.by)} • ${dt(g.at)}` : (st.users || []).map(userName).map(esc).join("، ") || L("أي معتمد", "any approver");
    return `<div class="as ${g ? "ok" : k === curI && !o.returned ? "cur" : ""}">${g ? "✅" : k === curI ? "⏳" : "○"} ${esc(stepName(st))} <small>${who}</small>${g && sigOf(g.email) ? `<img src="${sigOf(g.email)}" style="height:22px;vertical-align:middle;margin-inline-start:6px">` : ""}</div>`;
  }).join("")}</div>`;
}
const orderStageCell = o => `${stageTag(o.status)}${o.status === "draft" ? `<span class="where">${esc(whereNow(o))}</span>` : ""}`;

/* ============================ لوحة المتابعة ============================ */
VIEW_FN["home"] = (m) => {
  const P = Store.list("products"), F = Store.list("formulas"), O = Store.list("orders"), M = Store.list("materials");
  const ms = monthStart();
  const monthDone = O.filter(o => ["done", "posted"].includes(o.status) && (o.done_date || o.date) >= ms);
  const prodKg = monthDone.reduce((a, o) => a + num(o.produced ?? o.qty), 0);
  const issuedKg = Store.list("moves").filter(x => x.kind === "prod_issue" && x.date >= ms && (matOf(x.item) || {}).unit !== "PCS").reduce((a, x) => a - x.qty, 0);
  const open = O.filter(o => !["posted", "cancelled", "done"].includes(o.status));
  const pend = Store.list("requests").filter(r => r.status === "pending").length;
  const bal = balances(S().store_raw);
  const low = M.filter(x => num(x.min_qty) > 0 && (bal.get(x.code)?.bal || 0) < num(x.min_qty));
  const fgLow = typeof reorderRows === "function" ? reorderRows("fg").filter(r => ["out", "low"].includes(r.st)) : [];
  const openPR = Store.list("purchase").filter(p => ["sent", "approved", "ordered"].includes(p.status)).length;
  const cnt = g => P.filter(p => p.grp === g).length;
  const revOpen = Store.list("reviews").filter(r => !r.done).length;
  const myW = myPendingOrders(), myR = myReturnedOrders();
  const waitCard = (myW.length || myR.length) ? `<div class="card mywait"><h2>🔔 ${L("بانتظار إجراء منك", "Waiting for your action")} <span class="tag gold">${myW.length + myR.length}</span></h2>
    ${myW.map(o => { const a = apprState(o); return `<div class="it">⏳ <a href="#" data-o="${esc(o.id)}"><code>${esc(o.no)}</code></a> <b dir="ltr">${esc(prodName(o.product))}</b> • ${fmt(o.qty)} ${L("كجم", "kg")} • <span class="tag gold">${esc(a.step ? stepName(a.step) : L("اعتماد", "Approval"))}</span> <small class="note">${L("أنشأه", "by")} ${esc(o.created_by_name || "")} • ${dt(o.created_at)}</small><span class="sp"></span><button class="btn sm green" data-ap="${esc(o.id)}">✅ ${L("اعتماد", "Approve")}</button><button class="btn sm ghost" data-o="${esc(o.id)}">${L("فتح", "Open")}</button></div>`; }).join("")}
    ${myR.map(o => `<div class="it">↩️ <a href="#" data-o="${esc(o.id)}"><code>${esc(o.no)}</code></a> <b dir="ltr">${esc(prodName(o.product))}</b> • ${L("أُرجع للتعديل", "Returned for edit")}: ${esc(o.returned.reason || "")} <small class="note">${esc(o.returned.by || "")}</small><span class="sp"></span><button class="btn sm ghost" data-o="${esc(o.id)}">${L("فتح", "Open")}</button></div>`).join("")}
  </div>` : "";
  m.innerHTML = `${waitCard}
  <div class="kpis">
    <div class="kpi main" data-go="fg/catalog"><div class="l">${L("المنتجات", "Products")}</div><div class="v">${P.length}</div><div class="s">${L("فورمات", "Formulas")}: ${F.length}</div></div>
    <div class="kpi k1" data-go="fg/catalog"><div class="l">Granular</div><div class="v">${cnt("Granular")}</div><div class="s">${L("محبب", "Granular")}</div></div>
    <div class="kpi k2" data-go="fg/catalog"><div class="l">Liquid</div><div class="v">${cnt("Liquid")}</div><div class="s">${L("سائل", "Liquid")}</div></div>
    <div class="kpi k5" data-go="fg/catalog"><div class="l">Soluble</div><div class="v">${cnt("Soluble")}</div><div class="s">${L("ذائب", "Soluble")}</div></div>
    <div class="kpi leafy" data-go="prod/orders"><div class="l">${L("أوامر جارية", "Open orders")}</div><div class="v">${open.length}</div><div class="s">${L("لم تنتهِ بعد", "not finished")}</div></div>
    <div class="kpi k4" data-go="archive"><div class="l">${L("إنتاج هذا الشهر (كجم)", "Produced this month (kg)")}</div><div class="v">${fmt(prodKg)}</div><div class="s">${monthDone.length} ${L("أمر", "orders")}</div></div>
    <div class="kpi k3" data-go="raw/stock"><div class="l">${L("خامات منصرفة هذا الشهر (كجم)", "Issued this month (kg)")}</div><div class="v">${fmt(issuedKg)}</div><div class="s">${L("مخزن", "Store")} ${esc(S().store_raw)}</div></div>
    <div class="kpi k6" data-go="admin/approvals"><div class="l">${L("طلبات اعتماد", "Approvals")}</div><div class="v">${pend}</div><div class="s">${L("بانتظار المدير", "awaiting admin")}</div></div>
  </div>
  ${can("o.new") ? `<div class="row mt"><button class="btn green" onclick="go('prod','new')">➕ ${L("أمر إنتاج جديد", "New production order")}</button><button class="btn ghost" onclick="go('prod','orders')">📋 ${L("مراحل التنفيذ", "Execution stages")}</button>${can("m.edit") ? `<button class="btn ghost" onclick="editProduct()">🌱 ${L("إضافة منتج وفورمة", "Add product & formula")}</button>` : ""}<button class="btn ghost" onclick="go('reports')">📊 ${L("التقارير", "Reports")}</button>${isAdmin() || can("s.move") ? `<button class="btn ghost" onclick="importErpBalances()">🔄 ${L("تحديث الأرصدة", "Update balances")}</button>` : ""}</div>` : ""}
  <div class="grid">
    <div class="card"><h2>📈 ${L("الإنتاج آخر 30 يوم (كجم) حسب المجموعة", "Production last 30 days (kg) by group")}</h2><div class="chart"><canvas id="chProd"></canvas></div></div>
    <div class="card"><h2>🧭 ${L("الأوامر حسب المرحلة", "Orders by stage")}</h2><div class="chart"><canvas id="chStage"></canvas></div></div>
  </div>
  <div class="grid">
    <div class="card"><h2>🏭 ${L("آخر أوامر الإنتاج", "Latest orders")} <button class="btn sm ghost" onclick="go('prod','orders')">${L("الكل", "All")}</button></h2><div id="hOrders"></div></div>
    <div class="card"><h2>⚠️ ${L("تنبيهات", "Alerts")}</h2><div id="hAlerts"></div></div>
  </div>`;
  $$("[data-go]", m).forEach(k => k.onclick = () => { const [v, s] = k.dataset.go.split("/"); go(v, s); });
  const last = O.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 8);
  mountTable($("hOrders"), [{ k: "no", t: L("رقم الأمر", "No"), f: r => `<code>${esc(r.no)}</code>` }, { k: "date", t: L("التاريخ", "Date") }, { k: "product", t: L("المنتج", "Product"), f: r => esc(prodName(r.product)) }, { k: "qty", t: L("الكمية", "Qty"), n: 1, d: 0 }, { k: "status", t: L("المرحلة", "Stage"), f: r => orderStageCell(r) }], last, { click: r => showOrder(r.id), short: 1, empty: L("لا توجد أوامر بعد — ابدأ بأمر إنتاج جديد", "No orders yet") });
  const al = [];
  low.forEach(x => al.push(`<div class="sum warn">📉 ${L("رصيد منخفض", "Low stock")}: <code>${esc(x.code)}</code> ${esc(x.name)} — ${fmt(bal.get(x.code)?.bal || 0)} / ${fmt(x.min_qty)}</div>`));
  open.filter(o => o.status === "draft").slice(0, 6).forEach(o => al.push(`<div class="sum">📝 <a href="#" data-o="${esc(o.id)}">${esc(o.no)}</a> • ${esc(prodName(o.product))} — ${esc(whereNow(o))}</div>`));
  if (low.length > 3) { al.splice(0, low.length, `<div class="sum warn">📉 ${low.length} ${L("خامة / مادة تعبئة تحت الحد الأدنى", "raw items below minimum")} <a href="#raw/reorder">${L("عرض وإنشاء طلب شراء", "View & request")}</a></div>`); }
  if (fgLow.length) al.push(`<div class="sum warn">📦 ${fgLow.length} ${L("منتج تام تحت الحد الأدنى", "finished goods below minimum")} <a href="#fg/reorder">${L("عرض", "View")}</a></div>`);
  if (openPR) al.push(`<div class="sum">🛒 ${openPR} ${L("طلب شراء مفتوح", "open purchase requests")} <a href="#raw/purchase">${L("متابعة", "Follow up")}</a></div>`);
  if (pend) al.push(`<div class="sum">📨 ${pend} ${L("طلب تعديل بانتظار الاعتماد", "change requests pending")}</div>`);
  if (revOpen) al.push(`<div class="sum warn">🔎 ${revOpen} ${L("ملاحظة في مراجعة البيانات تحتاج تأكيد (مثل كود الداب 121DAPJ / 111DAPJ)", "data-review notes need confirmation")} <a href="#codes/review">${L("فتح", "Open")}</a></div>`);
  $("hAlerts").innerHTML = al.join("") || `<div class="sum ok">✓ ${L("لا توجد تنبيهات", "No alerts")}</div>`;
  $$("[data-o]", m).forEach(a => a.onclick = e => { e.preventDefault(); showOrder(a.dataset.o); });
  $$("[data-ap]", m).forEach(b => b.onclick = async () => { const o = Store.get("orders", b.dataset.ap); if (o) await approveOrder(o); });
  // الرسوم
  if (window.Chart) {
    const days = [...Array(30)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 29 + i); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`; });
    const col = { Granular: "#c39257", Liquid: "#3a8fd6", Soluble: "#3aa56b" };
    const ds = GROUPS.map(g => ({ label: g, backgroundColor: col[g], borderRadius: 5, data: days.map(d => O.filter(o => ["done", "posted"].includes(o.status) && (o.done_date || o.date) === d && (Store.get("products", o.product) || {}).grp === g).reduce((a, o) => a + num(o.produced ?? o.qty), 0)) }));
    new Chart($("chProd"), { type: "bar", data: { labels: days.map(d => d.slice(5)), datasets: ds }, options: { maintainAspectRatio: false, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true } }, plugins: { legend: { position: "bottom" } } } });
    const st = [...STAGES(), ["cancelled", L("ملغي", "Cancelled")]];
    new Chart($("chStage"), { type: "doughnut", data: { labels: st.map(s => s[1]), datasets: [{ data: st.map(s => O.filter(o => o.status === s[0]).length), backgroundColor: ["#a7b6c2", "#2f6fb5", "#F2B33D", "#12C2C2", "#3aa56b", "#6f569a", "#FF7A5C"] }] }, options: { maintainAspectRatio: false, cutout: "62%", plugins: { legend: { position: "bottom" } } } });
  }
};

/* ============================ أوامر الإنتاج ============================ */
const OF = { st: "open", q: "", from: "", to: "", grp: "" };
VIEW_FN["prod/orders"] = (m) => {
  const O = Store.list("orders");
  const chips = [["open", L("الجارية", "Open")], ["mine", "🔔 " + L("بانتظار اعتمادي", "Awaiting me")], ["all", L("الكل", "All")], ...STAGES().map(s => [s[0], s[2] + " " + s[1]]), ["cancelled", L("ملغي", "Cancelled")]];
  const cnt = k => k === "mine" ? myPendingOrders().length : k === "all" ? O.length : k === "open" ? O.filter(o => !["posted", "cancelled"].includes(o.status)).length : O.filter(o => o.status === k).length;
  m.innerHTML = `<div class="card"><h2>🏭 ${L("أوامر الإنتاج ومراحل التنفيذ", "Production orders & stages")} <span class="act">${can("o.new") ? `<button class="btn sm green" onclick="go('prod','new')">➕ ${L("أمر جديد", "New")}</button>` : ""}${exportBar("ord")}</span></h2>
    <div class="chips" id="oChips">${chips.map(c => `<button class="chip ${OF.st === c[0] ? "on" : ""}" data-st="${c[0]}">${esc(c[1])}<span class="n">${cnt(c[0])}</span></button>`).join("")}</div>
    <div class="toolbar mt"><input type="search" class="grow" id="oQ" placeholder="${L("بحث: رقم الأمر، المنتج، الكود، الكود الإضافي، رقم التشغيلة…", "Search: order no, product, code, batch…")}" value="${esc(OF.q)}">
      <select id="oG"><option value="">${L("كل المجموعات", "All groups")}</option>${GROUPS.map(g => `<option ${OF.grp === g ? "selected" : ""}>${g}</option>`).join("")}</select>
      <label>${L("من", "From")} <input type="date" id="oF" value="${OF.from}"></label><label>${L("إلى", "To")} <input type="date" id="oT" value="${OF.to}"></label></div>
    <div id="oList"></div></div>`;
  const cols = [
    { k: "no", t: L("رقم الأمر", "Order no"), f: r => `<code>${esc(r.no)}</code>` }, { k: "date", t: L("التاريخ", "Date") },
    { k: "product", t: L("كود المنتج", "Code"), f: r => `<code>${esc(r.product)}</code>` }, { k: "pname", t: L("المنتج", "Product") },
    { k: "fno", t: L("الفورمة", "Formula"), c: 1 }, { k: "batch", t: L("رقم التشغيلة", "Batch"), f: r => `<code>${esc(r.batch)}</code>` },
    { k: "qty", t: L("الكمية كجم", "Qty kg"), n: 1, d: 0, sum: 1 }, { k: "produced", t: L("المنتج الفعلي", "Produced"), n: 1, d: 0, sum: 1 },
    { k: "status", t: L("المرحلة", "Stage"), f: r => orderStageCell(r), x: r => stageName(r.status) + (r.status === "draft" ? " — " + whereNow(r) : "") }, { k: "by", t: L("بواسطة", "By") }
  ];
  let rows = [];
  const draw = () => {
    const mineIds = new Set(myPendingOrders().map(o => o.id));
    rows = O.filter(o => OF.st === "all" || (OF.st === "mine" ? mineIds.has(o.id) : OF.st === "open" ? !["posted", "cancelled"].includes(o.status) : o.status === OF.st))
      .filter(o => (!OF.from || o.date >= OF.from) && (!OF.to || o.date <= OF.to))
      .filter(o => !OF.grp || (Store.get("products", o.product) || {}).grp === OF.grp)
      .filter(o => searchMatch(OF.q, o.no, o.product, prodName(o.product), o.batch, o.erp_no, addCodeOf(o.product)))
      .sort((a, b) => String(b.no).localeCompare(String(a.no)))
      .map(o => ({ ...o, pname: prodName(o.product), by: o.created_by_name || "" }));
    mountTable($("oList"), cols, rows, { click: r => showOrder(r.id), total: 1, empty: L("لا توجد أوامر بهذه الشروط", "No orders match") });
  };
  draw();
  $$("#oChips .chip").forEach(c => c.onclick = () => { OF.st = c.dataset.st; route(true); });
  $("oQ").oninput = debounce(() => { OF.q = $("oQ").value.trim(); draw(); });
  $("oG").onchange = () => { OF.grp = $("oG").value; draw(); };
  $("oF").onchange = () => { OF.from = $("oF").value; draw(); }; $("oT").onchange = () => { OF.to = $("oT").value; draw(); };
  wireExport(m, "ord", () => ({ title: L("أوامر الإنتاج", "Production orders"), sub: `${OF.from || ""} → ${OF.to || ""}`, file: "Production_Orders", cols, rows }));
};

/* ============================ أمر إنتاج جديد ============================ */
let NO = null;
function newOrderState(pre) { return { id: null, product: "", fno: 1, qty: 1000, mode: "kg", val: null, date: today(), notes: "", grp: "", ...(pre || {}) }; }
function startNewOrder(code) { const p0 = Store.get("products", code); NO = newOrderState({ product: code, mode: defEntryMode(p0), qty: isLiqP(p0) ? kgOfLEntry(p0, 1000) : 1000, fno: (formulasOf(code).find(f => f.is_default) || formulasOf(code)[0] || {}).fno || 1 }); go("prod", "new"); }
VIEW_FN["prod/new"] = (m) => {
  VIEW_LIVE = false;
  if (!can("o.new")) { m.innerHTML = `<div class="card empty">${L("لا تملك صلاحية إنشاء أوامر الإنتاج", "No permission to create orders")}</div>`; return; }
  if (!NO) NO = newOrderState();
  m.innerHTML = `<div class="grid" style="grid-template-columns:minmax(300px,380px) 1fr;align-items:start">
    <div class="card"><h2>1️⃣ ${L("اختر المنتج", "Choose product")}</h2>
      <div class="chips" id="nGrp">${["", ...GROUPS].map(g => `<button class="chip ${NO.grp === g ? "on" : ""}" data-g="${g}">${g || L("الكل", "All")}</button>`).join("")}</div>
      <input type="search" class="fld mt" id="nQ" style="width:100%" placeholder="${L("اكتب الاسم أو الكود أو الكود الإضافي…", "Type name, code or extra code…")}">
      <div id="nPList" class="tw short mt" style="max-height:52vh"></div>
    </div>
    <div id="nRight"></div></div>`;
  const drawList = () => {
    const q = $("nQ").value.trim();
    const list = productsSorted().filter(p => p.active !== false && (!NO.grp || p.grp === NO.grp) && searchMatch(q, p.code, p.name, p.add_code));
    $("nPList").innerHTML = list.length ? `<table><tbody>${list.map(p => `<tr class="click ${p.code === NO.product ? "h" : ""}" data-c="${esc(p.code)}"><td><code>${esc(p.code)}</code><div style="font-size:.82rem;direction:ltr;text-align:start">${esc(p.name)}</div></td><td><span class="tag ${p.grp}">${esc(p.add_code || "")}</span><br><small class="note">${formulasOf(p.code).length} ${L("فورمة", "F")}</small></td></tr>`).join("")}</tbody></table>` : `<div class="empty">${L("لا توجد نتائج", "No results")}</div>`;
    $$("#nPList tr[data-c]").forEach(tr => tr.onclick = () => { NO.product = tr.dataset.c; NO.val = null; NO.mode = defEntryMode(Store.get("products", NO.product)); if (isLiqP(Store.get("products", NO.product))) NO.qty = kgOfLEntry(Store.get("products", NO.product), 1000); const fs = formulasOf(NO.product); NO.fno = (fs.find(f => f.is_default) || fs[0] || {}).fno || 1; drawList(); drawRight(); });
  };
  $$("#nGrp .chip").forEach(c => c.onclick = () => { NO.grp = c.dataset.g; $$("#nGrp .chip").forEach(x => x.classList.toggle("on", x === c)); drawList(); });
  $("nQ").oninput = debounce(drawList, 150);
  drawList(); drawRight();
};
// اسم العبوة: السائل سطل (أو زجاجة للعبوات الصغيرة)، والباقي كيس
function packWord(p) { const pl = packLitersOf(p); if (isLiqP(p) || pl) return pl && pl < 5 ? L("زجاجة", "bottle") : L("سطل", "bucket"); return L("كيس", "bag"); }
// صف «تعادل»: الكمية المدخلة بكل الوحدات الأخرى (الإنتاج الفعلي قبل الحفظ)
function eqChips(p, mode, val, kg) {
  if (!(kg > 0)) return `<span class="muted">—</span>`;
  const c = [], liq = isLiqP(p) || packLitersOf(p);
  const L_ = mode === "l" ? num(val) : (liq ? lOfKgEntry(p, kg) : 0), pk = num(p.pack_kg) ? kg / num(p.pack_kg) : 0;
  if (mode !== "kg") c.push([fmt(kg, 1), L("كجم", "kg")]);
  if (liq && mode !== "l") c.push([fmt(L_, 1), L("لتر", "L")]);
  if (pk && mode !== "packs") { const w = Math.floor(pk + 1e-6), r = round(kg - w * num(p.pack_kg), 1); c.push([fmt(round(pk, 2), 2), `${packWord(p)} (${p.pack || ""})`, r > 0.05 ? `${fmt(w, 0)} ${packWord(p)} ${L("كامل", "full")} + ${fmt(r, 1)} ${L("كجم", "kg")}` : ""]); }
  if (mode !== "t") c.push([fmt(kg / 1000, 3), L("طن", "t")]);
  return c.map(x => `<span class="eq"><b>${x[0]}</b> ${esc(x[1])}${x[2] ? `<small>${esc(x[2])}</small>` : ""}</span>`).join(`<span class="eqs">•</span>`);
}
function drawRight() {
  const box = $("nRight"); if (!box) return;
  const p = Store.get("products", NO.product);
  if (!p) { box.innerHTML = `<div class="card"><div class="empty">👈 ${L("اختر منتجاً من القائمة لبدء أمر الإنتاج", "Pick a product to start")}</div></div>`; return; }
  const fs = formulasOf(p.code);
  const f = fs.find(x => x.fno === NO.fno) || fs[0];
  const modes = entryModes(p);
  if (!modes.some(x => x[0] === NO.mode)) NO.mode = "kg";
  if (NO.val == null || NO.val === "") NO.val = String(entryFromKg(p, NO.mode, num(NO.qty)));
  NO.qty = round(kgFromEntry(p, NO.mode, NO.val), 3);
  const md = modes.find(x => x[0] === NO.mode);
  box.innerHTML = `<div class="card"><h2>2️⃣ ${L("الفورمة والكمية", "Formula & quantity")} ${NO.id ? `<span class="tag amber">${L("تعديل الأمر", "Editing")} ${esc(Store.get("orders", NO.id)?.no || "")}</span>` : ""}</h2>
    <div class="sum"><code>${esc(p.code)}</code> <b style="direction:ltr;display:inline-block">${esc(p.name)}</b> <span class="tag ${p.grp}">${esc(p.grp)}</span> ${p.add_code ? `<span class="tag">${L("كود إضافي", "Extra")}: ${esc(p.add_code)}</span>` : ""} <span class="tag gray">${L("مخزن الاستلام", "Receiving store")}: ${esc(p.store || S().store_fg)}</span></div>
    ${fs.length ? `<div class="chips">${fs.map(x => `<button class="chip ${f && x.fno === f.fno ? "on" : ""}" data-f="${x.fno}">${L("فورمة", "Formula")} ${x.fno} • ${esc(x.name.replace(/^فورمة\s*\d+\s*/, ""))}</button>`).join("")}</div>` : `<div class="sum bad">${L("لا توجد فورمة لهذا المنتج — أضف فورمة أولاً", "No formula — add one first")} <button class="btn sm" onclick="editFormulas('${esc(p.code)}')">${L("إضافة فورمة", "Add formula")}</button></div>`}
    <div class="form f4 mt">
      <div><label>${L("طريقة الإدخال", "Entry")}</label><select id="nMode">${modes.map(x => `<option value="${x[0]}" ${NO.mode === x[0] ? "selected" : ""}>${esc(x[1])}</option>`).join("")}</select></div>
      <div><label>${esc(md[2])}</label><input id="nVal" type="text" inputmode="decimal" autocomplete="off" class="ltr" value="${esc(NO.val)}"></div>
      <div><label>${L("تاريخ الأمر", "Date")}</label><input id="nDate" type="date" value="${NO.date}"></div>
      <div><label>${L("رقم التشغيلة (اختياري)", "Batch no (optional)")}</label><input id="nBatch" class="ltr" value="${esc(NO.batch || "")}" placeholder="${L("تلقائي", "Auto")}"></div>
      <div class="full"><label>${L("الكمية المدخلة تعادل", "Entered quantity equals")}</label><div id="nEq" class="eqrow"></div></div>
      <div class="full"><label>${L("ملاحظات", "Notes")}</label><input id="nNotes" value="${esc(NO.notes)}"></div>
    </div>
    <div id="nKpis"></div></div><div id="nCalc"></div>`;
  $$("[data-f]", box).forEach(c => c.onclick = () => { NO.fno = +c.dataset.f; drawRight(); });
  const sync = () => { NO.date = $("nDate").value; NO.batch = $("nBatch").value.trim(); NO.notes = $("nNotes").value; };
  $("nMode").onchange = () => { sync(); NO.mode = $("nMode").value; NO.val = String(entryFromKg(p, NO.mode, num(NO.qty))); drawRight(); };
  // الحساب يتحدث بدون إعادة رسم خانة الكمية حتى لا يضيع ما يكتبه المستخدم
  $("nVal").oninput = () => { NO.val = $("nVal").value; NO.qty = round(kgFromEntry(p, NO.mode, NO.val), 3); drawCalc(p, f, sync); };
  ["nDate", "nBatch", "nNotes"].forEach(id => $(id).onchange = sync);
  drawCalc(p, f, sync);
}
function drawCalc(p, f, sync) {
  const lines = f ? calcLines(f, num(NO.qty)) : [];
  const bal = balances(S().store_raw);
  const rawT = lines.filter(l => l.typ === "raw" && l.unit !== "PCS").reduce((a, l) => a + l.req, 0);
  const packT = lines.filter(l => l.unit === "PCS").reduce((a, l) => a + l.req, 0);
  const short = lines.filter(l => l.issue && Store.list("moves").length && (bal.get(l.item)?.bal || 0) < l.req);
  if ($("nEq")) $("nEq").innerHTML = eqChips(p, NO.mode, NO.val, num(NO.qty)) + (f ? `<span class="eqs">|</span><span class="eq run">${L("كود التشغيلة", "Run code")}: <b dir="ltr">${esc(f.run_code || f.cost_code || "")}</b></span>` : "");
  $("nKpis").innerHTML = `<div class="kpis mt">
      ${p.unit === "LITER" ? `<div class="kpi k4"><div class="l">${L("الكمية باللتر", "Quantity (L)")}</div><div class="v">${fmt(NO.mode === "l" ? num(NO.val) : litersOf(p, num(NO.qty)))} <small>${L("لتر", "L")}</small></div></div>
      <div class="kpi k2"><div class="l">${L("تعادل بالكيلو (أساس الفورمة لكل 1000 كجم)", "Equals kg (formula per 1000 kg)")}</div><div class="v">${fmt(NO.qty)} <small>${L("كجم", "kg")}</small></div></div>` : `<div class="kpi k4"><div class="l">${L("الكمية", "Quantity")}</div><div class="v">${fmt(NO.qty)} <small>${L("كجم", "kg")}</small></div></div>`}
      ${p.pack_kg ? `<div class="kpi k1"><div class="l">${L("عدد العبوات", "Packs")} (${esc(p.pack)})</div><div class="v">${fmt(packsOf(p, num(NO.qty)), roundOn() ? 0 : 1)}</div></div>` : ""}
      <div class="kpi k5"><div class="l">${L("إجمالي الخامات (كجم)", "Raw total (kg)")}</div><div class="v">${fmt(rawT, roundOn() ? 0 : 1)}</div></div>
      <div class="kpi k3"><div class="l">${L("مواد التعبئة (قطعة)", "Packing (pcs)")}</div><div class="v">${fmt(packT, 0)}</div></div>
    </div>`;
  $("nCalc").innerHTML = f ? `<div class="card"><h2>3️⃣ ${L("الخامات المطلوب صرفها من مخزن", "Materials to issue from store")} ${esc(S().store_raw)} <span class="tag teal">${L("كود التشغيلة", "Run code")}: ${esc(f.run_code || f.cost_code || "")}</span></h2>
      ${short.length ? `<div class="sum warn">⚠ ${L("رصيد غير كافٍ لـ", "Insufficient stock for")} ${short.length} ${L("صنف (يمكن المتابعة)", "items (you can continue)")}</div>` : ""}
      ${tableHtml([{ k: "n", t: "#", c: 1 }, { k: "item", t: L("كود الصنف", "Item"), f: r => `<code>${esc(r.item)}</code>` }, { k: "desc", t: L("اسم الصنف", "Description"), f: r => `<span dir="ltr">${esc(r.desc)}</span>` }, { k: "typ", t: L("النوع", "Type"), f: r => `<span class="tag ${r.typ === "raw" ? "green" : r.typ === "pack" ? "blue" : "gray"}">${esc(typName(r.typ))}</span>` }, { k: "req", t: L("الكمية المطلوبة", "Required"), n: 1, d: qd() }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "bal", t: L("الرصيد الحالي", "On hand"), n: 1, d: 2, f: r => r.issue ? fmt(bal.get(r.item)?.bal || 0, 2) : "—" }, { k: "per", t: L("لكل 1000 كجم", "Per 1000 kg"), n: 1, d: 3 }], lines, { rowCls: r => (short.includes(r) ? "warn" : r.issue ? "" : "off") })}
      <div class="row mt"><span class="sp"></span>
        <button class="btn ghost" onclick="NO=null;go('prod','orders')">${L("إلغاء", "Cancel")}</button>
        ${can("x.export") ? `<button class="btn ghost" id="nPrint">🖨️ ${L("طباعة قبل الحفظ", "Print before saving")}</button><button class="btn ghost" id="nPdf">📕 PDF</button>` : ""}
        <button class="btn" id="nSave">💾 ${L("حفظ كمسودة", "Save draft")}</button>
        ${canApprove({ status: "draft", appr: [] }) ? `<button class="btn green" id="nSaveA">✅ ${apprSteps().length ? L("حفظ واعتماد", "Save & approve") + " (" + esc(stepName(apprSteps()[0])) + ")" : L("حفظ واعتماد", "Save & approve")}</button>` : ""}
      </div></div>` : "";
  if ($("nSave")) $("nSave").onclick = () => { sync(); saveOrder(p, f, calcLines(f, num(NO.qty)), false); };
  if ($("nPrint")) $("nPrint").onclick = () => { sync(); if (!(num(NO.qty) > 0)) return toast(L("أدخل كمية صحيحة", "Enter a valid quantity")); printDoc(withDoc(() => orderDocHtml(previewOrder(p, f)))); };
  if ($("nPdf")) $("nPdf").onclick = () => { sync(); if (!(num(NO.qty) > 0)) return toast(L("أدخل كمية صحيحة", "Enter a valid quantity")); savePdf(withDoc(() => orderDocHtml(previewOrder(p, f))), `${L("مسودة", "Draft")}_${p.code}`); };
  if ($("nSaveA")) $("nSaveA").onclick = () => { sync(); saveOrder(p, f, calcLines(f, num(NO.qty)), true); };
}
// نسخة للطباعة قبل الحفظ (بدون رقم أمر؛ تظهر «غير محفوظ — مسودة للمراجعة»)
function previewOrder(p, f) {
  const s = S(), yr = (NO.date || today()).slice(0, 4), run = f.run_code || f.cost_code || p.code, old = NO.id ? Store.get("orders", NO.id) : null;
  return { ...(old || {}), id: old ? old.id : "", no: old ? old.no : L("غير محفوظ — مسودة للمراجعة", "Not saved — draft for review"), status: "draft", appr: [], date: NO.date || today(), product: p.code, pname: p.name, grp: p.grp, fno: f.fno, formula_id: f.id, formula_name: f.name, run_code: run, list_no: f.list_no || "", qty: round(NO.qty, 3), liters: round(NO.mode === "l" ? num(NO.val) : litersOf(p, num(NO.qty)), 1), packs: round(packsOf(p, num(NO.qty)), 2), pack: p.pack, unit: p.unit, batch: NO.batch || (old ? old.batch : s.batch_pattern.replace("{RUN}", run).replace("{YY}", yr.slice(2)).replace("{YYYY}", yr).replace("{MM}", (NO.date || today()).slice(5, 7)).replace("{SEQ}", "___").replace("{CODE}", p.code)), notes: NO.notes || "", lines: calcLines(f, num(NO.qty)), created_by: me.email, created_by_name: me.full_name, history: [] };
}
async function saveOrder(p, f, lines, approve) {
  if (!(num(NO.qty) > 0)) return toast(L("أدخل كمية صحيحة", "Enter a valid quantity"));
  const s = S(), yr = (NO.date || today()).slice(0, 4);
  let o = NO.id ? { ...Store.get("orders", NO.id) } : null;
  if (!o) {
    const n = await Store.next("order-" + yr);
    const no = `${s.order_prefix}-${yr}-${pad(n, 4)}`;
    o = { id: no, no, seq: n, status: "draft", history: [], created_at: nowIso(), created_by: me.email, created_by_name: me.full_name };
  }
  const run = f.run_code || f.cost_code || p.code;
  const batch = NO.batch || s.batch_pattern.replace("{RUN}", run).replace("{YY}", yr.slice(2)).replace("{YYYY}", yr).replace("{MM}", (NO.date || today()).slice(5, 7)).replace("{SEQ}", pad(o.seq || 1, 3)).replace("{CODE}", p.code);
  Object.assign(o, { date: NO.date || today(), product: p.code, pname: p.name, grp: p.grp, fno: f.fno, formula_id: f.id, formula_name: f.name, run_code: run, list_no: f.list_no || "", qty: round(NO.qty, 3), liters: round(NO.mode === "l" ? num(NO.val) : litersOf(p, num(NO.qty)), 1), packs: round(packsOf(p, num(NO.qty)), 2), pack: p.pack, unit: p.unit, entry_mode: NO.mode, entry_val: num(NO.val), batch, notes: NO.notes || "", lines });
  if (!o.history.length) o.history.push({ st: "draft", at: nowIso(), by: me.full_name });
  else if (NO.id) { if ((o.appr || []).length) o.history.push({ st: "draft", at: nowIso(), by: me.full_name, note: L("تعديل الأمر — إعادة الاعتمادات من البداية", "Edited — approvals restarted") }); o.appr = []; delete o.returned; }
  if (approve && o.status === "draft" && canApprove(o)) { if (applyApproval(o, "")) autoComplete(o); }
  if (NO.plan_id) o.plan_id = NO.plan_id;
  await Store.put("orders", o);
  if (o.auto_done) await autoMoves(o);
  if (o.plan_id && typeof linkPlanOrder === "function") await linkPlanOrder(o.plan_id, o.no);
  await Store.log(NO.id ? "update" : "create", "orders", o.no, `${p.code} • ${L("فورمة", "F")} ${f.fno} • ${fmt(o.qty)} ${L("كجم", "kg")}${approve ? " • " + L("معتمد", "approved") : ""}`);
  toast(L("✓ تم حفظ أمر الإنتاج", "✓ Order saved") + " " + o.no);
  NO = null; go("prod", "orders"); setTimeout(() => showOrder(o.id), 150);
}

/* ============================ عرض أمر الإنتاج ============================ */
function orderDocHtml(o) {
  const p = Store.get("products", o.product) || {}, f = Store.get("formulas", o.formula_id) || {}, s = S();
  const showAct = stageIdx(o.status) >= 2 && o.status !== "cancelled";
  const rows = o.lines.map(l => `<tr><td>${l.n}</td><td style="direction:ltr">${esc(l.item)}</td><td style="direction:ltr;text-align:start">${esc(l.desc)}</td><td>${esc(typName(l.typ))}</td><td style="direction:ltr;text-align:end">${fmt(l.req, qd())}</td>${showAct ? `<td style="direction:ltr;text-align:end">${l.issue ? fmt(l.actual, qd()) : "—"}</td>` : ""}<td>${esc(l.unit)}</td><td>${l.issue ? esc(l.store) : "—"}</td><td style="direction:ltr;text-align:end;color:#56707f">${fmt(l.per, 3)}</td></tr>`).join("");
  return docHtml(L("أمر إنتاج — صرف خامات حسب الفورمة المعتمدة", "Production order — material issue per approved formula"), `
    <div class="kv">
      <div><b>${L("الكود الإضافي", "Extra code")}</b><b style="font-size:15px;color:#1a6f95">${esc(p.add_code || "—")}</b></div><div><b>${L("المنتج", "Product")}</b><span dir="ltr">${esc(o.product)}</span></div><div><b>${L("الاسم", "Name")}</b><span dir="ltr">${esc(p.name || o.pname)}</span></div>
      <div><b>${L("المجموعة", "Group")}</b>${esc(o.grp || p.grp)}</div><div><b>${L("التاريخ", "Date")}</b>${esc(o.date)}</div>
      <div><b>${L("الفورمة", "Formula")}</b>${o.fno} — ${esc(o.formula_name || "")}</div><div><b>${L("كود التشغيلة", "Run code")}</b><span dir="ltr">${esc(o.run_code)}</span></div><div><b>${L("رقم التشغيلة", "Batch")}</b><span dir="ltr">${esc(o.batch)}</span></div>
      <div><b>${L("الكمية", "Qty")}</b>${fmt(o.qty)} ${L("كجم", "kg")}</div>${o.liters ? `<div><b>${L("باللتر", "Liters")}</b>${fmt(o.liters)}</div>` : ""}${o.packs ? `<div><b>${L("العبوات", "Packs")}</b>${fmt(o.packs, roundOn() ? 0 : 1)} × ${esc(o.pack || "")}</div>` : ""}
      <div><b>${L("رقم القائمة", "List no")}</b>${esc(o.list_no || f.list_no || "")}</div><div><b>${L("مخزن الصرف", "Issue store")}</b>${esc(s.store_raw)}</div><div><b>${L("مخزن الاستلام", "Receive store")}</b>${esc(p.store || s.store_fg)}</div>
      <div><b>${L("المرحلة", "Stage")}</b>${esc(stageName(o.status))}</div>${o.produced != null ? `<div><b>${L("المنتج الفعلي", "Produced")}</b>${fmt(o.produced)} ${L("كجم", "kg")}</div>` : ""}${o.erp_no ? `<div><b>${L("رقم مستند المتكامل", "ERP doc")}</b>${esc(o.erp_no)}</div>` : ""}
    </div>
    <h3>${L("الخامات ومواد التعبئة", "Materials & packing")}</h3>
    <table><thead><tr><th>#</th><th>${L("كود الصنف", "Item")}</th><th>${L("اسم الصنف", "Description")}</th><th>${L("النوع", "Type")}</th><th>${L("المطلوب", "Required")}</th>${showAct ? `<th>${L("المنصرف فعلياً", "Issued")}</th>` : ""}<th>${L("الوحدة", "Unit")}</th><th>${L("المخزن", "Store")}</th><th>${L("لكل 1000 كجم", "Per 1000 kg")}</th></tr></thead><tbody>${rows}</tbody></table>
    ${o.notes ? `<h3>${L("ملاحظات", "Notes")}</h3><div style="font-size:12px">${esc(o.notes)}</div>` : ""}
    ${(() => { const got = o.appr || [], steps = apprSteps(); const ap = (got.length ? got.map(g => [L(g.name, g.name_en || g.name), g.by, g.email]) : steps.length ? steps.map(st => [stepName(st), "", ""]) : [[L("الاعتماد", "Approved by"), o.approved_by || "", o.status !== "draft" ? emailByName(o.approved_by) : ""]]);
      const cells = [[L("مسئول الإنتاج", "Production manager"), o.created_by_name || "", o.created_by], ...ap, [L("أمين مخزن الخامات", "Raw store keeper"), "", ""], [L("أمين مخزن المنتج التام", "FG store keeper"), "", ""]];
      return `<div class="sig ${cells.length > 4 ? "many" : ""}">${cells.map(c => c[1] ? sigCell(c[0], c[1], c[2]) : `<div>${esc(c[0])}<br>&nbsp;</div>`).join("")}</div>`; })()}`, { no: o.no, sub: o.date, code: p.add_code || "" });
}
function showOrder(id) {
  const o = Store.get("orders", id); if (!o) return toast(L("الأمر غير موجود", "Order not found"));
  const st = o.status, can2 = (p, ...sts) => can(p) && sts.includes(st);
  const f = Store.get("formulas", o.formula_id);
  const b = openDlg(`${L("أمر إنتاج", "Production order")} ${o.no}`, `
    ${stageBar(o)}
    <div class="grid g3" style="margin-top:0">
      <div class="sum"><div class="note">${L("المنتج", "Product")}</div><code>${esc(o.product)}</code> <b dir="ltr">${esc(prodName(o.product))}</b></div>
      <div class="sum"><div class="note">${L("الفورمة / كود التشغيلة", "Formula / run code")}</div>${L("فورمة", "F")} ${o.fno} • <code>${esc(o.run_code)}</code> • ${L("تشغيلة", "Batch")} <code>${esc(o.batch)}</code></div>
      <div class="sum"><div class="note">${L("الكمية", "Quantity")}</div><b>${fmt(o.qty)}</b> ${L("كجم", "kg")} ${o.liters ? `• ${fmt(o.liters)} ${L("لتر", "L")}` : ""} ${o.packs ? `• ${fmt(o.packs, roundOn() ? 0 : 1)} ${L("عبوة", "packs")}` : ""} ${o.produced != null ? `<br>${L("الفعلي", "Actual")}: <b>${fmt(o.produced)}</b>` : ""}${o.erp_no ? `<br>${L("رقم المتكامل", "ERP no")}: <b>${esc(o.erp_no)}</b>` : ""}</div>
    </div>
    <div class="row" style="margin:6px 0 10px">
      ${can2("o.new", "draft") ? `<button class="btn ghost sm" data-a="edit">✏️ ${L("تعديل", "Edit")}</button>` : ""}
      ${canApprove(o) ? `<button class="btn sm" data-a="approve">✅ ${L("اعتماد", "Approve")}${apprState(o).step ? " — " + esc(stepName(apprState(o).step)) : ""}</button>` : ""}
      ${canApprove(o) && o.created_by !== me.email ? `<button class="btn ghost sm" data-a="return">↩️ ${L("إرجاع للتعديل", "Return for edit")}</button>` : ""}
      ${can2("o.issue", "approved") ? `<button class="btn amber sm" data-a="issue">📤 ${L("صرف الخامات", "Issue materials")}</button>` : ""}
      ${can2("o.produce", "issued") ? `<button class="btn sm" data-a="run">⚙️ ${L("بدء التشغيل", "Start run")}</button>` : ""}
      ${can2("o.produce", "issued", "running") ? `<button class="btn green sm" data-a="done">📦 ${L("تم الإنتاج والاستلام", "Finish & receive")}</button>` : ""}
      ${can2("o.post", "done") ? `<button class="btn purple sm" data-a="post">🗂️ ${L("ترحيل للمتكامل", "Post to ERP")}</button>` : ""}
      ${can2("o.cancel", "draft", "approved", "issued", "running", "done") ? `<button class="btn red sm" data-a="cancel">⛔ ${L("إلغاء", "Cancel")}</button>` : ""}
      ${(can2("o.delete", "draft", "cancelled") || (isAdmin() && st !== "posted")) || (isAdmin() && st === "posted") ? `<button class="btn gray sm" data-a="del">🗑️ ${L("حذف", "Delete")}</button>` : ""}
      ${st === "draft" && can("o.new") ? `<button class="btn ghost sm" data-a="copy">📄 ${L("نسخ كأمر جديد", "Duplicate")}</button>` : (can("o.new") ? `<button class="btn ghost sm" data-a="copy">📄 ${L("تكرار الأمر", "Repeat")}</button>` : "")}
      <span class="sp"></span>
      ${can("x.export") ? `<button class="btn ghost sm" data-a="pdf">📕 PDF</button><button class="btn ghost sm" data-a="xlsx">📗 Excel</button><button class="btn ghost sm" data-a="print">🖨️ ${L("طباعة", "Print")}</button>` : ""}
      ${can("x.whatsapp") ? `<button class="btn wa sm" data-a="wa">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}
    </div>
    <div id="odLines"></div>
    ${f ? `<details class="mt"><summary style="cursor:pointer;font-weight:800;color:var(--navy)">🧾 ${L("بيانات التشغيلة النمطية للمتكامل", "Standard run data for ERP")}</summary><div class="mt">${erpCard(f)}</div></details>` : ""}
    <details class="mt"><summary style="cursor:pointer;font-weight:800;color:var(--navy)">🕓 ${L("سجل المراحل", "Stage history")}</summary>
      <div class="mt">${(o.history || []).map(h => `<div class="sum">${stageTag(h.st)} ${esc(h.by || "")} • ${dt(h.at)} ${h.note ? "— " + esc(h.note) : ""}</div>`).join("")}</div></details>`, "wide");
  const showAct = stageIdx(st) >= 2 && st !== "cancelled";
  const cols = [{ k: "n", t: "#", c: 1 }, { k: "item", t: L("كود الصنف", "Item"), f: r => `<code>${esc(r.item)}</code>` }, { k: "desc", t: L("اسم الصنف", "Description"), f: r => `<span dir="ltr">${esc(r.desc)}</span>` }, { k: "typ", t: L("النوع", "Type"), f: r => esc(typName(r.typ)), x: r => typName(r.typ) }, { k: "req", t: L("المطلوب", "Required"), n: 1, d: qd(), sum: 1 }];
  if (showAct) cols.push({ k: "actual", t: L("المنصرف فعلياً", "Issued"), n: 1, d: 3, sum: 1 }, { k: "diff", t: L("الفرق", "Diff"), n: 1, d: 3, f: r => { const d = round(r.actual - r.req); return d ? `<b style="color:${d > 0 ? "var(--red)" : "var(--green)"}">${fmt(d, 3)}</b>` : "0"; }, x: r => round(r.actual - r.req) });
  cols.push({ k: "unit", t: L("الوحدة", "Unit") }, { k: "store", t: L("المخزن", "Store"), c: 1, f: r => r.issue ? esc(r.store) : "—" }, { k: "per", t: L("لكل 1000 كجم", "Per 1000 kg"), n: 1, d: 3 });
  mountTable($("odLines"), cols, o.lines, { rowCls: r => r.issue ? "" : "off" });
  const file = `${o.no}_${o.product}`;
  const waTextOf = () => `${L("أمر إنتاج", "Production order")} ${o.no}\n${o.product} — ${prodName(o.product)}\n${L("فورمة", "Formula")} ${o.fno} • ${L("كود التشغيلة", "Run code")} ${o.run_code}\n${L("الكمية", "Qty")}: ${fmt(o.qty)} ${L("كجم", "kg")}\n${L("المرحلة", "Stage")}: ${stageName(o.status)}`;
  $$("[data-a]", b).forEach(btn => btn.onclick = async () => {
    const a = btn.dataset.a;
    try {
      if (a === "edit") { NO = newOrderState({ id: o.id, product: o.product, fno: o.fno, qty: o.qty, mode: o.entry_mode || defEntryMode(Store.get("products", o.product)), val: o.entry_mode ? String(o.entry_val) : null, date: o.date, batch: o.batch, notes: o.notes }); closeDlg(); go("prod", "new"); }
      else if (a === "copy") { NO = newOrderState({ product: o.product, fno: o.fno, qty: o.qty, mode: o.entry_mode || defEntryMode(Store.get("products", o.product)), val: o.entry_mode ? String(o.entry_val) : null, notes: o.notes }); closeDlg(); go("prod", "new"); }
      else if (a === "approve") await approveOrder(o);
      else if (a === "return") await returnOrder(o);
      else if (a === "issue") issueDlg(o);
      else if (a === "run") await setStage(o, "running");
      else if (a === "done") doneDlg(o);
      else if (a === "post") { const n = await askText(L("رقم مستند / أمر الشغل في المتكامل (اختياري):", "ERP document / work order no (optional):"), o.erp_no || ""); if (n === null) return; await setStage(o, "posted", { erp_no: n.trim(), posted_at: nowIso() }); }
      else if (a === "cancel") { const r = await askText(L("سبب الإلغاء:", "Cancel reason:"), ""); if (r === null) return; await removeMoves(o.no); await setStage(o, "cancelled", { cancel_reason: r }); }
      else if (a === "del") { if (!await ask(L(`حذف أمر الإنتاج ${o.no} نهائياً؟ سيتم حذف حركات المخزن المرتبطة به.`, `Delete order ${o.no}? Linked stock moves will be removed.`))) return; await removeMoves(o.no); await Store.del("orders", o.id); await Store.log("delete", "orders", o.no, prodName(o.product)); closeDlg(); toast(L("تم الحذف", "Deleted")); route(true); }
      else if (a === "pdf") savePdf(withDoc(() => orderDocHtml(o)), file);
      else if (a === "print") printDoc(withDoc(() => orderDocHtml(o)));
      else if (a === "xlsx") exportXlsx(file, cols.filter(c => c.k !== "diff" || showAct), o.lines, `${L("أمر إنتاج", "Production order")} ${o.no} — ${o.product} ${prodName(o.product)} — ${fmt(o.qty)} ${L("كجم", "kg")}`);
      else if (a === "wa") { const u = DB.users.find(x => x.email === me.email); sendWhatsApp(withDoc(() => orderDocHtml(o)), file, withDoc(waTextOf), u?.whatsapp || ""); }
    } catch (e) { console.error(e); toast("⚠ " + (e.message || e)); }
  });
}
async function approveOrder(o) {
  const n = { ...Store.get("orders", o.id) };
  if (!canApprove(n)) return toast(L("هذه المرحلة ليست مسندة إليك", "This step is not assigned to you"));
  const a = apprState(n);
  const note = a.steps.length > 1 ? await askText(`${L("اعتماد مرحلة", "Approve step")}: ${stepName(a.step)} — ${L("ملاحظة (اختياري):", "note (optional):")}`, "") : "";
  if (note === null) return;
  n.history = [...(n.history || [])];
  const full = applyApproval(n, (note || "").trim());
  if (full) autoComplete(n);
  await Store.put("orders", n);
  if (full) await autoMoves(n);
  await Store.log(full ? "stage" : "approve", "orders", n.no, full ? `${stageName("draft")} → ${stageName("approved")}` : `${L("اعتماد مرحلة", "Step approved")}: ${stepName(a.step)}`);
  toast(full ? `✓ ${n.no}: ${stageName(n.status)}` : `✓ ${L("تم اعتماد مرحلة", "Step approved")}: ${stepName(a.step)} — ${whereNow(n)}`, 4000);
  route(true); showOrder(n.id);
}
// بعد آخر اعتماد: الصرف والتشغيل والإنتاج تلقائياً بالكميات المطلوبة (الترحيل للمتكامل يبقى يدوياً برقم المستند)
function fixPcs(o) {
  const p = Store.get("products", o.product);
  return (o.lines || []).map(l => { if (l.unit !== "PCS") return { ...l }; const req = pcsReq(p, num(l.per), num(o.qty)); return { ...l, req, actual: req }; });
}
function autoComplete(o) {
  if (S().auto_stages === false || S().auto_stages === "false" || o.status !== "approved") return false;
  const p = Store.get("products", o.product) || {}, d = today(), at = nowIso(), by = me.full_name, note = L("تلقائياً بعد آخر اعتماد", "Automatic after final approval");
  o.lines = fixPcs(o).map(l => ({ ...l, actual: l.req }));
  o.issue_date = d; o.produced = round(num(o.qty), 3); o.done_date = d; o.produced_packs = p.pack_kg ? round(o.qty / p.pack_kg, 2) : null;
  o.history = [...(o.history || []), { st: "issued", at, by, note }, { st: "running", at, by, note }, { st: "done", at, by, note }];
  o.status = "done"; o.auto_done = true;
  return true;
}
async function autoMoves(o) {
  const p = Store.get("products", o.product) || {}, d = o.done_date || today();
  const moves = o.lines.filter(l => l.issue && l.actual).map(l => ({ id: `${o.no}|i|${l.item}`, date: d, store: String(l.store || S().store_raw), item: l.item, qty: -l.actual, kind: "prod_issue", ref: o.no, note: `${o.product} • ${L("فورمة", "F")} ${o.fno}`, by: me.full_name }));
  moves.push({ id: `${o.no}|r`, date: d, store: String(p.store || S().store_fg), item: o.product, qty: o.produced, kind: "prod_receipt", ref: o.no, note: `${L("استلام إنتاج", "Production receipt")} • ${o.batch}`, by: me.full_name });
  await removeMoves(o.no);
  await Store.putMany("moves", moves);
  await Store.log("stage", "orders", o.no, `${stageName("approved")} → ${stageName("done")} • ${L("تلقائياً", "auto")}`);
}
async function returnOrder(o) {
  const r = await askText(L("سبب الإرجاع للتعديل:", "Reason for returning:"), ""); if (r === null) return;
  const n = { ...Store.get("orders", o.id), appr: [], returned: { by: me.full_name, reason: r.trim(), at: nowIso() } };
  n.history = [...(n.history || []), { st: "draft", at: nowIso(), by: me.full_name, note: `↩️ ${L("إرجاع للتعديل", "Returned")}: ${r.trim()}` }];
  await Store.put("orders", n);
  await Store.log("reject", "orders", n.no, r.trim());
  toast(L("تم إرجاع الأمر لمنشئه", "Returned to creator")); route(true); showOrder(n.id);
}
async function setStage(o, st, extra = {}, note = "") {
  const n = { ...Store.get("orders", o.id), ...extra, status: st };
  n.history = [...(n.history || []), { st, at: nowIso(), by: me.full_name, note }];
  await Store.put("orders", n);
  await Store.log("stage", "orders", n.no, `${stageName(o.status)} → ${stageName(st)}${note ? " • " + note : ""}`);
  toast(`✓ ${n.no}: ${stageName(st)}`); route(true); showOrder(n.id);
}
async function removeMoves(ref) { const ids = Store.list("moves").filter(x => x.ref === ref).map(x => x.id); if (ids.length) await Store.delMany("moves", ids); }
function issueDlg(o) {
  const lines = fixPcs(o);
  const bal = balances(S().store_raw);
  const b = openDlg(`📤 ${L("صرف الخامات", "Issue materials")} — ${o.no}`, `<p class="note">${L("راجع الكميات المنصرفة فعلياً من مخزن", "Review actual issued quantities from store")} ${esc(S().store_raw)}. ${L("سيتم خصمها من الرصيد وتسجيلها في الأرشيف.", "They will be deducted and archived.")}</p>
    <div class="tw"><table class="lines"><thead><tr><th>${L("الصنف", "Item")}</th><th class="n">${L("المطلوب", "Required")}</th><th class="n">${L("الرصيد", "On hand")}</th><th>${L("المنصرف فعلياً", "Actual")}</th><th>${L("الوحدة", "Unit")}</th></tr></thead><tbody>
    ${lines.map((l, i) => `<tr class="${l.issue ? "" : "off"}"><td><code>${esc(l.item)}</code> <small dir="ltr">${esc(l.desc)}</small></td><td class="n">${fmt(l.req, 3)}</td><td class="n">${l.issue ? fmt(bal.get(l.item)?.bal || 0, 2) : "—"}</td><td>${l.issue ? `<input class="q" type="number" step="any" data-i="${i}" value="${l.req}">` : L("لا يصرف", "Not issued")}</td><td>${esc(l.unit)}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="form mt"><div><label>${L("تاريخ الصرف", "Issue date")}</label><input type="date" id="isD" value="${today()}"></div><div><label>${L("ملاحظة", "Note")}</label><input id="isN"></div></div>
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("رجوع", "Back")}</button><button class="btn amber" id="isGo">📤 ${L("تأكيد الصرف", "Confirm issue")}</button></div>`, "mid", "dlg2");
  $("isGo").onclick = async () => {
    $$("input[data-i]", b).forEach(inp => lines[+inp.dataset.i].actual = round(num(inp.value), 3));
    const d = $("isD").value || today();
    const moves = lines.filter(l => l.issue && l.actual).map(l => ({ id: `${o.no}|i|${l.item}`, date: d, store: String(l.store || S().store_raw), item: l.item, qty: -l.actual, kind: "prod_issue", ref: o.no, note: `${o.product} • ${L("فورمة", "F")} ${o.fno}`, by: me.full_name }));
    await removeMoves(o.no);
    await Store.putMany("moves", moves);
    closeDlg("dlg2");
    await setStage({ ...o }, "issued", { lines, issue_date: d }, $("isN").value);
  };
}
function doneDlg(o) {
  const p = Store.get("products", o.product) || {};
  openDlg(`📦 ${L("تم الإنتاج — استلام في مخزن", "Produced — receive into store")} ${esc(p.store || S().store_fg)}`, `<div class="form">
    <div><label>${L("الكمية المنتجة فعلياً (كجم)", "Actual produced (kg)")}</label><input type="number" step="any" id="dnQ" value="${o.qty}"></div>
    <div><label>${L("تاريخ الإنتاج", "Production date")}</label><input type="date" id="dnD" value="${today()}"></div>
    ${p.pack_kg ? `<div><label>${L("عدد العبوات الناتجة", "Packs produced")}</label><input type="number" step="any" id="dnP" value="${round(o.qty / p.pack_kg, 2)}"></div>` : ""}
    <div class="full"><label>${L("ملاحظة", "Note")}</label><input id="dnN"></div></div>
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("رجوع", "Back")}</button><button class="btn green" id="dnGo">📦 ${L("تأكيد الاستلام", "Confirm")}</button></div>`, "", "dlg2");
  if ($("dnP")) { $("dnP").oninput = () => $("dnQ").value = round(num($("dnP").value) * p.pack_kg, 3); $("dnQ").oninput = () => $("dnP").value = round(num($("dnQ").value) / p.pack_kg, 2); }
  $("dnGo").onclick = async () => {
    const q = round(num($("dnQ").value), 3), d = $("dnD").value || today();
    if (!(q > 0)) return toast(L("أدخل الكمية", "Enter quantity"));
    await Store.put("moves", { id: `${o.no}|r`, date: d, store: String(p.store || S().store_fg), item: o.product, qty: q, kind: "prod_receipt", ref: o.no, note: `${L("استلام إنتاج", "Production receipt")} • ${o.batch}`, by: me.full_name });
    closeDlg("dlg2");
    const extra = { produced: q, done_date: d, produced_packs: p.pack_kg ? round(q / p.pack_kg, 2) : null };
    if (o.status === "issued") { const n = { ...Store.get("orders", o.id) }; n.history = [...(n.history || []), { st: "running", at: nowIso(), by: me.full_name }]; n.status = "running"; await Store.put("orders", n); }
    await setStage(Store.get("orders", o.id), "done", extra, $("dnN").value);
  };
}

/* ============================ حاسبة الاحتياج ============================ */
let PLAN = [];
VIEW_FN["prod/plan"] = (m) => {
  VIEW_LIVE = false;
  m.innerHTML = `<div class="card"><h2>🧮 ${L("حاسبة احتياج الخامات لخطة إنتاج", "Material requirement for a production plan")}</h2>
    <p class="note">${L("أضف المنتجات والكميات المخططة، وسيحسب النظام إجمالي الخامات ومواد التعبئة المطلوبة ومقارنتها بالرصيد الحالي في مخزن", "Add planned products; the system totals required materials vs. current stock in store")} ${esc(S().store_raw)}.</p>
    <div class="toolbar"><input list="plP" id="plP" class="grow" placeholder="${L("المنتج (كود أو اسم)", "Product (code or name)")}"><datalist id="plPL">${productsSorted().map(p => `<option value="${esc(p.code)}">${esc(p.name)}</option>`).join("")}</datalist>
      <select id="plF"></select><input type="number" id="plQ" placeholder="${L("الكمية كجم", "Qty kg")}" style="width:130px"><button class="btn sm" id="plAdd">➕ ${L("إضافة", "Add")}</button><button class="btn sm ghost" id="plClr">${L("مسح", "Clear")}</button></div>
    <div id="plItems"></div></div><div class="card"><h2>${L("إجمالي الاحتياج", "Total requirement")} ${exportBar("plan")}</h2><div id="plRes"></div></div>`;
  $("plP").setAttribute("list", "plPL");
  const fillF = () => { const fs = formulasOf($("plP").value.trim()); $("plF").innerHTML = fs.map(f => `<option value="${f.fno}">${L("فورمة", "Formula")} ${f.fno}</option>`).join(""); };
  $("plP").oninput = () => { fillF(); const pp = Store.get("products", $("plP").value.trim()); $("plQ").placeholder = isLiqP(pp) ? L("الكمية لتر", "Qty L") : L("الكمية كجم", "Qty kg"); };
  let rows = [];
  const cols = [{ k: "item", t: L("كود الصنف", "Item"), f: r => `<code>${esc(r.item)}</code>` }, { k: "desc", t: L("اسم الصنف", "Description") }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "req", t: L("المطلوب", "Required"), n: 1, d: 2 }, { k: "bal", t: L("الرصيد", "On hand"), n: 1, d: 2 }, { k: "short", t: L("العجز", "Shortage"), n: 1, d: 2, f: r => r.short > 0 ? `<b style="color:var(--red)">${fmt(r.short, 2)}</b>` : "✓" }];
  const draw = () => {
    $("plItems").innerHTML = PLAN.length ? tableHtml([{ k: "code", t: L("المنتج", "Product"), f: r => `<code>${esc(r.code)}</code> ${esc(prodName(r.code))}` }, { k: "fno", t: L("الفورمة", "Formula"), c: 1 }, { k: "qty", t: L("الكمية", "Quantity"), f: r => r.l != null ? `${fmt(r.l, 0)} ${L("لتر", "L")} <small class="muted">(${fmt(r.qty, 0)} ${L("كجم", "kg")})</small>` : `${fmt(r.qty, 0)} ${L("كجم", "kg")}` }, { k: "x", t: "", f: (r) => `<button class="btn xs red" data-rm="${PLAN.indexOf(r)}">✕</button>` }], PLAN) : `<div class="empty">${L("لم تتم إضافة منتجات بعد", "No items yet")}</div>`;
    $$("[data-rm]", m).forEach(b => b.onclick = () => { PLAN.splice(+b.dataset.rm, 1); draw(); });
    const tot = new Map(), bal = balances(S().store_raw);
    PLAN.forEach(pl => { const f = formulasOf(pl.code).find(x => x.fno === pl.fno); if (!f) return; calcLines(f, pl.qty).filter(l => l.issue).forEach(l => { const r = tot.get(l.item) || { item: l.item, desc: l.desc, unit: l.unit, req: 0 }; r.req += l.req; tot.set(l.item, r); }); });
    rows = [...tot.values()].map(r => ({ ...r, bal: bal.get(r.item)?.bal || 0 })).map(r => ({ ...r, short: Math.max(0, r.req - r.bal) })).sort((a, b) => b.short - a.short || a.item.localeCompare(b.item));
    mountTable($("plRes"), cols, rows, { rowCls: r => r.short > 0 ? "bad" : "" });
  };
  $("plAdd").onclick = () => { const c = $("plP").value.trim(); if (!Store.get("products", c)) return toast(L("اختر منتجاً صحيحاً", "Pick a valid product")); const q = num($("plQ").value); if (!(q > 0)) return toast(L("أدخل الكمية", "Enter qty")); const pp = Store.get("products", c); PLAN.push(isLiqP(pp) ? { code: c, fno: +$("plF").value || 1, qty: round(kgOfLEntry(pp, q), 3), l: q } : { code: c, fno: +$("plF").value || 1, qty: q }); $("plP").value = ""; $("plQ").value = ""; draw(); };
  $("plClr").onclick = () => { PLAN = []; draw(); };
  draw();
  wireExport(m, "plan", () => ({ title: L("احتياج الخامات لخطة الإنتاج", "Plan material requirement"), sub: PLAN.map(p => `${p.code}×${fmt(p.qty)}`).join(" • "), file: "Requirement", cols: cols.map(c => ({ ...c, f: null })), rows }));
};

/* ============================ التشغيلات النمطية (المتكامل) ============================ */
function runOf(f) {
  const s = S(), p = Store.get("products", f.product) || {}, isL = p.unit === "LITER";
  return {
    run_code: f.run_code || f.cost_code || (f.product + String.fromCharCode(64 + (f.fno || 1))), list_no: f.list_no ?? String(f.product).slice(0, 3), run_qty: f.run_qty ?? s.run_qty,
    unit_code: f.unit_code ?? (isL ? s.unit_l_code : s.unit_kg_code), unit_name: f.unit_name ?? (isL ? s.unit_l_name : s.unit_kg_name),
    stages: f.stages ?? s.stages, stage_code: f.stage_code ?? s.stage_code, stage_name: f.stage_name ?? s.stage_name, op_code: f.op_code ?? s.op_code, op_name: f.op_name ?? s.op_name,
    branch: `${s.branch_code} ${s.branch_name}`, party: `${s.party_code} ${s.party_name}`, wo: `${s.wo_code} ${s.wo_name}`
  };
}
function erpCard(f) {
  const r = runOf(f), p = Store.get("products", f.product) || {}, s = S();
  const fld = (t, v, y) => `<div class="ef"><b>${t}</b><span class="ev ${y ? "y" : ""}">${esc(v)}</span></div>`;
  return `<div class="erp"><div class="eh"><span>${L("بيانات التشغيلة النمطية", "Standard run data")}</span><span dir="ltr">${esc(f.product)} • F${f.fno}</span></div>
    <div class="eg">
      ${fld(L("الكود الإضافي", "Extra code"), p.add_code || "—", 1)}${fld(L("المنتج النهائي", "Final product"), f.product, 1)}${fld(L("الاسم", "Name"), p.name || "")}
      ${fld(L("كود التشغيلة", "Run code"), r.run_code, 1)}${fld(L("رقم القائمة", "List no"), r.list_no)}
      ${fld(L("الوحدة", "Unit"), `${r.unit_code} ${r.unit_name}`)}${fld(L("كمية الإنتاج", "Run qty"), fmt(r.run_qty))}
      ${fld(L("كود الفرع", "Branch"), r.branch)}${fld(L("عدد المراحل", "Stages"), r.stages)}
      ${fld(L("الجهة المقابلة", "Counterparty"), r.party)}${fld(L("مميز أمر الشغل", "WO flag"), r.wo)}
      ${fld(L("كود المرحلة", "Stage"), `${r.stage_code} ${r.stage_name}`, 1)}${fld(L("مميز المرحلة", "Stage type"), s.stage_kind)}
      ${fld(L("كود العملية", "Operation"), `${r.op_code} ${r.op_name}`, 1)}${fld(L("مجموعة / عنصر التكلفة", "Cost group / element"), `${s.cost_group} ${s.cost_group_name} / ${s.cost_el} ${s.cost_el_name}`)}
      ${fld(L("وحدة التحميل", "Load unit"), `${s.load_unit} ${s.load_unit_name}`)}${fld(L("كود التكاليف", "Cost code"), f.cost_code || "")}
    </div>
    <div class="mt"><b>${L("الخامات المحملة على المراحل (لكل", "Materials per stage (per")} ${fmt(r.run_qty)})</b>
    <table style="margin-top:6px"><thead><tr><th>${L("الصنف", "Item")}</th><th>${L("الاسم", "Name")}</th><th class="n">${L("الكمية", "Qty")}</th><th>${L("الوحدة", "Unit")}</th></tr></thead><tbody>${(f.lines || []).map(l => `<tr><td><code>${esc(l.item)}</code></td><td dir="ltr">${esc(l.desc)}</td><td class="n">${fmt(num(l.qty) * num(r.run_qty) / 1000, 3)}</td><td>${esc(l.unit)}</td></tr>`).join("")}</tbody></table></div></div>`;
}
function erpDocHtml(fs) {
  return docHtml(L("بطاقات التشغيلة النمطية — للإدخال في المتكامل", "Standard run cards — for ERP entry"), fs.map((f, i) => `<div style="${i ? "page-break-before:always;" : ""}">${erpCard(f)}</div>`).join(""));
}
VIEW_FN["prod/runs"] = (m) => {
  let q = "", g = "";
  m.innerHTML = `<div class="card"><h2>🧾 ${L("قائمة التشغيلات النمطية لكل فورمة (للإدخال في المتكامل)", "Standard runs per formula (ERP entry)")} <span class="act"><button class="btn sm ghost" id="rnCards">🖨️ ${L("طباعة بطاقات المعروض", "Print shown cards")}</button>${exportBar("runs")}</span></h2>
    <div class="toolbar"><input type="search" class="grow" id="rnQ" placeholder="${L("بحث بالكود أو الاسم أو كود التشغيلة…", "Search…")}"><select id="rnG"><option value="">${L("كل المجموعات", "All groups")}</option>${GROUPS.map(x => `<option>${x}</option>`).join("")}</select></div>
    <div id="rnList"></div><p class="note">${L("القيم الافتراضية (الوحدة، المرحلة، العملية، الفرع…) تُضبط من الإدارة ← الإعدادات، ويمكن تعديل أي فورمة بالضغط عليها.", "Defaults are set in Admin → Settings; click a row to edit.")}</p></div>`;
  const cols = [{ k: "grp", t: L("المجموعة", "Group"), f: r => `<span class="tag ${r.grp}">${esc(r.grp)}</span>` }, { k: "product", t: L("كود المنتج", "Product"), f: r => `<code>${esc(r.product)}</code>` }, { k: "pname", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.pname)}</span>` }, { k: "fno", t: L("فورمة", "F"), c: 1 }, { k: "run_code", t: L("كود التشغيلة", "Run code"), f: r => `<code>${esc(r.run_code)}</code>` }, { k: "list_no", t: L("رقم القائمة", "List") }, { k: "run_qty", t: L("الكمية", "Qty"), n: 1, d: 0 }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "stage", t: L("المرحلة", "Stage") }, { k: "op", t: L("العملية", "Operation") }, { k: "lines", t: L("أصناف", "Items"), n: 1, d: 0 }];
  let rows = [];
  const draw = () => {
    rows = Store.list("formulas").map(f => { const p = Store.get("products", f.product) || {}; const r = runOf(f); return { f, grp: p.grp || "", product: f.product, pname: p.name || "", fno: f.fno, run_code: r.run_code, list_no: r.list_no, run_qty: r.run_qty, unit: `${r.unit_code} ${r.unit_name}`, stage: `${r.stage_code} ${r.stage_name}`, op: `${r.op_code} ${r.op_name}`, lines: (f.lines || []).length }; })
      .filter(r => (!g || r.grp === g) && searchMatch(q, r.product, r.pname, r.run_code, addCodeOf(r.product)))
      .sort((a, b) => GROUPS.indexOf(a.grp) - GROUPS.indexOf(b.grp) || a.product.localeCompare(b.product) || a.fno - b.fno);
    mountTable($("rnList"), cols, rows, { click: r => runDlg(r.f) });
  };
  $("rnQ").oninput = debounce(() => { q = $("rnQ").value.trim(); draw(); }); $("rnG").onchange = () => { g = $("rnG").value; draw(); };
  $("rnCards").onclick = () => printDoc(withDoc(() => erpDocHtml(rows.map(r => r.f))));
  draw();
  wireExport(m, "runs", () => ({ title: L("قائمة التشغيلات النمطية", "Standard runs list"), file: "Standard_Runs", cols: cols.map(c => ({ ...c, f: null })), rows }));
};
function runDlg(f) {
  const r = runOf(f), ed = can("m.edit") || can("m.direct");
  const b = openDlg(`🧾 ${f.product} • ${L("فورمة", "Formula")} ${f.fno}`, `${erpCard(f)}
    ${ed ? `<h3 style="color:var(--navy)">${L("تعديل بيانات التشغيلة لهذه الفورمة", "Edit run data for this formula")}</h3><div class="form f3">
      ${[["run_code", L("كود التشغيلة", "Run code")], ["list_no", L("رقم القائمة", "List no")], ["run_qty", L("كمية الإنتاج", "Run qty")], ["unit_code", L("كود الوحدة", "Unit code")], ["unit_name", L("اسم الوحدة", "Unit name")], ["stages", L("عدد المراحل", "Stages")], ["stage_code", L("كود المرحلة", "Stage code")], ["stage_name", L("اسم المرحلة", "Stage name")], ["op_code", L("كود العملية", "Op code")], ["op_name", L("اسم العملية", "Op name")]].map(([k, t]) => `<div><label>${t}</label><input data-k="${k}" value="${esc(r[k])}"></div>`).join("")}</div>` : ""}
    <div class="foot">${can("x.export") ? `<button class="btn ghost" id="rdP">🖨️ ${L("طباعة", "Print")}</button><button class="btn ghost" id="rdF">📕 PDF</button>` : ""}${ed ? `<button class="btn green" id="rdS">💾 ${L("حفظ", "Save")}</button>` : ""}</div>`, "mid");
  if ($("rdP")) $("rdP").onclick = () => printDoc(withDoc(() => erpDocHtml([f])));
  if ($("rdF")) $("rdF").onclick = () => savePdf(withDoc(() => erpDocHtml([f])), `Run_${f.product}_F${f.fno}`);
  if ($("rdS")) $("rdS").onclick = async () => {
    const n = { ...f, lines: (f.lines || []).map(l => ({ ...l })) };
    $$("input[data-k]", b).forEach(i => n[i.dataset.k] = ["run_qty", "stages"].includes(i.dataset.k) ? num(i.value) : i.value.trim());
    if (await saveMaster("formulas", n, f, `${L("بيانات التشغيلة", "Run data")} ${f.product} F${f.fno}`)) { closeDlg(); route(true); }
  };
}
