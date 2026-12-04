"use strict";
/* =====================================================================
   حد الطلب (الحد الأدنى) لكل صنف + الأصناف المطلوبة + طلبات الشراء
   - min_qty  : الحد الأدنى للطلب (يحدده المدير) — بوحدة الموقع (كجم للمنتجات والخامات، حبة لمواد التعبئة)
   - reorder_qty : كمية الطلب المعتادة (اختياري)
   سجل purchase: {id, no, date, kind: raw|fg, status, lines:[{item,name,unit,bal,min,qty,note}], notes, created_by…}
   ===================================================================== */
const canMin = () => isAdmin() || can("m.direct") || can("s.min");
const canPR = () => isAdmin() || can("s.purchase");
const PR_ST = () => [["draft", L("مسودة", "Draft"), "📝"], ["sent", L("مرسل للمشتريات", "Sent to purchasing"), "📨"], ["approved", L("معتمد", "Approved"), "✅"], ["ordered", L("تم الطلب من المورد", "Ordered"), "🚚"], ["received", L("تم الاستلام", "Received"), "📦"], ["cancelled", L("ملغي", "Cancelled"), "⛔"]];
const prStName = s => (PR_ST().find(x => x[0] === s) || [])[1] || s;
const prStTag = s => `<span class="tag pr-${s}">${(PR_ST().find(x => x[0] === s) || [])[2] || ""} ${esc(prStName(s))}</span>`;

// متوسط الاستهلاك الشهري للخامة (صرف الإنتاج آخر 90 يوماً)
function monthlyUse(store) {
  const from = addDays(today(), -90), m = new Map();
  Store.list("moves").filter(x => String(x.store) === String(store) && x.kind === "prod_issue" && x.date >= from).forEach(x => m.set(x.item, (m.get(x.item) || 0) - num(x.qty)));
  m.forEach((v, k) => m.set(k, v / 3));
  return m;
}
// صفوف الأصناف مع الرصيد والحد والحالة
function reorderRows(kind) {
  const s = S(), store = kind === "fg" ? s.store_fg : s.store_raw;
  const bal = balances(store), use = monthlyUse(store);
  const base = kind === "fg"
    ? productsSorted().filter(p => String(p.store || s.store_fg) === String(store)).map(p => ({ tbl: "products", item: p.code, name: p.name, grp: p.grp, unit: "K.G", pack: p.pack, pack_kg: p.pack_kg, min_qty: num(p.min_qty), reorder_qty: num(p.reorder_qty), add_code: p.add_code || "" }))
    : Store.list("materials").map(x => ({ tbl: "materials", item: x.code, name: x.name, typ: x.typ, unit: x.unit, min_qty: num(x.min_qty), reorder_qty: num(x.reorder_qty), add_code: addCodeOf(x.code) })).sort((a, b) => String(a.item).localeCompare(String(b.item)));
  return base.map(r => {
    const b = num(bal.get(r.item)?.bal), u = use.get(r.item) || 0;
    const st = r.min_qty <= 0 ? "none" : b <= 0 ? "out" : b < r.min_qty ? "low" : b < r.min_qty * 1.25 ? "near" : "ok";
    const need = r.min_qty > 0 && b < r.min_qty ? Math.max(r.reorder_qty || 0, r.min_qty - b) : 0;
    return { ...r, store, bal: b, use: u, days: u > 0 ? b / u * 30 : null, st, need, packs: r.pack_kg ? b / r.pack_kg : null };
  });
}
const RO_ST = () => ({ out: [L("نفد", "Out"), "bad", "⛔"], low: [L("تحت الحد", "Below min"), "warn", "⚠️"], near: [L("قريب من الحد", "Near min"), "near", "🟡"], ok: [L("سليم", "OK"), "ok", "✅"], none: [L("بدون حد", "No min"), "", "—"] });
const roTag = st => { const x = RO_ST()[st]; return `<span class="tag ro-${st}">${x[2]} ${esc(x[0])}</span>`; };
const RF = { fg: { f: "need", q: "" }, raw: { f: "need", q: "" } };

function reorderView(m, kind) {
  VIEW_LIVE = false;
  const F = RF[kind], isFg = kind === "fg";
  const all = reorderRows(kind);
  const cnt = k => k === "all" ? all.length : k === "need" ? all.filter(r => ["out", "low"].includes(r.st)).length : all.filter(r => r.st === k).length;
  const chips = [["need", "🛒 " + L("المطلوب طلبه", "To order")], ["near", "🟡 " + L("قريب من الحد", "Near min")], ["none", L("بدون حد", "No min")], ["all", L("الكل", "All")]];
  const s = erpSync();
  m.innerHTML = `<div class="card"><h2>📉 ${isFg ? L("حد الطلب للمنتج التام", "Finished goods reorder levels") : L("حد الطلب للخامات ومواد التعبئة", "Raw & packing reorder levels")} <span class="act">${!isFg && canPR() ? `<button class="btn sm green" id="roPR">🛒 ${L("إنشاء طلب شراء للمحدد", "Purchase request for selected")}</button>` : ""}${isFg && can("o.new") ? `<button class="btn sm green" id="roPO">🏭 ${L("إنشاء طلب إنتاج للمحدد", "Production request for selected")}</button>` : ""}${isFg && can("p.edit") ? `<button class="btn sm" id="roPlan">🗓️ ${L("إضافة المحدد لخطة الإنتاج", "Add selected to plan")}</button>` : ""}${canMin() ? `<button class="btn sm" id="roSave" disabled>💾 ${L("حفظ الحدود", "Save levels")}</button>` : ""}${exportBar("ro" + kind)}</span></h2>
    ${erpSyncBanner(isFg ? S().store_fg : S().store_raw)}
    <div class="kpis">
      <div class="kpi k3"><div class="l">${L("نفد رصيده", "Out of stock")}</div><div class="v">${cnt("out")}</div></div>
      <div class="kpi k1"><div class="l">${L("تحت الحد الأدنى", "Below minimum")}</div><div class="v">${cnt("low")}</div></div>
      <div class="kpi k5"><div class="l">${L("قريب من الحد", "Near minimum")}</div><div class="v">${cnt("near")}</div></div>
      <div class="kpi k4"><div class="l">${L("سليم", "OK")}</div><div class="v">${cnt("ok")}</div></div>
      <div class="kpi"><div class="l">${L("بدون حد محدد", "No minimum set")}</div><div class="v">${cnt("none")}</div></div>
    </div>
    <div class="chips mt" id="roCh">${chips.map(c => `<button class="chip ${F.f === c[0] ? "on" : ""}" data-f="${c[0]}">${esc(c[1])}<span class="n">${cnt(c[0])}</span></button>`).join("")}</div>
    <div class="toolbar mt"><input type="search" class="grow" id="roQ" placeholder="${L("بحث بالكود أو الاسم أو الكود الإضافي…", "Search…")}" value="${esc(F.q)}">${isFg ? `<select id="roG"><option value="">${L("كل المجموعات", "All groups")}</option>${GROUPS.map(g => `<option ${F.g === g ? "selected" : ""}>${g}</option>`).join("")}</select>` : `<select id="roG"><option value="">${L("كل الأنواع", "All types")}</option><option value="raw" ${F.g === "raw" ? "selected" : ""}>${esc(typName("raw"))}</option><option value="pack" ${F.g === "pack" ? "selected" : ""}>${esc(typName("pack"))}</option></select>`}<label><input type="checkbox" id="roAll"> ${L("تحديد الكل", "Select all")}</label></div>
    <div id="roT"></div>
    <p class="note">${L("الحد الأدنى بوحدة الموقع: كجم للمنتجات والخامات، وحبة لمواد التعبئة. الكمية المقترحة = الحد الأدنى − الرصيد، أو «كمية الطلب المعتادة» إن كانت أكبر.", "Minimum in site units (kg; pcs for packing). Suggested = min − balance, or the usual order qty if larger.")}${isFg ? "" : " " + L("الاستهلاك الشهري = متوسط صرف الإنتاج آخر 3 شهور.", "Monthly use = average production issue over the last 3 months.")}</p></div>`;
  const edits = new Map();
  let rows = [];
  const cols = [
    { k: "sel", t: "", f: r => `<input type="checkbox" data-sel="${esc(r.item)}" ${r.need ? "checked" : ""}>`, noX: 1 },
    { k: "item", t: L("الكود", "Code"), f: r => `<code>${esc(r.item)}</code>` }, { k: "add_code", t: L("الكود الإضافي", "Extra code") },
    { k: "name", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.name)}</span>` },
    isFg ? { k: "grp", t: L("المجموعة", "Group") } : { k: "typ", t: L("النوع", "Type"), f: r => esc(typName(r.typ)), x: r => typName(r.typ) },
    { k: "unit", t: L("الوحدة", "Unit") },
    { k: "bal", t: L("الرصيد", "Balance"), n: 1, d: 2, f: r => `<b>${fmt(r.bal, 2)}</b>${r.packs != null ? `<br><small>${fmt(r.packs, 1)} ${esc(r.pack || "")}</small>` : ""}` },
    ...(isFg ? [] : [{ k: "use", t: L("استهلاك شهري", "Monthly use"), n: 1, d: 1 }, { k: "days", t: L("يكفي (يوم)", "Cover (days)"), n: 1, d: 0 }]),
    { k: "min_qty", t: L("الحد الأدنى", "Minimum"), n: 1, d: 2, f: r => canMin() ? `<input class="q mini" type="number" min="0" step="any" data-min="${esc(r.item)}" value="${r.min_qty || ""}">` : fmt(r.min_qty, 2) },
    { k: "reorder_qty", t: L("كمية الطلب المعتادة", "Usual order qty"), n: 1, d: 2, f: r => canMin() ? `<input class="q mini" type="number" min="0" step="any" data-rq="${esc(r.item)}" value="${r.reorder_qty || ""}">` : fmt(r.reorder_qty, 2) },
    { k: "need", t: L("الكمية المقترحة", "Suggested"), n: 1, d: 2, f: r => r.need ? `<b style="color:var(--red)">${fmt(r.need, 2)}</b>` : "—" },
    { k: "st", t: L("الحالة", "Status"), f: r => roTag(r.st), x: r => RO_ST()[r.st][0] }
  ];
  const draw = () => {
    rows = all.filter(r => (!F.g || (isFg ? r.grp === F.g : r.typ === F.g)) && (F.f === "all" || (F.f === "need" ? ["out", "low"].includes(r.st) : r.st === F.f)) && searchMatch(F.q, r.item, r.name, r.add_code))
      .sort((a, b) => ({ out: 0, low: 1, near: 2, ok: 3, none: 4 }[a.st] - { out: 0, low: 1, near: 2, ok: 3, none: 4 }[b.st]) || String(a.item).localeCompare(String(b.item)));
    mountTable($("roT"), cols, rows, { rowCls: r => r.st === "out" ? "bad" : r.st === "low" ? "warn" : "", empty: F.f === "need" ? `✓ ${L("لا توجد أصناف تحت الحد الأدنى", "Nothing below minimum")}` : L("لا توجد أصناف", "No items") });
    $$("[data-min],[data-rq]", m).forEach(inp => inp.oninput = () => { const it = inp.dataset.min || inp.dataset.rq; const e = edits.get(it) || {}; e[inp.dataset.min ? "min_qty" : "reorder_qty"] = num(inp.value); edits.set(it, e); if ($("roSave")) { $("roSave").disabled = false; $("roSave").textContent = `💾 ${L("حفظ الحدود", "Save levels")} (${edits.size})`; } });
  };
  draw();
  $$("#roCh .chip").forEach(c => c.onclick = () => { F.f = c.dataset.f; reorderView(m, kind); });
  $("roQ").oninput = debounce(() => { F.q = $("roQ").value.trim(); draw(); });
  $("roG").onchange = () => { F.g = $("roG").value; draw(); };
  $("roAll").onchange = () => $$("[data-sel]", m).forEach(x => x.checked = $("roAll").checked);
  const selected = () => $$("[data-sel]:checked", m).map(x => rows.find(r => r.item === x.dataset.sel)).filter(Boolean);
  if ($("roSave")) $("roSave").onclick = async () => {
    const recs = [];
    edits.forEach((e, it) => { const r = all.find(x => x.item === it); const o = Store.get(r.tbl, it); if (o) recs.push([r.tbl, { ...o, ...e }]); });
    for (const t of ["products", "materials"]) { const list = recs.filter(x => x[0] === t).map(x => x[1]); if (list.length) await Store.putMany(t, list); }
    await Store.log("update", isFg ? "products" : "materials", "min_qty", `${L("تعديل حد الطلب", "Reorder levels changed")}: ${[...edits.keys()].join(", ")}`);
    toast(`✓ ${L("تم حفظ الحدود", "Levels saved")} (${edits.size})`); reorderView(m, kind);
  };
  if ($("roPR")) $("roPR").onclick = () => { const sel = selected(); if (!sel.length) return toast(L("حدد صنفاً واحداً على الأقل", "Select at least one item")); editPR(null, kind, sel); };
  // طلب إنتاج = أمر إنتاج «مسودة» لكل منتج بالكمية المقترحة والفورمة الافتراضية، ويمر على مراحل الاعتماد
  if ($("roPO")) $("roPO").onclick = async () => {
    const sel = selected().filter(r => r.need > 0 || r.reorder_qty > 0); if (!sel.length) return toast(L("حدد منتجات تحت الحد", "Select items below minimum"));
    const noF = sel.filter(r => !formulasOf(r.item).length);
    if (noF.length) return toast(`${L("لا توجد فورمة للمنتج", "No formula for")}: ${noF.map(r => r.item).join(", ")}`, 5000);
    if (!await ask(L(`إنشاء ${sel.length} طلب إنتاج (أمر إنتاج مسودة) بالكميات المقترحة؟ ستمر على مراحل الاعتماد.`, `Create ${sel.length} production request(s) as draft orders?`))) return;
    const s = S(), made = [];
    for (const r of sel) {
      const p = Store.get("products", r.item), f = formulasOf(r.item).find(x => x.is_default) || formulasOf(r.item)[0];
      const qty = round(r.need || r.reorder_qty, 0), yr = today().slice(0, 4), n = await Store.next("order-" + yr), no = `${s.order_prefix}-${yr}-${pad(n, 4)}`, run = f.run_code || f.cost_code || p.code;
      const batch = s.batch_pattern.replace("{RUN}", run).replace("{YY}", yr.slice(2)).replace("{YYYY}", yr).replace("{MM}", today().slice(5, 7)).replace("{SEQ}", pad(n, 3)).replace("{CODE}", p.code);
      made.push({ id: no, no, seq: n, status: "draft", source: "reorder", date: today(), product: p.code, pname: p.name, grp: p.grp, fno: f.fno, formula_id: f.id, formula_name: f.name, run_code: run, list_no: f.list_no || "", qty, liters: round(litersOf(p, qty), 1), packs: round(packsOf(p, qty), 2), pack: p.pack, unit: p.unit, batch, notes: L("طلب إنتاج من تقرير حد الطلب", "Production request from reorder report") + ` (${L("الرصيد", "bal")} ${fmt(r.bal)} / ${L("الحد", "min")} ${fmt(r.min_qty)})`, lines: calcLines(f, qty), appr: [], history: [{ st: "draft", at: nowIso(), by: me.full_name, note: L("طلب إنتاج — تحت الحد الأدنى", "Production request — below minimum") }], created_at: nowIso(), created_by: me.email, created_by_name: me.full_name });
    }
    await Store.putMany("orders", made);
    await Store.log("create", "orders", made.map(o => o.no).join(", "), L("طلبات إنتاج من حد الطلب", "Production requests from reorder"));
    toast(`✓ ${L("تم إنشاء طلبات الإنتاج", "Production requests created")}: ${made.map(o => o.no).join("، ")}`, 5000);
    OF.st = "draft"; go("prod", "orders");
  };
  if ($("roPlan")) $("roPlan").onclick = async () => {
    const sel = selected().filter(r => r.need > 0); if (!sel.length) return toast(L("حدد منتجات تحت الحد", "Select items below minimum"));
    const d = await askText(L("تاريخ الإنتاج في الخطة (YYYY-MM-DD):", "Plan date (YYYY-MM-DD):"), today()); if (d === null) return;
    await Store.putMany("plans", sel.map(r => ({ id: uid(), date: d.trim() || today(), kind: "prod", product: r.item, fno: (formulasOf(r.item).find(f => f.is_default) || formulasOf(r.item)[0] || {}).fno || 1, qty: round(r.need, 0), title: "", assignee: "", line: "", status: "planned", order_no: "", notes: L("من تقرير حد الطلب", "From reorder report"), created_by: me.email, created_by_name: me.full_name, created_at: nowIso() })));
    await Store.log("create", "plans", d, `${L("من حد الطلب", "From reorder")}: ${sel.map(r => r.item).join(", ")}`);
    toast(`✓ ${L("أضيف للخطة", "Added to plan")}: ${sel.length}`);
  };
  wireExport(m, "ro" + kind, () => ({ title: isFg ? L("المنتجات المطلوب إنتاجها (تحت حد الطلب)", "Finished goods to produce (below minimum)") : L("الخامات ومواد التعبئة المطلوبة (تحت حد الطلب)", "Raw & packing to order (below minimum)"), sub: L("حتى تاريخ", "As of") + " " + today(), file: isFg ? "Reorder_FG" : "Reorder_Raw", cols: cols.filter(c => !c.noX).map(c => ({ ...c, f: null })), rows }));
}
VIEW_FN["fg/reorder"] = m => reorderView(m, "fg");
VIEW_FN["raw/reorder"] = m => reorderView(m, "raw");

/* ============================ طلبات الشراء ============================ */
const PF = { st: "open", q: "", k: "", from: "", to: "", late: false };
VIEW_FN["raw/purchase"] = (m) => {
  const P = Store.list("purchase");
  const chips = [["open", L("المفتوحة", "Open")], ["all", L("الكل", "All")], ...PR_ST().map(s => [s[0], s[2] + " " + s[1]])];
  const isOpen = p => !["received", "cancelled"].includes(p.status);
  const cnt = k => k === "all" ? P.length : k === "open" ? P.filter(isOpen).length : P.filter(p => p.status === k).length;
  m.innerHTML = `<div class="card"><h2>🛒 ${L("طلبات الشراء", "Purchase requests")} <span class="act">${canPR() ? `<button class="btn sm green" id="prNew">➕ ${L("طلب جديد", "New request")}</button><button class="btn sm" onclick="go('raw','reorder')">📉 ${L("من الأصناف تحت الحد", "From items below min")}</button>` : ""}${exportBar("pr")}</span></h2>
    <div class="chips" id="prCh">${chips.map(c => `<button class="chip ${PF.st === c[0] ? "on" : ""}" data-st="${c[0]}">${esc(c[1])}<span class="n">${cnt(c[0])}</span></button>`).join("")}</div>
    <div class="toolbar mt"><input type="search" class="grow" id="prQ" placeholder="${L("بحث برقم الطلب أو الصنف…", "Search…")}" value="${esc(PF.q)}">
      <select id="prK"><option value="">${L("كل الأنواع", "All types")}</option><option value="raw" ${PF.k === "raw" ? "selected" : ""}>${L("خامات وتعبئة", "Raw & packing")}</option><option value="fg" ${PF.k === "fg" ? "selected" : ""}>${L("منتج تام", "Finished goods")}</option></select>
      <label>${L("من", "From")} <input type="date" id="prF" value="${esc(PF.from || "")}"></label><label>${L("إلى", "To")} <input type="date" id="prTo" value="${esc(PF.to || "")}"></label>
      <label><input type="checkbox" id="prLate" ${PF.late ? "checked" : ""}> ${L("متأخرة عن «مطلوب قبل»", "Past needed-by")}</label></div><div id="prT"></div></div>`;
  const cols = [{ k: "no", t: L("رقم الطلب", "No"), f: r => `<code>${esc(r.no)}</code>` }, { k: "date", t: L("التاريخ", "Date") }, { k: "kindN", t: L("النوع", "Type") }, { k: "n", t: L("عدد الأصناف", "Items"), n: 1, d: 0 }, { k: "items", t: L("الأصناف", "Items list") }, { k: "by", t: L("بواسطة", "By") }, { k: "stN", t: L("الحالة", "Status"), f: r => prStTag(r.status) }];
  let rows = [];
  const draw = () => {
    rows = P.filter(p => PF.st === "all" || (PF.st === "open" ? isOpen(p) : p.status === PF.st)).filter(p => (!PF.k || (p.kind || "raw") === PF.k) && (!PF.from || p.date >= PF.from) && (!PF.to || p.date <= PF.to) && (!PF.late || (isOpen(p) && p.needed_by && p.needed_by < today()))).filter(p => searchMatch(PF.q, p.no, ...(p.lines || []).map(l => l.item + " " + l.name)))
      .sort((a, b) => String(b.no).localeCompare(String(a.no))).map(p => ({ ...p, kindN: p.kind === "fg" ? L("منتج تام", "Finished goods") : L("خامات وتعبئة", "Raw & packing"), n: (p.lines || []).length, items: (p.lines || []).slice(0, 4).map(l => l.item).join("، ") + ((p.lines || []).length > 4 ? "…" : ""), by: p.created_by_name || "", stN: prStName(p.status) }));
    mountTable($("prT"), cols, rows, { click: r => showPR(r.id), empty: L("لا توجد طلبات شراء", "No purchase requests") });
  };
  draw();
  $$("#prCh .chip").forEach(c => c.onclick = () => { PF.st = c.dataset.st; route(true); });
  $("prQ").oninput = debounce(() => { PF.q = $("prQ").value.trim(); draw(); });
  $("prK").onchange = () => { PF.k = $("prK").value; draw(); }; $("prF").onchange = () => { PF.from = $("prF").value; draw(); }; $("prTo").onchange = () => { PF.to = $("prTo").value; draw(); }; $("prLate").onchange = () => { PF.late = $("prLate").checked; draw(); };
  if ($("prNew")) $("prNew").onclick = () => editPR(null, "raw", []);
  wireExport(m, "pr", () => ({ title: L("طلبات الشراء", "Purchase requests"), file: "Purchase_Requests", cols: cols.map(c => ({ ...c, f: null })), rows }));
};

function editPR(id, kind, pre) {
  const p0 = id ? Store.get("purchase", id) : null;
  const p = p0 ? { ...p0, lines: (p0.lines || []).map(l => ({ ...l })) } : { id: null, date: today(), kind, status: "draft", notes: "", needed_by: addDays(today(), 7), lines: pre.map(r => ({ item: r.item, name: r.name, unit: r.unit, bal: round(r.bal, 3), min: r.min_qty, qty: round(r.need || r.reorder_qty || r.min_qty || 0, 3), note: "" })) };
  const b = openDlg(p0 ? `🛒 ${p.no}` : `➕ ${L("طلب شراء جديد", "New purchase request")}`, `<div class="form">
      <div><label>${L("التاريخ", "Date")}</label><input type="date" id="erD" value="${esc(p.date)}"></div>
      <div><label>${L("مطلوب قبل", "Needed by")}</label><input type="date" id="erN" value="${esc(p.needed_by || "")}"></div>
      <div class="full"><label>${L("ملاحظات", "Notes")}</label><input id="erNo" value="${esc(p.notes || "")}"></div></div>
    <div class="tw mt"><table class="lines"><thead><tr><th>${L("الصنف", "Item")}</th><th class="n">${L("الرصيد", "Balance")}</th><th class="n">${L("الحد الأدنى", "Min")}</th><th>${L("الكمية المطلوبة", "Qty requested")}</th><th>${L("الوحدة", "Unit")}</th><th>${L("ملاحظة", "Note")}</th><th></th></tr></thead><tbody id="erL"></tbody></table></div>
    <div class="mt"><div><input id="erAdd" class="ipk-in" placeholder="➕ ${L("اكتب كود الصنف أو الكود الإضافي أو جزء من الاسم ثم Enter…", "Type item code, extra code or name, then Enter…")}"></div></div>
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn" id="erSv">💾 ${L("حفظ", "Save")}</button><button class="btn green" id="erSend">📨 ${L("حفظ وإرسال للمشتريات", "Save & send")}</button></div>`, "wide", "dlg2");
  const drawL = () => {
    $("erL").innerHTML = p.lines.map((l, i) => `<tr><td><code>${esc(l.item)}</code> <small dir="ltr">${esc(l.name)}</small></td><td class="n">${fmt(l.bal, 2)}</td><td class="n">${fmt(l.min, 2)}</td><td><input class="q" type="number" min="0" step="any" data-q="${i}" value="${l.qty}"></td><td>${esc(l.unit)}</td><td><input data-n="${i}" value="${esc(l.note || "")}"></td><td><button class="btn xs red" data-x="${i}">✕</button></td></tr>`).join("") || `<tr><td colspan="7" class="note">${L("أضف أصنافاً", "Add items")}</td></tr>`;
    $$("[data-q]", b).forEach(x => x.oninput = () => p.lines[+x.dataset.q].qty = num(x.value));
    $$("[data-n]", b).forEach(x => x.oninput = () => p.lines[+x.dataset.n].note = x.value);
    $$("[data-x]", b).forEach(x => x.onclick = () => { p.lines.splice(+x.dataset.x, 1); drawL(); });
  };
  drawL();
  itemPicker($("erAdd"), allItemsForPick(), it => {
    const c = it.code;
    if (p.lines.some(l => l.item === c)) { toast(L("الصنف موجود", "Already added")); const q = b.querySelector(`[data-q="${p.lines.findIndex(l => l.item === c)}"]`); if (q) q.focus(); return; }
    const isP = !Store.get("materials", c) && Store.get("products", c);
    const st = isP ? S().store_fg : S().store_raw, mt = isP ? Store.get("products", c) : Store.get("materials", c);
    p.lines.push({ item: c, name: mt.name, unit: isP ? "K.G" : mt.unit, bal: round(num(balances(st).get(c)?.bal), 3), min: num(mt.min_qty), qty: num(mt.reorder_qty) || 0, note: "" }); drawL();
    const q = b.querySelector(`[data-q="${p.lines.length - 1}"]`); if (q) { q.focus(); q.select(); }
  });
  // Enter في خانة الكمية يرجع لمربع البحث لإضافة الصنف التالي بسرعة
  b.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-q]")) { e.preventDefault(); $("erAdd").focus(); } });
  setTimeout(() => $("erAdd").focus(), 100);
  const save = async (send) => {
    p.lines = p.lines.filter(l => num(l.qty) > 0);
    if (!p.lines.length) { toast(L("أدخل كمية لصنف واحد على الأقل", "Enter a quantity")); return; }
    Object.assign(p, { date: $("erD").value || today(), needed_by: $("erN").value, notes: $("erNo").value.trim() });
    if (!p.id) { const yr = p.date.slice(0, 4); const n = await Store.next("pr-" + yr); Object.assign(p, { id: `PR-${yr}-${pad(n, 4)}`, no: `PR-${yr}-${pad(n, 4)}`, created_by: me.email, created_by_name: me.full_name, created_at: nowIso(), history: [{ st: "draft", at: nowIso(), by: me.full_name }] }); }
    if (send && p.status === "draft") { p.status = "sent"; p.history = [...(p.history || []), { st: "sent", at: nowIso(), by: me.full_name }]; }
    await Store.put("purchase", p);
    await Store.log(p0 ? "update" : "create", "purchase", p.no, `${p.lines.length} ${L("صنف", "items")} • ${prStName(p.status)}`);
    closeDlg("dlg2"); toast(`✓ ${p.no}`); if (location.hash !== "#raw/purchase") go("raw", "purchase"); else route(true); setTimeout(() => showPR(p.id), 200);
  };
  $("erSv").onclick = () => save(false); $("erSend").onclick = () => save(true);
}
function prDocHtml(p) {
  return docHtml(L("طلب شراء", "Purchase request"), `
    <div class="kv"><div><b>${L("رقم الطلب", "Request no")}</b>${esc(p.no)}</div><div><b>${L("التاريخ", "Date")}</b>${esc(p.date)}</div><div><b>${L("مطلوب قبل", "Needed by")}</b>${esc(p.needed_by || "")}</div>
      <div><b>${L("النوع", "Type")}</b>${p.kind === "fg" ? L("منتج تام", "Finished goods") : L("خامات ومواد تعبئة", "Raw & packing")}</div><div><b>${L("الحالة", "Status")}</b>${esc(prStName(p.status))}</div><div><b>${L("مقدم الطلب", "Requested by")}</b>${esc(p.created_by_name || "")}</div></div>
    <table><thead><tr><th>#</th><th>${L("كود الصنف", "Item")}</th><th>${L("الكود الإضافي", "Extra code")}</th><th>${L("اسم الصنف", "Description")}</th><th>${L("الرصيد الحالي", "On hand")}</th><th>${L("الحد الأدنى", "Minimum")}</th><th>${L("الكمية المطلوبة", "Qty requested")}</th><th>${L("الوحدة", "Unit")}</th><th>${L("ملاحظة", "Note")}</th></tr></thead>
    <tbody>${p.lines.map((l, i) => `<tr><td>${i + 1}</td><td style="direction:ltr">${esc(l.item)}</td><td>${esc(addCodeOf(l.item))}</td><td style="direction:ltr;text-align:start">${esc(l.name)}</td><td style="direction:ltr;text-align:end">${fmt(l.bal, 2)}</td><td style="direction:ltr;text-align:end">${fmt(l.min, 2)}</td><td style="direction:ltr;text-align:end;font-weight:800">${fmt(l.qty, 2)}</td><td>${esc(l.unit)}</td><td>${esc(l.note || "")}</td></tr>`).join("")}</tbody></table>
    ${p.notes ? `<h3>${L("ملاحظات", "Notes")}</h3><div style="font-size:12px">${esc(p.notes)}</div>` : ""}
    <div class="sig">${sigCell(L("مقدم الطلب", "Requested by"), p.created_by_name || "", p.created_by)}<div>${L("مدير الإنتاج", "Production manager")}</div>${p.approved_by ? sigCell(L("الاعتماد", "Approved by"), p.approved_by, emailByName(p.approved_by)) : `<div>${L("الاعتماد", "Approved by")}</div>`}<div>${L("المشتريات", "Purchasing")}</div></div>`, { no: p.no, sub: p.date });
}
function showPR(id) {
  const p = Store.get("purchase", id); if (!p) return;
  const nx = { draft: ["sent"], sent: ["approved", "draft"], approved: ["ordered"], ordered: ["received"] }[p.status] || [];
  const canAct = st => st === "approved" ? isAdmin() : canPR();
  const b = openDlg(`🛒 ${p.no}`, `<div class="row">${prStTag(p.status)} <span class="note">${esc(p.date)} • ${esc(p.created_by_name || "")}</span><span class="sp"></span>
      ${p.status === "draft" && canPR() ? `<button class="btn ghost sm" data-a="edit">✏️ ${L("تعديل", "Edit")}</button>` : ""}
      ${nx.filter(canAct).map(st => `<button class="btn sm ${st === "draft" ? "ghost" : "green"}" data-st="${st}">${(PR_ST().find(x => x[0] === st) || [])[2]} ${esc(st === "draft" ? L("إرجاع للتعديل", "Return to draft") : prStName(st))}</button>`).join("")}
      ${!["received", "cancelled"].includes(p.status) && canPR() ? `<button class="btn red sm" data-st="cancelled">⛔ ${L("إلغاء", "Cancel")}</button>` : ""}
      ${can("x.export") ? `<button class="btn ghost sm" data-a="pdf">📕 PDF</button><button class="btn ghost sm" data-a="xlsx">📗 Excel</button><button class="btn ghost sm" data-a="print">🖨️</button>` : ""}${can("x.whatsapp") ? `<button class="btn wa sm" data-a="wa">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}</div>
    <div id="spL" class="mt"></div>
    <details class="mt"><summary style="cursor:pointer;font-weight:800;color:var(--navy)">🕓 ${L("السجل", "History")}</summary>${(p.history || []).map(h => `<div class="sum">${prStTag(h.st)} ${esc(h.by || "")} • ${dt(h.at)} ${h.note ? "— " + esc(h.note) : ""}</div>`).join("")}</details>`, "wide");
  const cols = [{ k: "item", t: L("الكود", "Code"), f: r => `<code>${esc(r.item)}</code>` }, { k: "name", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, { k: "bal", t: L("الرصيد", "Balance"), n: 1, d: 2 }, { k: "min", t: L("الحد الأدنى", "Min"), n: 1, d: 2 }, { k: "qty", t: L("الكمية المطلوبة", "Qty requested"), n: 1, d: 2 }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "note", t: L("ملاحظة", "Note") }];
  mountTable($("spL"), cols, p.lines);
  $$("[data-st]", b).forEach(x => x.onclick = async () => {
    const st = x.dataset.st; let note = "";
    if (st === "cancelled" || st === "draft") { note = await askText(L("السبب:", "Reason:"), ""); if (note === null) return; }
    const n = { ...p, status: st, history: [...(p.history || []), { st, at: nowIso(), by: me.full_name, note }] };
    if (st === "approved") n.approved_by = me.full_name;
    await Store.put("purchase", n); await Store.log("stage", "purchase", p.no, `${prStName(p.status)} → ${prStName(st)}`);
    toast(`✓ ${p.no}: ${prStName(st)}`); route(true); showPR(p.id);
  });
  const file = p.no;
  $$("[data-a]", b).forEach(x => x.onclick = () => {
    const a = x.dataset.a;
    if (a === "edit") { closeDlg(); editPR(p.id); }
    else if (a === "pdf") savePdf(withDoc(() => prDocHtml(p)), file);
    else if (a === "print") printDoc(withDoc(() => prDocHtml(p)));
    else if (a === "xlsx") exportXlsx(file, cols.map(c => ({ ...c, f: null })), p.lines, `${L("طلب شراء", "Purchase request")} ${p.no}`);
    else if (a === "wa") sendWhatsApp(withDoc(() => prDocHtml(p)), file, withDoc(() => `${L("طلب شراء", "Purchase request")} ${p.no}\n${p.lines.map(l => `${l.item} ${l.name}: ${fmt(l.qty, 2)} ${l.unit}`).join("\n")}`), "");
  });
}
