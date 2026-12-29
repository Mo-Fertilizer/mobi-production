"use strict";
/* =====================================================================
   المنتج التام (11) + الخامات (12) + الفورمات + الأكواد الإضافية + الأرشيف
   ===================================================================== */
const editable = () => can("m.edit") || can("m.direct");

/* ============================ المنتجات ============================ */
const CF = { q: "", g: "", s: "", view: "cards" };
VIEW_FN["fg/catalog"] = (m) => {
  m.innerHTML = `<div class="card"><h2>📦 ${L("المنتجات والفورمات", "Products & formulas")} <span class="act">${editable() ? `<button class="btn sm green" onclick="editProduct()">🌱 ${L("منتج جديد بفورمته", "New product + formula")}</button>` : ""}<button class="btn sm ghost" id="cfV">${CF.view === "cards" ? "☰ " + L("جدول", "Table") : "▦ " + L("بطاقات", "Cards")}</button>${exportBar("cat")}</span></h2>
    <div class="toolbar"><input type="search" class="grow" id="cfQ" value="${esc(CF.q)}" placeholder="${L("بحث بالاسم أو الكود أو الكود الإضافي…", "Search name, code or extra code…")}">
    <div class="chips">${["", ...GROUPS].map(g => `<button class="chip ${CF.g === g ? "on" : ""}" data-g="${g}">${g || L("الكل", "All")}<span class="n">${g ? Store.list("products").filter(p => p.grp === g).length : Store.list("products").length}</span></button>`).join("")}</div>
    <select id="cfS"><option value="">${L("كل الحالات", "All")}</option>${[["bal", L("لها رصيد", "Has balance")], ["nobal", L("بدون رصيد", "No balance")], ["noadd", L("بدون كود إضافي", "No extra code")], ["multi", L("أكثر من فورمة", "Several formulas")], ["nof", L("بدون فورمة", "No formula")], ["off", L("غير نشط", "Inactive")]].map(([k, v]) => `<option value="${k}" ${CF.s === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></div>
    <div id="cfList"></div></div>`;
  const cols = [{ k: "grp", t: L("المجموعة", "Group"), f: r => `<span class="tag ${r.grp}">${esc(r.grp)}</span>` }, { k: "code", t: L("الكود", "Code"), f: r => `<code>${esc(r.code)}</code>` }, { k: "name", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, { k: "add_code", t: L("الكود الإضافي", "Extra code") }, { k: "pack", t: L("العبوة", "Pack") }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "nf", t: L("الفورمات", "Formulas"), n: 1, d: 0 }, { k: "store", t: L("المخزن", "Store"), c: 1 }, { k: "bal", t: L("الرصيد كجم", "Stock kg"), n: 1, d: 0 }];
  let rows = [];
  const draw = () => {
    const bal = new Map([...balances(S().store_fg), ...balances(S().store_raw)].filter(([k]) => Store.get("products", k)));
    const SF = { bal: r => r.bal > 0, nobal: r => !(r.bal > 0), noadd: r => !r.add_code, multi: r => r.nf > 1, nof: r => !r.nf, off: r => r.active === false };
    rows = productsSorted().filter(p => (!CF.g || p.grp === CF.g) && searchMatch(CF.q, p.code, p.name, p.add_code)).map(p => ({ ...p, nf: formulasOf(p.code).length, bal: bal.get(p.code)?.bal || 0 })).filter(r => !CF.s || SF[CF.s](r));
    if (CF.view === "table") { mountTable($("cfList"), cols, rows, { click: r => showProduct(r.code), rowCls: r => r.active === false ? "off" : "" }); return; }
    let h = "";
    GROUPS.forEach(g => {
      const list = rows.filter(r => r.grp === g); if (!list.length) return;
      h += `<div class="grp-h">${g === "Granular" ? "🟤" : g === "Liquid" ? "💧" : "🌱"} ${esc(grpName(g))} <span class="tag ${g}">${list.length}</span><span class="ln"></span></div><div class="pgrid">` +
        list.map(p => `<div class="pcard ${p.grp}" data-c="${esc(p.code)}" style="${p.active === false ? "opacity:.5" : ""}"><div class="meta"><code>${esc(p.code)}</code><span class="sp"></span>${p.add_code ? `<span class="tag">${esc(p.add_code)}</span>` : `<span class="tag red">${L("بدون كود إضافي", "No extra code")}</span>`}</div><div class="nm">${esc(p.name)}</div><div class="meta"><span>📦 ${esc(p.pack || "")}</span><span>• ${esc(p.unit)}</span><span>• ${p.nf} ${L("فورمة", "formula(s)")}</span>${p.bal ? `<span>• ${fmt(p.bal)} ${L("كجم", "kg")}</span>` : ""}</div></div>`).join("") + "</div>";
    });
    const other = rows.filter(r => !GROUPS.includes(r.grp));
    if (other.length) h += `<div class="grp-h">${L("أخرى", "Other")}</div><div class="pgrid">${other.map(p => `<div class="pcard" data-c="${esc(p.code)}"><code>${esc(p.code)}</code><div class="nm">${esc(p.name)}</div></div>`).join("")}</div>`;
    $("cfList").innerHTML = h || `<div class="empty">${L("لا توجد نتائج", "No results")}</div>`;
    $$(".pcard", $("cfList")).forEach(c => c.onclick = () => showProduct(c.dataset.c));
  };
  $("cfQ").oninput = debounce(() => { CF.q = $("cfQ").value.trim(); draw(); });
  $("cfS").onchange = () => { CF.s = $("cfS").value; draw(); };
  $$(".chip[data-g]", m).forEach(c => c.onclick = () => { CF.g = c.dataset.g; route(true); });
  $("cfV").onclick = () => { CF.view = CF.view === "cards" ? "table" : "cards"; route(true); };
  draw();
  wireExport(m, "cat", () => ({ title: L("دليل المنتجات", "Products catalog"), file: "Products", cols: cols.map(c => ({ ...c, f: null })), rows }));
};
function showProduct(code) {
  const p = Store.get("products", code); if (!p) return toast(L("المنتج غير موجود", "Not found"));
  const fs = formulasOf(code), bal = balances(p.store || S().store_fg).get(code)?.bal || 0;
  const ords = Store.list("orders").filter(o => o.product === code).sort((a, b) => String(b.no).localeCompare(String(a.no))).slice(0, 10);
  const b = openDlg(`${p.code} — ${p.name}`, `
    <div class="kpis"><div class="kpi k4"><div class="l">${L("المجموعة", "Group")}</div><div class="v" style="font-size:1.05rem">${esc(grpName(p.grp))}</div></div>
      <div class="kpi k1"><div class="l">${L("الكود الإضافي", "Extra code")}</div><div class="v">${esc(p.add_code || "—")}</div></div>
      <div class="kpi k2"><div class="l">${L("العبوة", "Pack")}</div><div class="v" style="font-size:1.05rem">${esc(p.pack || "")} ${p.pack_kg ? `<small>(${fmt(p.pack_kg)} ${L("كجم", "kg")})</small>` : ""}</div></div>
      <div class="kpi k5"><div class="l">${L("رصيد مخزن", "Stock in")} ${esc(p.store || S().store_fg)}</div><div class="v">${fmt(bal)} <small>${L("كجم", "kg")}</small></div></div></div>
    <div class="row mt">${can("o.new") ? `<button class="btn green sm" id="spNew">➕ ${L("أمر إنتاج لهذا المنتج", "New order for this product")}</button>` : ""}${editable() ? `<button class="btn sm" id="spF">🧪 ${L("إدارة الفورمات", "Manage formulas")}</button><button class="btn ghost sm" id="spE">✏️ ${L("تعديل بيانات المنتج", "Edit product")}</button>` : ""}<span class="sp"></span>${p.unit === "LITER" ? `<span class="tag blue">SG ${esc(p.sg || "")} • ${fmt(p.liters)} ${L("لتر لكل 1000 كجم", "L per 1000 kg")}</span>` : ""}${p.notes ? `<span class="tag amber">${esc(p.notes)}</span>` : ""}</div>
    ${fs.map(f => `<div class="card mt"><h2>🧪 ${L("فورمة", "Formula")} ${f.fno} — ${esc(f.name)} <span class="act"><span class="tag teal">${L("كود التشغيلة", "Run")}: ${esc(f.run_code || f.cost_code || "")}</span>${f.is_default ? `<span class="tag green">${L("الافتراضية", "Default")}</span>` : ""}<button class="btn xs ghost" data-run="${esc(f.id)}">🧾 ${L("بطاقة المتكامل", "ERP card")}</button></span></h2>
      ${tableHtml([{ k: "item", t: L("كود الصنف", "Item"), f: r => `<code>${esc(r.item)}</code>` }, { k: "desc", t: L("اسم الصنف", "Description"), f: r => `<span dir="ltr">${esc(r.desc)}</span>` }, { k: "qty", t: L("الكمية / 1000", "Qty / 1000"), n: 1, d: 3 }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "typ", t: L("النوع", "Type"), f: r => esc(typName(r.typ)) }], f.lines || [])}</div>`).join("") || `<div class="sum bad mt">${L("لا توجد فورمات", "No formulas")}</div>`}
    ${ords.length ? `<div class="card mt"><h2>🏭 ${L("آخر أوامر الإنتاج", "Recent orders")}</h2><div id="spO"></div></div>` : ""}`, "wide");
  if ($("spNew")) $("spNew").onclick = () => { closeDlg(); startNewOrder(code); };
  if ($("spF")) $("spF").onclick = () => editFormulas(code);
  if ($("spE")) $("spE").onclick = () => editProduct(code);
  $$("[data-run]", b).forEach(x => x.onclick = () => runDlg(Store.get("formulas", x.dataset.run)));
  if (ords.length) mountTable($("spO"), [{ k: "no", t: L("رقم الأمر", "No"), f: r => `<code>${esc(r.no)}</code>` }, { k: "date", t: L("التاريخ", "Date") }, { k: "fno", t: L("فورمة", "F"), c: 1 }, { k: "qty", t: L("الكمية", "Qty"), n: 1, d: 0 }, { k: "status", t: L("المرحلة", "Stage"), f: r => stageTag(r.status) }], ords, { click: r => showOrder(r.id), short: 1 });
}
function nextAddCode(grp) {
  const base = { Granular: 10000, Soluble: 11000, Liquid: 12000 }[grp] || 19000;
  const used = new Set([...Store.list("addcodes").map(a => a.add_code), ...Store.list("products").map(p => p.add_code)].filter(Boolean).map(String));
  for (let n = base + 1; n < base + 1000; n++) if (!used.has(String(n))) return String(n);
  return "";
}
function editProduct(code) {
  if (!editable()) return toast(L("لا تملك صلاحية التعديل", "No edit permission"));
  const p0 = code ? Store.get("products", code) : null;
  const p = p0 ? { ...p0 } : { code: "", name: "", grp: "Granular", pack: "25KG", unit: "K.G", pack_kg: 25, sg: null, liters: null, store: Number(S().store_fg), add_code: "", notes: "", active: true };
  const isNew = !p0;
  const b = openDlg(isNew ? `🌱 ${L("منتج جديد", "New product")}` : `✏️ ${p.code}`, `<div class="form f3">
    <div><label>${L("كود المنتج (كما في المتكامل)", "Product code (ERP)")}</label><input id="epCode" class="ltr" value="${esc(p.code)}"></div>
    <div class="w2"><label>${L("اسم المنتج", "Product name")}</label><input id="epName" class="ltr" value="${esc(p.name)}" placeholder="GRANULAR 20-20-20 / 25KG F.G"></div>
    <div><label>${L("المجموعة", "Group")}</label><select id="epGrp">${GROUPS.map(g => `<option ${p.grp === g ? "selected" : ""}>${g}</option>`).join("")}</select></div>
    <div><label>${L("وحدة المنتج", "Unit")}</label><select id="epUnit"><option ${p.unit === "K.G" ? "selected" : ""}>K.G</option><option ${p.unit === "LITER" ? "selected" : ""}>LITER</option></select></div>
    <div><label>${L("مخزن الاستلام", "Receiving store")}</label><select id="epStore"><option value="${esc(S().store_fg)}" ${String(p.store) === String(S().store_fg) ? "selected" : ""}>${esc(S().store_fg)} — ${L("منتج تام", "Finished")}</option><option value="${esc(S().store_raw)}" ${String(p.store) === String(S().store_raw) ? "selected" : ""}>${esc(S().store_raw)} — ${L("منتج وسيط (خام مصنع)", "Intermediate")}</option></select></div>
    <div><label>${L("العبوة", "Pack")}</label><input id="epPack" class="ltr" value="${esc(p.pack || "")}"></div>
    <div><label>${L("وزن العبوة كجم", "Pack weight kg")}</label><input id="epPkg" type="number" step="any" value="${p.pack_kg ?? ""}"></div>
    <div><label>${L("الكود الإضافي", "Extra code")}</label><div class="row" style="flex-wrap:nowrap"><input id="epAdd" class="ltr" value="${esc(p.add_code || "")}"><button class="btn xs ghost" id="epSug" type="button">${L("اقتراح", "Suggest")}</button></div></div>
    <div class="lq"><label>${L("الكثافة SG (للسوائل)", "SG (liquids)")}</label><input id="epSg" type="number" step="any" value="${p.sg ?? ""}"></div>
    <div class="lq"><label>${L("لتر لكل 1000 كجم", "Liters per 1000 kg")}</label><input id="epLit" type="number" step="any" value="${p.liters ?? ""}"></div>
    <div><label>${L("الحالة", "Status")}</label><select id="epAct"><option value="1">${L("نشط", "Active")}</option><option value="0" ${p.active === false ? "selected" : ""}>${L("موقوف", "Inactive")}</option></select></div>
    <div class="full"><label>${L("ملاحظات", "Notes")}</label><input id="epNotes" value="${esc(p.notes || "")}"></div>
    ${isNew ? `<div class="full"><label>${L("الفورمة الأولى", "First formula")}</label><select id="epCopy"><option value="">${L("فورمة فارغة — سأضيف الأصناف", "Empty formula — I'll add items")}</option>${Store.list("formulas").sort((a, b) => a.product.localeCompare(b.product)).map(f => `<option value="${esc(f.id)}">${L("نسخ من", "Copy from")} ${esc(f.product)} — ${L("فورمة", "F")} ${f.fno} (${esc(prodName(f.product))})</option>`).join("")}</select></div>` : ""}
    </div><div id="epWarn"></div>
    <div class="foot">${!isNew && (isAdmin() || can("m.direct")) ? `<button class="btn red" id="epDel">🗑️ ${L("حذف المنتج", "Delete")}</button><span class="sp"></span>` : ""}<button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="epSave">💾 ${isNew ? L("حفظ ثم إدخال الفورمة", "Save & open formula") : L("حفظ", "Save")}</button></div>`, "mid", "dlg2");
  const lq = () => $$(".lq", b).forEach(x => x.style.display = $("epUnit").value === "LITER" ? "" : "none");
  $("epUnit").onchange = lq; lq();
  $("epGrp").onchange = () => { if ($("epGrp").value === "Liquid") $("epUnit").value = "LITER"; lq(); };
  $("epSug").onclick = () => { $("epAdd").value = nextAddCode($("epGrp").value); };
  const chk = () => {
    const c = $("epCode").value.trim(), a = $("epAdd").value.trim(), w = [];
    if (c && c !== p.code && Store.get("products", c)) w.push(L("⚠ كود المنتج موجود بالفعل", "⚠ Code already exists"));
    const dupA = a && Store.list("products").find(x => x.add_code === a && x.code !== p.code);
    if (dupA) w.push(L("⚠ الكود الإضافي مستخدم للمنتج ", "⚠ Extra code used by ") + dupA.code);

    $("epWarn").innerHTML = w.map(x => `<div class="sum warn">${esc(x)}</div>`).join("");
    return w;
  };
  ["epCode", "epAdd", "epName"].forEach(id => $(id).oninput = debounce(chk, 200));
  if ($("epDel")) $("epDel").onclick = async () => {
    if (Store.list("orders").some(o => o.product === p.code)) return toast(L("لا يمكن حذف منتج له أوامر إنتاج — اجعله موقوفاً", "Has orders — set inactive instead"), 4000);
    if (!await ask(L(`حذف المنتج ${p.code} وكل فورماته؟`, `Delete ${p.code} and its formulas?`))) return;
    for (const f of formulasOf(p.code)) await saveMaster("formulas", f, f, `${L("حذف فورمة", "Delete formula")} ${f.id}`, "del");
    if (await saveMaster("products", p0, p0, `${L("حذف المنتج", "Delete product")} ${p.code}`, "del")) { closeDlg("dlg2"); closeDlg(); route(true); }
  };
  $("epSave").onclick = async () => {
    const n = { ...p, code: $("epCode").value.trim(), name: $("epName").value.trim(), grp: $("epGrp").value, unit: $("epUnit").value, store: Number($("epStore").value), pack: $("epPack").value.trim(), pack_kg: $("epPkg").value ? num($("epPkg").value) : null, add_code: $("epAdd").value.trim(), sg: $("epSg").value ? num($("epSg").value) : null, liters: $("epLit").value ? num($("epLit").value) : null, active: $("epAct").value === "1", notes: $("epNotes").value.trim() };
    if (!n.code || !n.name) return toast(L("أدخل الكود والاسم", "Enter code and name"));
    if (n.code !== p.code && Store.get("products", n.code)) return toast(L("الكود موجود بالفعل", "Code exists"));
    n.id = n.code;
    const summary = `${isNew ? L("منتج جديد", "New product") : L("تعديل منتج", "Edit product")} ${n.code} — ${n.name}`;
    if (isNew) {
      const src = $("epCopy").value ? Store.get("formulas", $("epCopy").value) : null;
      const f = { id: `${n.code}|1`, product: n.code, fno: 1, name: src ? src.name.replace(/^فورمة\s*\d+/, "فورمة 1") : "فورمة 1", cost_code: n.code + "A", run_code: n.code + "A", list_no: n.code.slice(0, 3), run_qty: S().run_qty, stages: S().stages, is_default: true, active: true, notes: "", lines: src ? src.lines.map(l => ({ ...l })) : [] };
      const direct = isAdmin() || can("m.direct") || !S().require_approval;
      if (direct) { await Store.put("products", n); await Store.put("formulas", f); await Store.log("create", "products", n.code, summary); toast(L("✓ تم إضافة المنتج — أكمل الفورمة", "✓ Product added — complete the formula")); closeDlg("dlg2"); route(true); editFormulas(n.code); }
      else { const rq = { id: uid(), at: nowIso(), by: me.email, by_name: me.full_name, tbl: "products", key: n.code, op: "put", data: n, before: null, summary, status: "pending", extra: { formulas: [f] } }; await Store.put("requests", rq); await Store.log("request", "products", n.code, summary); toast(L("📨 أُرسل المنتج الجديد للاعتماد", "📨 Sent for approval"), 3500); closeDlg("dlg2"); }
      return;
    }
    if (n.code !== p.code) { // تغيير الكود: نقل الفورمات
      for (const f of formulasOf(p.code)) { const nf = { ...f, id: `${n.code}|${f.fno}`, product: n.code }; await saveMaster("formulas", nf, f, `${L("نقل فورمة", "Move formula")} ${f.id} → ${nf.id}`); }
    }
    if (await saveMaster("products", n, p0, summary)) { closeDlg("dlg2"); closeDlg(); route(true); }
  };
}

/* ============================ محرر الفورمات ============================ */
function editFormulas(code, fnoSel) {
  const p = Store.get("products", code); if (!p) return;
  if (!editable()) return toast(L("لا تملك صلاحية التعديل", "No edit permission"));
  let fs = formulasOf(code).map(f => ({ ...f, lines: (f.lines || []).map(l => ({ ...l })) }));
  const orig = new Map(formulasOf(code).map(f => [f.id, f]));
  if (!fs.length) fs.push({ id: `${code}|1`, product: code, fno: 1, name: "فورمة 1", cost_code: code + "A", run_code: code + "A", list_no: code.slice(0, 3), is_default: true, active: true, lines: [], _new: true });
  let cur = fs.find(f => f.fno === fnoSel) || fs[0];
  const mats = [...Store.list("materials"), ...Store.list("products").filter(x => String(x.store) === String(S().store_raw)).map(x => ({ code: x.code, name: x.name, unit: x.unit === "LITER" ? "K.G" : x.unit, typ: "raw" }))];
  const draw = () => {
    const rawT = cur.lines.filter(l => l.typ === "raw" && l.unit !== "PCS").reduce((a, l) => a + num(l.qty), 0);
    const packT = cur.lines.filter(l => l.unit === "PCS").reduce((a, l) => a + num(l.qty), 0);
    const waterT = cur.lines.filter(l => l.typ === "water").reduce((a, l) => a + num(l.qty), 0);
    const dupItems = cur.lines.map(l => l.item).filter((x, i, a) => x && a.indexOf(x) !== i);
    const b = openDlg(`🧪 ${L("فورمات المنتج", "Formulas of")} ${p.code} — ${p.name}`, `
      <div class="chips">${fs.map(f => `<button class="chip ${f === cur ? "on" : ""}" data-fi="${fs.indexOf(f)}">${L("فورمة", "Formula")} ${f.fno}${f.is_default ? " ★" : ""}</button>`).join("")}<button class="chip" id="feAdd">➕ ${L("فورمة جديدة", "New formula")}</button><button class="chip" id="feCopy">📄 ${L("نسخ الحالية كفورمة جديدة", "Copy as new")}</button></div>
      <div class="form f4 mt">
        <div class="w2"><label>${L("اسم الفورمة", "Formula name")}</label><input id="feName" value="${esc(cur.name)}"></div>
        <div><label>${L("كود التكاليف", "Cost code")}</label><input id="feCost" class="ltr" value="${esc(cur.cost_code || "")}"></div>
        <div><label>${L("كود التشغيلة (المتكامل)", "Run code (ERP)")}</label><input id="feRun" class="ltr" value="${esc(cur.run_code || cur.cost_code || "")}"></div>
        <div><label>${L("رقم القائمة", "List no")}</label><input id="feList" class="ltr" value="${esc(cur.list_no ?? code.slice(0, 3))}"></div>
        <div><label>${L("الحالة", "Status")}</label><select id="feAct"><option value="1">${L("نشطة", "Active")}</option><option value="0" ${cur.active === false ? "selected" : ""}>${L("موقوفة", "Inactive")}</option></select></div>
        <div class="w2"><label><input type="checkbox" id="feDef" ${cur.is_default ? "checked" : ""}> ${L("الفورمة الافتراضية عند إنشاء أمر", "Default formula for new orders")}</label></div>
      </div>
      <div class="tw mt" style="max-height:46vh"><table class="lines"><thead><tr><th>#</th><th style="min-width:160px">${L("كود الصنف", "Item")}</th><th>${L("اسم الصنف", "Description")}</th><th>${L("الكمية لكل 1000", "Qty per 1000")}</th><th>${L("الوحدة", "Unit")}</th><th>${L("النوع", "Type")}</th><th></th></tr></thead><tbody>
      ${cur.lines.map((l, i) => `<tr class="${dupItems.includes(l.item) ? "warn" : ""}"><td>${i + 1}</td><td><input list="feMats" data-li="${i}" data-k="item" class="ltr" value="${esc(l.item)}"></td><td dir="ltr" style="font-size:.85rem">${esc(l.desc || "")}</td><td><input class="q" type="number" step="any" data-li="${i}" data-k="qty" value="${l.qty}"></td><td><select data-li="${i}" data-k="unit">${["K.G", "PCS", "LITER"].map(u => `<option ${l.unit === u ? "selected" : ""}>${u}</option>`).join("")}</select></td><td><select data-li="${i}" data-k="typ">${Object.keys(TYP).map(t => `<option value="${t}" ${l.typ === t ? "selected" : ""}>${esc(typName(t))}</option>`).join("")}</select></td>
        <td style="white-space:nowrap"><button class="ib" data-up="${i}" title="↑">▲</button><button class="ib" data-dn="${i}" title="↓">▼</button><button class="ib" data-rm="${i}" style="color:var(--red)">✕</button></td></tr>`).join("")}
      <tr><td></td><td colspan="6"><button class="btn sm ghost" id="feLine">➕ ${L("إضافة صنف", "Add item")}</button></td></tr></tbody></table></div>
      <datalist id="feMats">${mats.map(x => `<option value="${esc(x.code)}">${esc(x.name)}</option>`).join("")}</datalist>
      <div class="row mt"><span class="sum ${Math.abs(rawT + waterT - 1000) < 0.01 || p.store == S().store_raw ? "ok" : "warn"}">${L("إجمالي الخامات", "Raw total")}: ${fmt(rawT, 3)} ${waterT ? `+ ${L("ماء", "water")} ${fmt(waterT, 3)}` : ""} ${L("كجم لكل 1000", "kg per 1000")}</span><span class="sum">${L("مواد التعبئة", "Packing")}: ${fmt(packT, 2)} ${L("قطعة", "pcs")}</span>${dupItems.length ? `<span class="sum bad">${L("أصناف مكررة", "Duplicate items")}: ${esc([...new Set(dupItems)].join(", "))}</span>` : ""}</div>
      <div class="foot">${!cur._new && fs.length ? `<button class="btn red" id="feDel">🗑️ ${L("حذف الفورمة", "Delete formula")}</button><span class="sp"></span>` : ""}<button class="btn ghost" onclick="closeDlg('dlg2')">${L("إغلاق", "Close")}</button><button class="btn green" id="feSave">💾 ${L("حفظ الفورمة", "Save formula")}</button></div>`, "wide", "dlg2");
    const pull = () => { cur.name = $("feName").value; cur.cost_code = $("feCost").value.trim(); cur.run_code = $("feRun").value.trim(); cur.list_no = $("feList").value.trim(); cur.active = $("feAct").value === "1"; cur.is_default = $("feDef").checked; };
    $$("[data-li]", b).forEach(inp => inp.onchange = () => {
      const l = cur.lines[+inp.dataset.li], k = inp.dataset.k;
      if (k === "qty") l.qty = num(inp.value); else l[k] = inp.value.trim();
      if (k === "item") { const mm = mats.find(x => x.code.toUpperCase() === l.item.toUpperCase()); if (mm) { l.item = mm.code; l.desc = mm.name; l.unit = mm.unit || l.unit; l.typ = mm.typ || l.typ; } else { l.desc = L("⚠ صنف غير مسجل في الخامات", "⚠ Not in materials list"); } pull(); draw(); }
    });
    $$("[data-fi]", b).forEach(c => c.onclick = () => { pull(); cur = fs[+c.dataset.fi]; draw(); });
    $$("[data-rm]", b).forEach(x => x.onclick = () => { pull(); cur.lines.splice(+x.dataset.rm, 1); draw(); });
    $$("[data-up]", b).forEach(x => x.onclick = () => { pull(); const i = +x.dataset.up; if (i > 0) [cur.lines[i - 1], cur.lines[i]] = [cur.lines[i], cur.lines[i - 1]]; draw(); });
    $$("[data-dn]", b).forEach(x => x.onclick = () => { pull(); const i = +x.dataset.dn; if (i < cur.lines.length - 1) [cur.lines[i + 1], cur.lines[i]] = [cur.lines[i], cur.lines[i + 1]]; draw(); });
    $("feLine").onclick = () => { pull(); cur.lines.push({ item: "", desc: "", qty: 0, unit: "K.G", typ: "raw" }); draw(); setTimeout(() => { const ins = $$('input[data-k="item"]', $("dlg2B")); ins[ins.length - 1]?.focus(); }, 50); };
    const newF = (copy) => { pull(); const n = Math.max(0, ...fs.map(f => f.fno)) + 1, L2 = String.fromCharCode(64 + Math.min(n, 26)); const f = { id: `${code}|${n}`, product: code, fno: n, name: `فورمة ${n}`, cost_code: code + L2, run_code: code + L2, list_no: code.slice(0, 3), active: true, is_default: false, lines: copy ? cur.lines.map(l => ({ ...l })) : [], _new: true }; fs.push(f); cur = f; draw(); };
    $("feAdd").onclick = () => newF(false); $("feCopy").onclick = () => newF(true);
    if ($("feDel")) $("feDel").onclick = async () => {
      if (Store.list("orders").some(o => o.formula_id === cur.id && !["posted", "cancelled"].includes(o.status))) return toast(L("الفورمة مستخدمة في أوامر جارية", "Formula used by open orders"), 4000);
      if (!await ask(L(`حذف ${cur.name}؟`, `Delete ${cur.name}?`))) return;
      const o = orig.get(cur.id); if (o) await saveMaster("formulas", o, o, `${L("حذف فورمة", "Delete formula")} ${cur.id}`, "del");
      fs = fs.filter(f => f !== cur); if (!fs.length) { closeDlg("dlg2"); route(true); return; } cur = fs[0]; draw();
    };
    $("feSave").onclick = async () => {
      pull();
      cur.lines = cur.lines.filter(l => l.item);
      if (!cur.lines.length) return toast(L("أضف أصناف الفورمة", "Add formula items"));
      if (cur.lines.some(l => !(num(l.qty) > 0))) return toast(L("كل صنف يحتاج كمية أكبر من صفر", "Each item needs qty > 0"));
      const sv = { ...cur }; delete sv._new;
      if (sv.is_default) for (const f of fs.filter(x => x !== cur && x.is_default && !x._new)) { f.is_default = false; const o = orig.get(f.id); if (o) await Store.put("formulas", { ...o, is_default: false }); }
      const r = await saveMaster("formulas", sv, orig.get(cur.id) || null, `${orig.get(cur.id) ? L("تعديل", "Edit") : L("إضافة", "Add")} ${sv.name} — ${code} (${sv.lines.length} ${L("صنف", "items")})`);
      if (r === true) { cur._new = false; orig.set(cur.id, sv); draw(); route(true); }
    };
  };
  draw();
}
VIEW_FN["fg/formulas"] = (m) => {
  let q = "", fg = "", fs = "";
  m.innerHTML = `<div class="card"><h2>🧪 ${L("الفورمات حسب المنتج", "Formulas by product")} <span class="act">${editable() ? `<button class="btn sm green" onclick="editProduct()">🌱 ${L("منتج جديد", "New product")}</button>` : ""}${exportBar("fl")}</span></h2>
    <div class="toolbar"><input type="search" class="grow" id="flQ" placeholder="${L("بحث بالمنتج أو الصنف المستخدم في الفورمة…", "Search product or ingredient…")}">
      <select id="flG"><option value="">${L("كل المجموعات", "All groups")}</option>${GROUPS.map(g => `<option>${g}</option>`).join("")}</select>
      <select id="flS"><option value="">${L("كل الفورمات", "All formulas")}</option><option value="def">${L("الافتراضية فقط", "Default only")}</option><option value="multi">${L("منتجات لها أكثر من فورمة", "Products with several formulas")}</option><option value="norun">${L("بدون كود تشغيلة", "No run code")}</option><option value="gone">${L("بها صنف غير موجود", "Has a missing item")}</option></select></div><div id="flList"></div>
    <p class="note">${L("اضغط على أي سطر لفتح محرر الفورمات: إضافة فورمة، نسخها، تعديل الأصناف والكميات، تحديد الفورمة الافتراضية.", "Click a row to open the formula editor.")}</p></div>`;
  const cols = [{ k: "grp", t: L("المجموعة", "Group"), f: r => `<span class="tag ${r.grp}">${esc(r.grp)}</span>` }, { k: "product", t: L("المنتج", "Product"), f: r => `<code>${esc(r.product)}</code>` }, { k: "pname", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.pname)}</span>` }, { k: "fno", t: L("فورمة", "F"), c: 1 }, { k: "name", t: L("اسم الفورمة", "Formula name") }, { k: "run_code", t: L("كود التشغيلة", "Run code"), f: r => `<code>${esc(r.run_code)}</code>` }, { k: "n", t: L("أصناف", "Items"), n: 1, d: 0 }, { k: "raw", t: L("خامات كجم", "Raw kg"), n: 1, d: 1 }, { k: "pcs", t: L("تعبئة قطعة", "Pack pcs"), n: 1, d: 1 }];
  let rows = [];
  const draw = () => {
    rows = Store.list("formulas").map(f => { const p = Store.get("products", f.product) || {}; return { f, grp: p.grp, product: f.product, pname: p.name || "", fno: f.fno, name: f.name, run_code: f.run_code || f.cost_code, n: (f.lines || []).length, raw: (f.lines || []).filter(l => l.typ === "raw" && l.unit !== "PCS").reduce((a, l) => a + num(l.qty), 0), pcs: (f.lines || []).filter(l => l.unit === "PCS").reduce((a, l) => a + num(l.qty), 0) }; })
      .filter(r => searchMatch(q, r.product, r.pname, r.run_code, addCodeOf(r.product), ...(r.f.lines || []).map(l => l.item)))
      .filter(r => (!fg || r.grp === fg) && (!fs || (fs === "def" ? (formulasOf(r.product).find(x => x.is_default) || formulasOf(r.product)[0] || {}).id === r.f.id : fs === "multi" ? formulasOf(r.product).length > 1 : fs === "norun" ? !r.run_code : (r.f.lines || []).some(l => l.typ !== "water" && !Store.get("materials", l.item) && !Store.get("products", l.item)))))
      .sort((a, b) => GROUPS.indexOf(a.grp) - GROUPS.indexOf(b.grp) || a.product.localeCompare(b.product) || a.fno - b.fno);
    mountTable($("flList"), cols, rows, { click: r => editable() ? editFormulas(r.product, r.fno) : showProduct(r.product) });
  };
  $("flQ").oninput = debounce(() => { q = $("flQ").value.trim(); draw(); }); $("flG").onchange = () => { fg = $("flG").value; draw(); }; $("flS").onchange = () => { fs = $("flS").value; draw(); }; draw();
  wireExport(m, "fl", () => ({ title: L("الفورمات", "Formulas"), file: "Formulas", cols: cols.map(c => ({ ...c, f: null })), rows, group: r => r.product, once: ["grp", "product", "pname"] }));
};

/* ============================ الأرصدة والحركات ============================ */
const MOVE_KINDS = () => ({ opening: L("رصيد افتتاحي", "Opening balance"), receipt: L("وارد / استلام", "Receipt"), issue: L("صرف", "Issue"), adjust: L("تسوية جرد", "Count adjustment"), return: L("مرتجع", "Return"), prod_issue: L("صرف لأمر إنتاج", "Issued to order"), prod_receipt: L("استلام من الإنتاج", "Production receipt"), transfer: L("تحويل", "Transfer") });
function itemName(code) { const m = Store.get("materials", code); if (m) return m.name; return prodName(code); }
function stockView(m, store, isFg) {
  let q = "", onlyNZ = false, sg = "", ss = "";
  const title = isFg ? L("رصيد مخزن المنتج التام", "Finished goods stock") : L("رصيد مخزن الخامات ومواد التعبئة", "Raw & packing stock");
  m.innerHTML = `<div class="card"><h2>📊 ${title} (${esc(store)}) <span class="act">${isAdmin() || can("s.move") ? `<button class="btn sm green" id="stErp">🔄 ${L("تحديث الأرصدة", "Update balances")}</button>` : ""}${can("s.move") ? `<button class="btn sm" id="stMv">➕ ${L("حركة مخزنية", "Stock move")}</button><button class="btn sm ghost" id="stImp">📥 ${L("استيراد أرصدة من Excel", "Import balances")}</button>` : ""}${exportBar("st" + store)}</span></h2>
    <div class="toolbar"><input type="search" class="grow" id="stQ" placeholder="${L("بحث بالكود أو الاسم…", "Search…")}"><label><input type="checkbox" id="stNZ"> ${L("الأصناف التي لها حركة فقط", "Only items with movement")}</label>
      ${isFg ? `<select id="stG"><option value="">${L("كل المجموعات", "All groups")}</option>${GROUPS.map(g => `<option>${g}</option>`).join("")}</select>` : `<select id="stG"><option value="">${L("كل الأنواع", "All types")}</option><option value="raw">${esc(typName("raw"))}</option><option value="pack">${esc(typName("pack"))}</option></select>`}
      <select id="stS"><option value="">${L("كل الأرصدة", "All balances")}</option><option value="pos">${L("رصيد موجب", "Positive")}</option><option value="zero">${L("رصيد صفر", "Zero")}</option><option value="neg">${L("رصيد سالب", "Negative")}</option><option value="low">${L("تحت الحد الأدنى", "Below minimum")}</option>${useErp(store) ? `<option value="diff">${L("يختلف عن حركات الموقع", "Differs from site moves")}</option>` : ""}</select></div><div id="stList"></div>
    <p class="note">${isFg ? L("الأرصدة بالكيلو جرام. الاستلام يتم تلقائياً عند (تم الإنتاج) في أمر الإنتاج.", "Balances in kg; receipts are posted automatically when an order is produced.") : L("الصرف يتم تلقائياً عند (صرف الخامات) في أمر الإنتاج. أضف الرصيد الافتتاحي والوارد من زر حركة مخزنية أو استيراد Excel (عمودين: الكود، الكمية).", "Issues are automatic from orders. Add opening/receipts via Stock move or Excel import (code, qty).")}</p></div>`;
  const cols = [{ k: "item", t: L("الكود", "Code"), f: r => `<code>${esc(r.item)}</code>` }, { k: "name", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, ...(isFg ? [{ k: "grp", t: L("المجموعة", "Group"), f: r => r.grp ? `<span class="tag ${r.grp}">${esc(r.grp)}</span>` : "" }] : [{ k: "typ", t: L("النوع", "Type"), f: r => esc(typName(r.typ)), x: r => typName(r.typ) }]), { k: "unit", t: L("الوحدة", "Unit") }, { k: "in", t: L("وارد", "In"), n: 1, d: 2, sum: 1 }, { k: "out", t: L("منصرف", "Out"), n: 1, d: 2, sum: 1 }, { k: "bal", t: L("الرصيد", "Balance"), n: 1, d: 2, sum: 1, f: r => `<b style="color:${r.bal < 0 ? "var(--red)" : r.low ? "var(--amber)" : "inherit"}">${fmt(r.bal, 2)}</b>` }, ...(isFg ? [{ k: "packs", t: L("عبوات", "Packs"), n: 1, d: 1 }] : [{ k: "min_qty", t: L("حد الطلب", "Min"), n: 1, d: 0 }])];
  if (useErp(store)) cols.splice(cols.findIndex(c => c.k === "bal") + 1, 0, { k: "site", t: L("حسب حركات الموقع", "Per site moves"), n: 1, d: 2 });
  $("stList").insertAdjacentHTML("beforebegin", erpSyncBanner(store));
  let rows = [];
  const draw = () => {
    const bal = balances(store);
    const base = isFg ? Store.list("products").filter(p => String(p.store || S().store_fg) === String(store)).map(p => ({ item: p.code, name: p.name, grp: p.grp, unit: "K.G", pack_kg: p.pack_kg }))
      : [...Store.list("materials").map(x => ({ item: x.code, name: x.name, typ: x.typ, unit: x.unit, min_qty: x.min_qty })), ...Store.list("products").filter(p => String(p.store) === String(store)).map(p => ({ item: p.code, name: p.name, typ: "raw", unit: "K.G" }))];
    const seen = new Set(base.map(b => b.item));
    bal.forEach((v, k) => { if (!seen.has(k)) base.push({ item: k, name: itemName(k), unit: (matOf(k) || {}).unit || "" }); });
    rows = base.map(b => { const v = bal.get(b.item) || { in: 0, out: 0, bal: 0 }; return { ...b, in: v.in, out: v.out, bal: v.bal, site: v.site ?? null, packs: b.pack_kg ? v.bal / b.pack_kg : null, low: num(b.min_qty) > 0 && v.bal < num(b.min_qty), has: !!bal.get(b.item) }; })
      .filter(r => (!onlyNZ || r.has) && (!sg || (isFg ? r.grp === sg : r.typ === sg)) && (!ss || (ss === "pos" ? r.bal > 0.0005 : ss === "zero" ? Math.abs(r.bal) <= 0.0005 : ss === "neg" ? r.bal < -0.0005 : ss === "low" ? r.low : r.site != null && Math.abs(r.site - r.bal) > 0.01)) && searchMatch(q, r.item, r.name, addCodeOf(r.item))).sort((a, b) => String(a.item).localeCompare(String(b.item)));
    mountTable($("stList"), cols, rows, { click: r => moveHistory(r.item, store), total: 1, rowCls: r => r.bal < 0 ? "bad" : r.low ? "warn" : "" });
  };
  $("stQ").oninput = debounce(() => { q = $("stQ").value.trim(); draw(); }); $("stNZ").onchange = () => { onlyNZ = $("stNZ").checked; draw(); };
  $("stG").onchange = () => { sg = $("stG").value; draw(); }; $("stS").onchange = () => { ss = $("stS").value; draw(); };
  if ($("stMv")) $("stMv").onclick = () => moveDlg(store);
  if ($("stImp")) $("stImp").onclick = () => importBalances(store);
  if ($("stErp")) $("stErp").onclick = () => importErpBalances();
  draw();
  wireExport(m, "st" + store, () => ({ title: `${title} (${store})`, sub: L("حتى تاريخ", "As of") + " " + today(), file: `Stock_${store}`, cols: cols.map(c => ({ ...c, f: null })), rows }));
}
function movesView(m, store) {
  const st = { q: "", k: "", from: monthStart(), to: "" };
  m.innerHTML = `<div class="card"><h2>🔁 ${L("حركات مخزن", "Movements of store")} ${esc(store)} <span class="act">${can("s.move") ? `<button class="btn sm" id="mvAdd">➕ ${L("حركة جديدة", "New move")}</button>` : ""}${exportBar("mv" + store)}</span></h2>
    <div class="toolbar"><input type="search" class="grow" id="mvQ" placeholder="${L("بحث بالصنف أو رقم الأمر أو البيان…", "Search item, order, note…")}"><select id="mvK"><option value="">${L("كل الأنواع", "All kinds")}</option>${Object.entries(MOVE_KINDS()).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select>
    <select id="mvD"><option value="">${L("وارد وصادر", "In & out")}</option><option value="in">${L("وارد فقط", "In only")}</option><option value="out">${L("صادر فقط", "Out only")}</option></select>
    <label>${L("من", "From")} <input type="date" id="mvF" value="${st.from}"></label><label>${L("إلى", "To")} <input type="date" id="mvT"></label></div><div id="mvList"></div></div>`;
  const cols = [{ k: "date", t: L("التاريخ", "Date") }, { k: "kind", t: L("النوع", "Kind"), f: r => `<span class="tag ${r.qty >= 0 ? "green" : "amber"}">${esc(MOVE_KINDS()[r.kind] || r.kind)}</span>`, x: r => MOVE_KINDS()[r.kind] || r.kind }, { k: "item", t: L("الصنف", "Item"), f: r => `<code>${esc(r.item)}</code>` }, { k: "name", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, { k: "in", t: L("وارد", "In"), n: 1, d: 3, sum: 1 }, { k: "out", t: L("منصرف", "Out"), n: 1, d: 3, sum: 1 }, { k: "ref", t: L("المرجع", "Ref"), f: r => r.ref ? `<a href="#" data-o="${esc(r.ref)}">${esc(r.ref)}</a>` : "" }, { k: "note", t: L("البيان", "Note") }, { k: "by", t: L("بواسطة", "By") }, { k: "x", t: "", f: r => can("s.move") && !String(r.kind).startsWith("prod_") ? `<button class="btn xs ghost" data-del="${esc(r.id)}">🗑️</button>` : "" }];
  let rows = [];
  const draw = () => {
    rows = Store.list("moves").filter(x => String(x.store) === String(store) && (!st.k || x.kind === st.k) && (!st.d || (st.d === "in" ? x.qty > 0 : x.qty < 0)) && (!st.from || x.date >= st.from) && (!st.to || x.date <= st.to))
      .map(x => ({ ...x, name: itemName(x.item), in: x.qty > 0 ? x.qty : 0, out: x.qty < 0 ? -x.qty : 0 }))
      .filter(r => searchMatch(st.q, r.item, r.name, r.ref, r.note)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b._at).localeCompare(String(a._at)));
    mountTable($("mvList"), cols, rows, { total: 1 });
    $$("[data-o]", $("mvList")).forEach(a => a.onclick = e => { e.preventDefault(); showOrder(a.dataset.o); });
    $$("[data-del]", $("mvList")).forEach(b => b.onclick = async () => { const x = Store.get("moves", b.dataset.del); if (!await ask(L("حذف هذه الحركة؟", "Delete this move?"))) return; await Store.del("moves", x.id); await Store.log("delete", "moves", x.item, `${MOVE_KINDS()[x.kind]} ${fmt(x.qty, 3)} • ${x.date}`); draw(); });
  };
  $("mvQ").oninput = debounce(() => { st.q = $("mvQ").value.trim(); draw(); }); $("mvK").onchange = () => { st.k = $("mvK").value; draw(); }; $("mvD").onchange = () => { st.d = $("mvD").value; draw(); };
  $("mvF").onchange = () => { st.from = $("mvF").value; draw(); }; $("mvT").onchange = () => { st.to = $("mvT").value; draw(); };
  if ($("mvAdd")) $("mvAdd").onclick = () => moveDlg(store);
  draw();
  wireExport(m, "mv" + store, () => ({ title: `${L("حركات مخزن", "Movements of store")} ${store}`, sub: `${st.from || ""} → ${st.to || today()}`, file: `Moves_${store}`, cols: cols.filter(c => c.k !== "x").map(c => ({ ...c, f: null })), rows }));
}
function moveDlg(store, item) {
  const isFg = String(store) === String(S().store_fg);
  const items = isFg ? Store.list("products").filter(p => String(p.store || S().store_fg) === String(store)).map(p => [p.code, p.name]) : [...Store.list("materials").map(x => [x.code, x.name]), ...Store.list("products").filter(p => String(p.store) === String(store)).map(p => [p.code, p.name])];
  const b = openDlg(`➕ ${L("حركة مخزنية — مخزن", "Stock move — store")} ${store}`, `<div class="form">
    <div><label>${L("نوع الحركة", "Kind")}</label><select id="mdK">${["opening", "receipt", "issue", "adjust", "return"].map(k => `<option value="${k}">${esc(MOVE_KINDS()[k])}</option>`).join("")}</select></div>
    <div><label>${L("التاريخ", "Date")}</label><input type="date" id="mdD" value="${today()}"></div>
    <div class="full"><label>${L("الصنف", "Item")}</label><input id="mdI" list="mdIL" class="ltr" value="${esc(item || "")}"><datalist id="mdIL">${items.map(([c, n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join("")}</datalist><div class="note" id="mdIN"></div></div>
    <div><label id="mdQL">${L("الكمية", "Quantity")}</label><input type="number" step="any" id="mdQ"></div>
    <div><label>${L("رقم المستند / المرجع", "Doc / ref")}</label><input id="mdR"></div>
    <div class="full"><label>${L("البيان", "Note")}</label><input id="mdN"></div></div>
    <div class="note">${L("تسوية الجرد: اكتب الفرق بالموجب للزيادة أو بالسالب للعجز.", "Adjustment: positive for surplus, negative for shortage.")}</div>
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="mdS">💾 ${L("حفظ", "Save")}</button></div>`, "", "dlg2");
  const show = () => { const c = $("mdI").value.trim(); const bal = balances(store).get(c)?.bal || 0; $("mdIN").textContent = c ? `${itemName(c)} • ${L("الرصيد الحالي", "Current")}: ${fmt(bal, 3)}` : ""; };
  $("mdI").oninput = show; show();
  $("mdS").onclick = async () => {
    const k = $("mdK").value, c = $("mdI").value.trim(); let q = num($("mdQ").value);
    if (!c || !items.find(x => x[0] === c)) return toast(L("اختر صنفاً من القائمة", "Pick an item from the list"));
    if (!q) return toast(L("أدخل الكمية", "Enter quantity"));
    if (k === "issue") q = -Math.abs(q); else if (k !== "adjust") q = Math.abs(q);
    const mv = { id: uid(), date: $("mdD").value || today(), store: String(store), item: c, qty: round(q, 3), kind: k, ref: $("mdR").value.trim(), note: $("mdN").value.trim(), by: me.full_name };
    await Store.put("moves", mv); await Store.log("create", "moves", c, `${MOVE_KINDS()[k]} ${fmt(q, 3)} • ${L("مخزن", "store")} ${store}`);
    toast(L("✓ تم تسجيل الحركة", "✓ Saved")); closeDlg("dlg2"); route(true);
  };
}
function importBalances(store) {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.csv";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const wb = XLSX.read(await f.arrayBuffer()); const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    const known = new Set([...Store.list("materials").map(x => x.code), ...Store.list("products").map(x => x.code)]);
    const mv = [], bad = [];
    rows.forEach(r => { const c = String(r[0] ?? "").trim(), q = num(r[1]); if (!c || !q) return; if (!known.has(c)) { bad.push(c); return; } mv.push({ id: uid(), date: today(), store: String(store), item: c, qty: round(q, 3), kind: "opening", ref: f.name, note: L("استيراد أرصدة", "Imported balance"), by: me.full_name }); });
    if (!mv.length) return toast(L("لم يتم العثور على أصناف صالحة (العمود A الكود، B الكمية)", "No valid rows (A=code, B=qty)"), 4500);
    if (!await ask(L(`استيراد ${mv.length} رصيد افتتاحي لمخزن ${store}؟${bad.length ? `\nأكواد غير معروفة سيتم تجاهلها: ${bad.slice(0, 10).join(", ")}` : ""}`, `Import ${mv.length} balances?`))) return;
    await Store.putMany("moves", mv); await Store.log("import", "moves", store, `${mv.length} ${L("رصيد", "balances")}`); toast(L("✓ تم الاستيراد", "✓ Imported")); route(true);
  };
  inp.click();
}
function moveHistory(item, store) {
  const rows = Store.list("moves").filter(x => x.item === item && (!store || String(x.store) === String(store))).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let run = 0; rows.forEach(r => { run += r.qty; r.run = run; });
  const b = openDlg(`🔁 ${item} — ${itemName(item)}`, `<div class="row">${can("s.move") ? `<button class="btn sm" id="mhAdd">➕ ${L("حركة", "Move")}</button>` : ""}<span class="sp"></span><span class="sum">${L("الرصيد", "Balance")}: <b>${fmt(run, 3)}</b></span></div><div id="mhT" class="mt"></div>`, "mid");
  mountTable($("mhT"), [{ k: "date", t: L("التاريخ", "Date") }, { k: "kind", t: L("النوع", "Kind"), f: r => esc(MOVE_KINDS()[r.kind] || r.kind) }, { k: "qty", t: L("الكمية", "Qty"), n: 1, d: 3 }, { k: "run", t: L("الرصيد", "Balance"), n: 1, d: 3 }, { k: "ref", t: L("المرجع", "Ref") }, { k: "note", t: L("البيان", "Note") }], rows.slice().reverse(), { click: r => r.ref && Store.get("orders", r.ref) ? showOrder(r.ref) : null });
  if ($("mhAdd")) $("mhAdd").onclick = () => moveDlg(store || (Store.get("products", item) ? S().store_fg : S().store_raw), item);
}
VIEW_FN["fg/stock"] = m => stockView(m, S().store_fg, true);
VIEW_FN["fg/moves"] = m => movesView(m, S().store_fg);
VIEW_FN["raw/stock"] = m => stockView(m, S().store_raw, false);
VIEW_FN["raw/moves"] = m => movesView(m, S().store_raw);

/* ============================ الخامات ============================ */
VIEW_FN["raw/list"] = (m) => {
  let q = "", t = "", u = "";
  m.innerHTML = `<div class="card"><h2>🧪 ${L("الخامات ومواد التعبئة — مخزن", "Raw & packing materials — store")} ${esc(S().store_raw)} <span class="act">${editable() ? `<button class="btn sm green" id="rmNew">➕ ${L("صنف جديد", "New item")}</button>` : ""}${exportBar("rm")}</span></h2>
    <div class="toolbar"><input type="search" class="grow" id="rmQ" placeholder="${L("بحث بالكود أو الاسم أو الكود الإضافي…", "Search…")}">
      <div class="chips">${[["", L("الكل", "All")], ["raw", typName("raw")], ["pack", typName("pack")], ["water", L("ماء", "Water")]].map(([k, v]) => `<button class="chip ${t === k ? "on" : ""}" data-t="${k}">${esc(v)}</button>`).join("")}</div>
      <select id="rmU"><option value="">${L("كل الحالات", "All")}</option><option value="used">${L("مستخدم في فورمات", "Used in formulas")}</option><option value="unused">${L("غير مستخدم", "Unused")}</option><option value="dup">${L("أكواد مكررة", "Duplicate codes")}</option></select></div><div id="rmList"></div></div>`;
  const cols = [{ k: "code", t: L("الكود", "Code"), f: r => `<code>${esc(r.code)}</code>` }, { k: "name", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.name)}</span>${r.dup ? ` <span class="tag red">${L("مكرر", "dup")}</span>` : ""}` }, { k: "typ", t: L("النوع", "Type"), f: r => `<span class="tag ${r.typ === "raw" ? "green" : r.typ === "pack" ? "blue" : "gray"}">${esc(typName(r.typ))}</span>`, x: r => typName(r.typ) }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "uses", t: L("عدد الفورمات", "Formulas"), n: 1, d: 0 }, { k: "bal", t: L("الرصيد", "Stock"), n: 1, d: 2 }, { k: "min_qty", t: L("حد الطلب", "Min"), n: 1, d: 0 }, { k: "issue", t: L("يصرف", "Issued"), c: 1, f: r => r.issue === false ? "—" : "✓", x: r => r.issue === false ? "No" : "Yes" }];
  let rows = [];
  const draw = () => {
    const bal = balances(S().store_raw), use = new Map();
    Store.list("formulas").forEach(f => (f.lines || []).forEach(l => use.set(l.item, (use.get(l.item) || 0) + 1)));
    const names = new Map(); Store.list("materials").forEach(x => { const k = codeKey(x.code); names.set(k, (names.get(k) || 0) + 1); });
    rows = Store.list("materials").map(x => ({ ...x, uses: use.get(x.code) || 0, bal: bal.get(x.code)?.bal || 0, dup: names.get(codeKey(x.code)) > 1 }))
      .filter(r => (!t || r.typ === t) && (!u || (u === "used" ? r.uses : u === "unused" ? !r.uses : r.dup)) && searchMatch(q, r.code, r.name, r.add_code))
      .sort((a, b) => (a.typ > b.typ ? 1 : a.typ < b.typ ? -1 : 0) || a.code.localeCompare(b.code));
    mountTable($("rmList"), cols, rows, { click: r => showMaterial(r.code), rowCls: r => r.active === false ? "off" : r.dup ? "warn" : "" });
  };
  $("rmQ").oninput = debounce(() => { q = $("rmQ").value.trim(); draw(); });
  $$(".chip[data-t]", m).forEach(c => c.onclick = () => { t = c.dataset.t; $$(".chip[data-t]", m).forEach(x => x.classList.toggle("on", x === c)); draw(); });
  $("rmU").onchange = () => { u = $("rmU").value; draw(); };
  if ($("rmNew")) $("rmNew").onclick = () => editMaterial();
  draw();
  wireExport(m, "rm", () => ({ title: L("الخامات ومواد التعبئة", "Raw & packing materials"), file: "Materials", cols: cols.map(c => ({ ...c, f: null })), rows }));
};
function showMaterial(code) {
  const x = Store.get("materials", code); if (!x) { if (Store.get("products", code)) return showProduct(code); return toast(L("غير موجود", "Not found")); }
  const used = Store.list("formulas").filter(f => (f.lines || []).some(l => l.item === code)).map(f => ({ f, product: f.product, pname: prodName(f.product), fno: f.fno, qty: (f.lines.find(l => l.item === code) || {}).qty }));
  const bal = balances(S().store_raw).get(code)?.bal || 0;
  openDlg(`🧪 ${x.code} — ${x.name}`, `<div class="kpis"><div class="kpi k2"><div class="l">${L("النوع", "Type")}</div><div class="v" style="font-size:1.05rem">${esc(typName(x.typ))}</div></div><div class="kpi k4"><div class="l">${L("الوحدة", "Unit")}</div><div class="v">${esc(x.unit)}</div></div><div class="kpi k5"><div class="l">${L("الرصيد", "Stock")}</div><div class="v">${fmt(bal, 2)}</div></div><div class="kpi k1"><div class="l">${L("مستخدم في", "Used in")}</div><div class="v">${used.length} <small>${L("فورمة", "formulas")}</small></div></div></div>
    <div class="row mt">${editable() ? `<button class="btn sm" id="smE">✏️ ${L("تعديل", "Edit")}</button>` : ""}<button class="btn sm ghost" id="smH">🔁 ${L("حركة الصنف", "Item movements")}</button></div>
    <div class="card mt"><h2>${L("الفورمات التي تستخدم هذا الصنف", "Formulas using this item")}</h2><div id="smU"></div></div>`, "mid");
  mountTable($("smU"), [{ k: "product", t: L("المنتج", "Product"), f: r => `<code>${esc(r.product)}</code>` }, { k: "pname", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.pname)}</span>` }, { k: "fno", t: L("فورمة", "F"), c: 1 }, { k: "qty", t: L("الكمية / 1000", "Qty / 1000"), n: 1, d: 3 }], used, { click: r => showProduct(r.product), short: 1 });
  if ($("smE")) $("smE").onclick = () => editMaterial(code);
  $("smH").onclick = () => moveHistory(code, S().store_raw);
}
function editMaterial(code) {
  const x0 = code ? Store.get("materials", code) : null;
  const usedIn = x0 ? Store.list("formulas").filter(f => (f.lines || []).some(l => l.item === x0.code)) : [];
  const x = x0 ? { ...x0 } : { code: "", name: "", unit: "K.G", typ: "raw", store: Number(S().store_raw), issue: true, min_qty: 0, active: true, add_code: "" };
  const b = openDlg(x0 ? `✏️ ${x.code}` : `➕ ${L("صنف خام / تعبئة جديد", "New raw / packing item")}`, `<div class="form">
    <div><label>${L("الكود", "Code")}</label><input id="emC" class="ltr" value="${esc(x.code)}"></div><div><label>${L("النوع", "Type")}</label><select id="emT">${Object.keys(TYP).map(t => `<option value="${t}" ${x.typ === t ? "selected" : ""}>${esc(typName(t))}</option>`).join("")}</select></div>
    <div class="full"><label>${L("الاسم", "Name")}</label><input id="emN" class="ltr" value="${esc(x.name)}"></div>
    <div><label>${L("الوحدة", "Unit")}</label><select id="emU">${["K.G", "PCS", "LITER", "TON"].map(u => `<option ${x.unit === u ? "selected" : ""}>${u}</option>`).join("")}</select></div>
    <div><label>${L("حد الطلب (تنبيه)", "Reorder level")}</label><input id="emM" type="number" step="any" value="${x.min_qty || ""}"></div>
    <div><label>${L("الكود الإضافي", "Extra code")}</label><input id="emA" class="ltr" value="${esc(x.add_code || "")}"></div>
    <div><label>${L("يصرف من المخزن", "Issued from store")}</label><select id="emI"><option value="1">${L("نعم", "Yes")}</option><option value="0" ${x.issue === false ? "selected" : ""}>${L("لا (مثل الماء)", "No (e.g. water)")}</option></select></div>
    <div><label>${L("الحالة", "Status")}</label><select id="emS"><option value="1">${L("نشط", "Active")}</option><option value="0" ${x.active === false ? "selected" : ""}>${L("موقوف", "Inactive")}</option></select></div></div><div id="emW"></div>
    <div class="foot">${x0 && (isAdmin() || can("m.direct")) ? `<button class="btn red" id="emD">🗑️</button><span class="sp"></span>` : ""}<button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="emSv">💾 ${L("حفظ", "Save")}</button></div>`, "", "dlg2");
  if (usedIn.length) {
    ["emC", "emT", "emN", "emU", "emI", "emS"].forEach(id => { const e = $(id); if (e) e.disabled = true; });
    $("emW").innerHTML = `<div class="sum warn">🔒 ${L("هذا الصنف ضمن مكونات", "This item is a component of")} ${usedIn.length} ${L("فورمة", "formulas")} (${esc(usedIn.slice(0, 6).map(f => f.product + " F" + f.fno).join("، "))}${usedIn.length > 6 ? "…" : ""}). ${L("لا يمكن تعديل الكود أو الاسم أو النوع أو الوحدة أو الحالة إلا بعد حذفه من هذه الفورمات. يمكن تعديل حد الطلب والكود الإضافي فقط.", "Code, name, type, unit and status are locked until it is removed from these formulas. Only reorder level and extra code can change.")}</div>`;
  }
  if ($("emD")) $("emD").onclick = async () => { if (Store.list("formulas").some(f => (f.lines || []).some(l => l.item === x.code))) return toast(L("🔒 الصنف ضمن مكونات فورمات — احذفه من الفورمات أولاً", "🔒 Used in formulas — remove it from them first"), 4000); if (!await ask(L("حذف الصنف؟", "Delete item?"))) return; if (await saveMaster("materials", x0, x0, `${L("حذف خامة", "Delete material")} ${x.code}`, "del")) { closeDlg("dlg2"); closeDlg(); route(true); } };
  $("emSv").onclick = async () => {
    const n = { ...x, code: $("emC").value.trim(), name: $("emN").value.trim(), typ: $("emT").value, unit: $("emU").value, min_qty: num($("emM").value), add_code: $("emA").value.trim(), issue: $("emI").value === "1", active: $("emS").value === "1" };
    if (!n.code || !n.name) return toast(L("أدخل الكود والاسم", "Enter code and name"));
    if (n.code !== x.code && Store.get("materials", n.code)) return toast(L("الكود موجود", "Code exists"));
    if (usedIn.length && ["code", "name", "typ", "unit", "issue", "active"].some(k => n[k] !== x0[k] && !(x0[k] === undefined && (k === "active" || k === "issue") && n[k] === true))) return toast(L("🔒 الصنف ضمن مكونات منتجات — لا يمكن تعديل بياناته الأساسية", "🔒 Item is used in formulas — core data is locked"), 4500);
    n.id = n.code;
    if (await saveMaster("materials", n, x0, `${x0 ? L("تعديل خامة", "Edit material") : L("خامة جديدة", "New material")} ${n.code} — ${n.name}`)) { closeDlg("dlg2"); closeDlg(); route(true); }
  };
}

/* ============================ الأكواد الإضافية ============================ */
const SCHEME = () => [["10001–10999", "Granular", L("محبب", "Granular")], ["11001–11999", "Soluble", L("ذائب", "Soluble")], ["12001–12999", "Liquid", L("سائل", "Liquid")], ["13001–13999", "Intermediate", L("منتجات وسيطة (خام مصنع)", "Intermediate")], ["14001–14999", "Tablets", L("أقراص", "Tablets")], ["19001–19999", "Other", L("أخرى", "Other")]];
// «تمت المعالجة»: الحالة تصبح سليم ونحتفظ بالملاحظة الأصلية في resolved_from حتى لا تظهر مرة أخرى
const acCanResolve = () => isAdmin() || can("m.direct");
async function acResolve(list) {
  list = list.filter(r => r.status !== AC_OK); if (!list.length) return;
  const at = nowIso();
  await Store.putMany("addcodes", list.map(r => ({ ...r, resolved_from: r.status, status: AC_OK, resolved_by: me.full_name, resolved_at: at })));
  await Store.log("review", "addcodes", list.map(r => r.add_code).join(", ").slice(0, 200), `${L("تمت المعالجة", "Resolved")}: ${list[0].status} (${list.length})`);
  toast(`✓ ${L("تمت المعالجة", "Resolved")} (${list.length})`); route(true);
}
VIEW_FN["codes/list"] = (m) => {
  let q = "", st = "", g = "";
  const A = Store.list("addcodes");
  const stats = [...new Set(A.map(a => a.status))];
  m.innerHTML = `<div class="card"><h2>🏷️ ${L("الأكواد الإضافية وتحديد المكرر", "Additional codes & duplicates")} <span class="act">${editable() ? `<button class="btn sm green" id="acNew">➕ ${L("كود جديد", "New code")}</button>` : ""}${isAdmin() || can("m.direct") ? `<button class="btn sm" id="acImp">📥 ${L("استيراد من المتكامل", "Import from ERP")}</button>` : ""}${exportBar("ac")}</span></h2>
    <div class="toolbar"><input type="search" class="grow" id="acQ" placeholder="${L("بحث بالكود الإضافي أو كود الصنف أو الاسم…", "Search…")}"><select id="acG"><option value="">${L("كل المجموعات", "All groups")}</option>${[...new Set(A.map(a => a.grp))].map(x => `<option>${esc(x)}</option>`).join("")}</select></div>
    <div class="chips">${["", ...stats].map(s => `<button class="chip ${st === s ? "on" : ""}" data-s="${esc(s)}">${esc(s || L("الكل", "All"))}<span class="n">${s ? A.filter(a => a.status === s).length : A.length}</span></button>`).join("")}${A.some(a => a.resolved_from) ? `<button class="chip" data-s="__done">✔️ ${L("تمت معالجتها", "Resolved")}<span class="n">${A.filter(a => a.resolved_from).length}</span></button>` : ""}</div>
    ${acCanResolve() ? `<div class="row mt" id="acBulk" style="display:none"><span class="note">${L("بعد مراجعة الملاحظة وتعديلها اضغط ✓ بجانب السطر أو:", "After fixing a note press ✓ on its row, or:")}</span><button class="btn sm green" id="acDoneAll">✓ ${L("تمييز كل الظاهر كتمت معالجته", "Mark all shown as resolved")}</button></div>` : ""}<div id="acList" class="mt"></div></div>`;
  const cols = [{ k: "add_code", t: L("الكود الإضافي", "Extra code"), f: r => `<code>${esc(r.add_code)}</code>` }, { k: "item", t: L("كود الصنف", "Item code"), f: r => `<code>${esc(r.item)}</code>` }, { k: "name", t: L("الاسم الحالي", "Current name"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, { k: "grp", t: L("المجموعة", "Group"), f: r => `<span class="tag ${r.grp}">${esc(r.grp)}</span>` }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "in_prod", t: L("في الإنتاج", "In production"), c: 1, f: r => r.in_prod ? "✓" : "" }, { k: "status", t: L("الحالة", "Status"), f: r => `<span class="tag ${r.status === "سليم" ? "green" : /مكرر/.test(r.status) ? "red" : "amber"}">${esc(r.status)}</span>` }, { k: "proposed", t: L("الكود المقترح", "Proposed"), f: r => r.proposed && r.proposed !== r.add_code ? `<code>${esc(r.proposed)}</code>` : "" }, { k: "pname", t: L("الاسم المقترح", "Proposed name"), f: r => `<span dir="ltr">${esc(r.pname)}</span>` }, { k: "act", t: "", noX: 1, f: r => r.resolved_from ? `<small class="note" title="${esc(r.resolved_from)}">✔️ ${esc(r.resolved_by || "")}</small>${acCanResolve() ? ` <button class="btn xs ghost" data-undo="${esc(r.id)}" title="${L("إرجاع الملاحظة", "Undo")}">↺</button>` : ""}` : r.status !== AC_OK && acCanResolve() ? `<button class="btn xs green" data-ok="${esc(r.id)}" title="${L("تمت المعالجة — لا تظهر مرة أخرى", "Resolved — hide")}">✓ ${L("تمت المعالجة", "Resolved")}</button>` : "" }];
  let rows = [];
  const draw = () => {
    rows = A.filter(a => (!st || (st === "__done" ? a.resolved_from : a.status === st)) && (!g || a.grp === g) && searchMatch(q, a.add_code, a.item, a.name, a.pname)).sort((a, b) => String(a.add_code).localeCompare(String(b.add_code)));
    mountTable($("acList"), cols, rows, { click: r => editable() ? editAddCode(r) : null, rowCls: r => /مكرر/.test(r.status) ? "bad" : r.status !== "سليم" ? "warn" : "" });
    if ($("acBulk")) $("acBulk").style.display = st && st !== AC_OK && st !== "__done" && rows.length ? "" : "none";
    $$("[data-ok]", $("acList")).forEach(b => b.onclick = async e => { e.stopPropagation(); await acResolve(rows.filter(r => r.id === b.dataset.ok)); });
    $$("[data-undo]", $("acList")).forEach(b => b.onclick = async e => { e.stopPropagation(); const r = rows.find(x => x.id === b.dataset.undo); await Store.put("addcodes", { ...r, status: r.resolved_from, resolved_from: null, resolved_by: null, resolved_at: null }); await Store.log("review", "addcodes", r.add_code, `${L("إلغاء المعالجة", "Unresolved")}: ${r.resolved_from}`); route(true); });
  };
  $("acQ").oninput = debounce(() => { q = $("acQ").value.trim(); draw(); }); $("acG").onchange = () => { g = $("acG").value; draw(); };
  $$(".chip[data-s]", m).forEach(c => c.onclick = () => { st = c.dataset.s; $$(".chip[data-s]", m).forEach(x => x.classList.toggle("on", x === c)); draw(); });
  if ($("acNew")) $("acNew").onclick = () => editAddCode(null);
  if ($("acImp")) $("acImp").onclick = () => importAddCodes();
  if ($("acDoneAll")) $("acDoneAll").onclick = async () => { if (await ask(L(`تمييز ${rows.length} سطر كتمت معالجته؟ لن تظهر في هذه الملاحظة مرة أخرى.`, `Mark ${rows.length} rows as resolved?`))) await acResolve(rows); };
  draw();
  wireExport(m, "ac", () => ({ title: L("الأكواد الإضافية", "Additional codes"), file: "Additional_Codes", cols: cols.filter(c => !c.noX).map(c => ({ ...c, f: null })), rows }));
};
function editAddCode(a0) {
  const a = a0 ? { ...a0 } : { add_code: "", item: "", name: "", grp: "Granular", unit: "طن", in_prod: false, status: "سليم", proposed: "", pname: "" };
  const b = openDlg(a0 ? `🏷️ ${a.add_code}` : `➕ ${L("كود إضافي جديد", "New extra code")}`, `<div class="form">
    <div><label>${L("المجموعة", "Group")}</label><select id="eaG">${[...GROUPS, "Intermediate", "Tablets", "Other"].map(g => `<option ${a.grp === g ? "selected" : ""}>${g}</option>`).join("")}</select></div>
    <div><label>${L("الكود الإضافي", "Extra code")}</label><div class="row" style="flex-wrap:nowrap"><input id="eaA" class="ltr" value="${esc(a.add_code)}"><button class="btn xs ghost" id="eaS" type="button">${L("التالي المتاح", "Next free")}</button></div></div>
    <div><label>${L("كود الصنف", "Item code")}</label><input id="eaI" class="ltr" value="${esc(a.item)}"></div><div><label>${L("الوحدة", "Unit")}</label><input id="eaU" value="${esc(a.unit)}"></div>
    <div class="full"><label>${L("الاسم", "Name")}</label><input id="eaN" class="ltr" value="${esc(a.name)}"></div>
    <div class="full"><label>${L("الاسم المقترح للمتكامل", "Proposed ERP name")}</label><input id="eaP" class="ltr" value="${esc(a.pname || "")}"></div>
    <div><label>${L("الحالة", "Status")}</label><input id="eaSt" value="${esc(a.status)}"></div></div><div id="eaW"></div>
    <div class="foot">${a0 ? `<button class="btn red" id="eaD">🗑️</button><span class="sp"></span>` : ""}<button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="eaSv">💾 ${L("حفظ", "Save")}</button></div>`, "", "dlg2");
  $("eaS").onclick = () => { const g = $("eaG").value; $("eaA").value = GROUPS.includes(g) ? nextAddCode(g) : nextAddCodeRange(g); };
  const chk = () => { const d = Store.list("addcodes").filter(x => x.add_code === $("eaA").value.trim() && x.id !== a.id); $("eaW").innerHTML = d.length ? `<div class="sum bad">⚠ ${L("الكود الإضافي مستخدم لـ", "Code used by")}: ${esc(d.map(x => x.item).join(", "))}</div>` : ""; };
  $("eaA").oninput = chk; chk();
  if ($("eaD")) $("eaD").onclick = async () => { if (!await ask(L("حذف الكود؟", "Delete?"))) return; if (await saveMaster("addcodes", a0, a0, `${L("حذف كود إضافي", "Delete extra code")} ${a.add_code}`, "del")) { closeDlg("dlg2"); route(true); } };
  $("eaSv").onclick = async () => {
    const n = { ...a, grp: $("eaG").value, add_code: $("eaA").value.trim(), item: $("eaI").value.trim(), unit: $("eaU").value.trim(), name: $("eaN").value.trim(), pname: $("eaP").value.trim(), status: $("eaSt").value.trim() || "سليم" };
    if (!n.add_code || !n.item) return toast(L("أدخل الكود الإضافي وكود الصنف", "Enter both codes"));
    n.id = `${n.item}|${n.add_code}`;
    if (await saveMaster("addcodes", n, a0, `${L("كود إضافي", "Extra code")} ${n.add_code} → ${n.item}`)) {
      const p = Store.get("products", n.item); if (p && p.add_code !== n.add_code && (isAdmin() || can("m.direct"))) await Store.put("products", { ...p, add_code: n.add_code });
      closeDlg("dlg2"); route(true);
    }
  };
}
/* ---------- استيراد الأكواد الإضافية من ملف المتكامل (بيانات الأصناف - كود إضافي) ---------- */
const AC_OK = "سليم", AC_DUP = "كود إضافي مكرر", AC_DUPN = "كود صنف مكرر", AC_RANGE = "خارج نطاق الترقيم المقترح", AC_NOCODE = "منتج حالي بدون كود إضافي";
const grpOfAdd = (code, item) => { const p = Store.get("products", item); if (p) return p.grp; const c = String(code); if (c.length !== 5) return "Other"; return { "10": "Granular", "11": "Soluble", "12": "Liquid", "13": "Intermediate", "14": "Tablets" }[c.slice(0, 2)] || "Other"; };
// إعادة حساب حالة كل كود (مكرر / اسم مكرر / خارج النطاق / سليم)
function acStatuses(list) {
  const byA = new Map(), byN = new Map();
  // المكرر = نفس الكود تماماً؛ الأسماء المتشابهة بأكواد مختلفة ليست مكررة
  list.forEach(a => { if (a.add_code) byA.set(codeKey(a.add_code), (byA.get(codeKey(a.add_code)) || 0) + 1); const n = codeKey(a.item); if (n) byN.set(n, (byN.get(n) || 0) + 1); });
  list.forEach(a => {
    if (!a.add_code) a.status = AC_NOCODE;
    else if (byA.get(codeKey(a.add_code)) > 1) a.status = AC_DUP;
    else if (byN.get(codeKey(a.item)) > 1) a.status = AC_DUPN;
    else if (!/^1[0-4]\d{3}$/.test(a.add_code) && GROUPS.includes(a.grp)) a.status = AC_RANGE;
    else a.status = AC_OK;
    if (a.resolved_from && a.status === a.resolved_from) a.status = AC_OK; // ملاحظة سبق تمييزها كمعالجة
  });
  return list;
}
async function importAddCodes() {
  const file = await pickFile(".csv,.txt,.xlsx,.xls"); if (!file) return;
  let rows;
  try { rows = await readErpTable(file); } catch (e) { return toast("⚠ " + e.message, 5000); }
  const h = findHeader(rows, ["إضاف", "كود الصنف"]) || findHeader(rows, ["add", "item"]);
  if (!h) return toast(L("لم أجد صف العناوين (كود صنف إضافى / اسم الصنف / كود الصنف)", "Header row not found"), 6000);
  const iA = colOf(h.head, "كود صنف إضافى", "كود صنف اضافى", "كود إضافي", "add code"), iN = colOf(h.head, "اسم الصنف", "name"), iI = colOf(h.head, "كود الصنف", "item code"), iU = colOf(h.head, "الوحدة", "unit");
  if (iA < 0 || iI < 0) return toast(L("الأعمدة المطلوبة غير موجودة", "Required columns missing"), 5000);
  const old = Store.list("addcodes"), oldBy = new Map(old.map(a => [a.id, a]));
  const inFile = [];
  h.body.forEach(r => { const ac = cleanCell(r[iA]), it = cleanCell(r[iI]); if (!it || !/\d/.test(ac)) return; const id = `${it}|${ac}`; const o = oldBy.get(id) || {}; inFile.push({ ...o, id, item: it, add_code: ac, name: cleanCell(r[iN]) || o.name || "", unit: iU >= 0 ? cleanCell(r[iU]) : (o.unit || ""), grp: o.grp || grpOfAdd(ac, it), in_prod: !!Store.get("products", it), proposed: o.proposed || ac, pname: o.pname || "", src: "erp", erp_at: today() }); });
  if (!inFile.length) return toast(L("لا توجد أكواد في الملف", "No codes in the file"), 5000);
  // منتجات الموقع التي ليس لها كود في الملف
  const itemsInFile = new Set(inFile.map(a => a.item));
  const noCode = Store.list("products").filter(p => !itemsInFile.has(p.code)).map(p => ({ id: `${p.code}|`, item: p.code, add_code: "", name: p.name, unit: p.unit, grp: p.grp, in_prod: true, proposed: nextAddCode(p.grp), pname: p.name, src: "site" }));
  const next = acStatuses([...inFile, ...noCode]);
  const nextBy = new Map(next.map(a => [a.id, a]));
  const added = next.filter(a => !oldBy.has(a.id)), removed = old.filter(a => !nextBy.has(a.id));
  const changed = next.filter(a => { const o = oldBy.get(a.id); return o && (o.name !== a.name || o.unit !== a.unit || o.status !== a.status); });
  const dups = next.filter(a => a.status === AC_DUP), dupN = next.filter(a => a.status === AC_DUPN);
  const prodUpd = Store.list("products").map(p => { const m = inFile.filter(a => a.item === p.code); return m.length === 1 && m[0].add_code !== p.add_code ? { ...p, add_code: m[0].add_code, _old: p.add_code } : null; }).filter(Boolean);
  const li = (arr, f) => arr.slice(0, 30).map(f).join("") + (arr.length > 30 ? `<div class="note">… +${arr.length - 30}</div>` : "");
  const b = openDlg(`📥 ${L("استيراد الأكواد الإضافية من المتكامل", "Import additional codes from ERP")}`, `
    <p class="note">${esc(file.name)} • ${L("صف العناوين", "Header row")} ${h.idx + 1}</p>
    <div class="kpis">
      <div class="kpi main"><div class="l">${L("أكواد في الملف", "Codes in file")}</div><div class="v">${inFile.length}</div></div>
      <div class="kpi k4"><div class="l">${L("جديدة", "New")}</div><div class="v">${added.length}</div></div>
      <div class="kpi k1"><div class="l">${L("تغيّر اسمها أو حالتها", "Changed")}</div><div class="v">${changed.length}</div></div>
      <div class="kpi k3"><div class="l">${L("ستُحذف (غير موجودة في الملف)", "Removed (not in file)")}</div><div class="v">${removed.length}</div></div>
      <div class="kpi k6"><div class="l">${L("كود إضافي مكرر", "Duplicate codes")}</div><div class="v">${dups.length}</div></div>
      <div class="kpi k2"><div class="l">${L("منتجات يتغير كودها الإضافي", "Products code change")}</div><div class="v">${prodUpd.length}</div></div>
    </div>
    ${dups.length ? `<div class="sum bad mt">⚠ ${L("ما زالت هذه الأكواد مكررة في المتكامل (كود إضافي واحد على أكثر من صنف) — يجب تصحيحها هناك:", "Still duplicated in the ERP — fix there:")}${li(dups, a => `<div><code>${esc(a.add_code)}</code> → <code>${esc(a.item)}</code> <span dir="ltr">${esc(a.name)}</span></div>`)}</div>` : `<div class="sum ok mt">✓ ${L("لا توجد أكواد إضافية مكررة", "No duplicate codes")}</div>`}
    ${dupN.length ? `<div class="sum warn">🔁 ${L("أصناف لها أكثر من كود إضافي", "Items with more than one extra code")}: ${dupN.length}${li(dupN, a => `<div><code>${esc(a.add_code)}</code> <code>${esc(a.item)}</code> <span dir="ltr">${esc(a.name)}</span></div>`)}</div>` : ""}
    ${prodUpd.length ? `<div class="sum">🏷️ ${L("تحديث الكود الإضافي للمنتجات", "Product code updates")}:${li(prodUpd, p => `<div><code>${esc(p.code)}</code> ${esc(p._old || "—")} → <b>${esc(p.add_code)}</b></div>`)}</div>` : ""}
    ${noCode.length ? `<div class="sum warn">📦 ${L("منتجات في الموقع ليس لها كود إضافي في الملف", "Site products without a code in the file")}: ${li(noCode, a => `<div><code>${esc(a.item)}</code> <span dir="ltr">${esc(a.name)}</span> — ${L("مقترح", "proposed")} <b>${esc(a.proposed)}</b></div>`)}</div>` : ""}
    ${added.length ? `<details><summary style="cursor:pointer">➕ ${L("الأكواد الجديدة", "New codes")} (${added.length})</summary>${li(added, a => `<div><code>${esc(a.add_code)}</code> <code>${esc(a.item)}</code> <span dir="ltr">${esc(a.name)}</span></div>`)}</details>` : ""}
    ${removed.length ? `<details><summary style="cursor:pointer">➖ ${L("ستُحذف من القائمة", "Will be removed")} (${removed.length})</summary>${li(removed, a => `<div><code>${esc(a.add_code || "—")}</code> <code>${esc(a.item)}</code> <span dir="ltr">${esc(a.name)}</span></div>`)}</details>` : ""}
    <label class="mt" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="aiDel" checked> ${L("حذف الأكواد غير الموجودة في الملف (الملف هو المرجع)", "Remove codes not in the file (file is the reference)")}</label>
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="aiGo">📥 ${L("تأكيد الاستيراد", "Confirm import")}</button></div>`, "mid", "dlg2");
  $("aiGo").onclick = async () => {
    $("aiGo").disabled = true;
    try {
      const del = $("aiDel").checked;
      await Store.putMany("addcodes", next);
      if (del && removed.length) await Store.delMany("addcodes", removed.map(a => a.id));
      for (const p of prodUpd) { const { _old, ...q } = p; await Store.put("products", q); }
      await Store.log("import", "addcodes", file.name, `${inFile.length} ${L("كود", "codes")} • ${L("جديد", "new")} ${added.length} • ${L("محذوف", "removed")} ${del ? removed.length : 0} • ${L("مكرر", "dup")} ${dups.length}`);
      closeDlg("dlg2"); toast(L("✓ تم تحديث الأكواد الإضافية من المتكامل", "✓ Additional codes updated"), 4000); route(true);
    } catch (e) { $("aiGo").disabled = false; toast("⚠ " + (e.message || e), 5000); }
  };
}
function nextAddCodeRange(g) { const base = { Intermediate: 13000, Tablets: 14000, Other: 19000 }[g] || 19000; const used = new Set(Store.list("addcodes").map(a => a.add_code).concat(Store.list("products").map(p => p.add_code))); for (let n = base + 1; n < base + 1000; n++) if (!used.has(String(n))) return String(n); return ""; }
VIEW_FN["codes/scheme"] = (m) => {
  const A = Store.list("addcodes"), P = Store.list("products");
  const rows = SCHEME().map(([r, g, n]) => { const [lo, hi] = r.split("–").map(Number); const used = A.filter(a => num(a.add_code) >= lo && num(a.add_code) <= hi); return { r, g, n, used: used.length, prods: P.filter(p => num(p.add_code) >= lo && num(p.add_code) <= hi).length, next: g === "Intermediate" || g === "Tablets" || g === "Other" ? nextAddCodeRange(g) : nextAddCode(g) }; });
  m.innerHTML = `<div class="card"><h2>🔢 ${L("نظام الترقيم المقترح للأكواد الإضافية", "Proposed additional-code numbering")}</h2>
    <p class="note">${L("كل مجموعة لها نطاق ثابت من 5 أرقام، فيعرف الموظف المجموعة من أول رقمين، ويسهل البحث والتعديل في برنامج المتكامل. الرقم التالي المتاح يُقترح تلقائياً عند إضافة منتج جديد.", "Each group has a fixed 5-digit range so the group is clear from the first two digits; the next free code is suggested when adding a product.")}</p>
    ${tableHtml([{ k: "r", t: L("النطاق", "Range"), f: r => `<code>${esc(r.r)}</code>` }, { k: "n", t: L("المجموعة", "Group"), f: r => `<span class="tag ${r.g}">${esc(r.g)}</span> ${esc(r.n)}` }, { k: "used", t: L("أكواد مستخدمة", "Used codes"), n: 1, d: 0 }, { k: "prods", t: L("منتجات حالية", "Current products"), n: 1, d: 0 }, { k: "next", t: L("التالي المتاح", "Next free"), f: r => `<code>${esc(r.next)}</code>` }], rows)}
    <div class="grid g3 mt">
      <div class="sum"><b>${L("مثال", "Example")}:</b> <code>10015</code> = Granular ${L("المنتج رقم 15", "item 15")}</div>
      <div class="sum"><b>${L("التمييز بين العبوات", "Pack variants")}:</b> ${L("كل عبوة (25 / 50 كجم أو 15 / 20 لتر) لها كود إضافي مستقل لأنها صنف مستقل في المخزن.", "Each pack size gets its own code since it's a separate stock item.")}</div>
      <div class="sum"><b>${L("المكرر", "Duplicates")}:</b> ${L("النظام ينبهك فوراً عند إدخال كود إضافي أو اسم مستخدم من قبل.", "You're warned instantly when entering a used code or name.")}</div></div></div>`;
};
VIEW_FN["codes/review"] = (m) => {
  const R = Store.list("reviews").sort((a, b) => num(a.id) - num(b.id));
  m.innerHTML = `<div class="card"><h2>🔎 ${L("مراجعة البيانات — ملاحظات تحتاج تأكيدك", "Data review — notes needing confirmation")} <span class="tag ${R.filter(r => !r.done).length ? "amber" : "green"}">${R.filter(r => !r.done).length} / ${R.length}</span></h2>
    <p class="note">${L("ملاحظات ظهرت أثناء نقل الفورمات من المستندات الممسوحة. اكتب الرد واعتمده بعلامة ✓ بعد التأكد.", "Notes raised while transcribing the scanned BOMs. Answer and tick when confirmed.")}</p><div id="rvList"></div></div>`;
  $("rvList").innerHTML = R.map(r => `<div class="sum ${r.done ? "ok" : "warn"}" style="display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:start"><input type="checkbox" data-rv="${esc(r.id)}" ${r.done ? "checked" : ""} ${editable() ? "" : "disabled"} style="width:20px;height:20px;margin-top:3px"><div><span class="tag">${esc(r.kind)}</span> <code>${esc(r.ref)}</code><div style="margin:4px 0;font-weight:500">${esc(r.text)}</div>${editable() ? `<input class="fld" style="width:100%" data-ans="${esc(r.id)}" value="${esc(r.answer || "")}" placeholder="${L("الرد / القرار…", "Answer / decision…")}">` : r.answer ? `<div>↩ ${esc(r.answer)}</div>` : ""}${r.done_by ? `<div class="note">✓ ${esc(r.done_by)} • ${dt(r.done_at)}</div>` : ""}</div></div>`).join("") || `<div class="empty">${L("لا توجد ملاحظات", "No notes")}</div>`;
  $$("[data-rv]", m).forEach(c => c.onchange = async () => { const r = { ...Store.get("reviews", c.dataset.rv) }; r.done = c.checked; r.answer = $$(`[data-ans="${r.id}"]`, m)[0]?.value || r.answer; r.done_by = me.full_name; r.done_at = nowIso(); await Store.put("reviews", r); await Store.log("review", "reviews", r.ref, (r.done ? "✓ " : "↺ ") + r.text.slice(0, 80) + (r.answer ? " — " + r.answer : "")); route(true); });
  $$("[data-ans]", m).forEach(i => i.onchange = async () => { const r = { ...Store.get("reviews", i.dataset.ans), answer: i.value }; await Store.put("reviews", r); toast(L("✓ تم حفظ الرد", "✓ Saved")); });
};

/* ============================ الأرشيف ============================ */
const AF = { q: "", from: yearStart(), to: "", grp: "", st: "" };
VIEW_FN["archive"] = (m) => {
  m.innerHTML = `<div class="card"><h2>🗂️ ${L("أرشيف المواد المنفذة — الكميات المنتجة والمنصرفة", "Archive — produced vs issued")} ${exportBar("arc")}</h2>
    <div class="toolbar"><input type="search" class="grow" id="arQ" placeholder="${L("بحث: رقم الأمر، المنتج، الكود الإضافي، رقم التشغيلة، رقم المتكامل…", "Search…")}" value="${esc(AF.q)}">
      <select id="arG"><option value="">${L("كل المجموعات", "All groups")}</option>${GROUPS.map(g => `<option ${AF.grp === g ? "selected" : ""}>${g}</option>`).join("")}</select>
      <select id="arS"><option value="">${L("تم الإنتاج + المرحل", "Produced + posted")}</option><option value="done" ${AF.st === "done" ? "selected" : ""}>${L("تم الإنتاج (لم يرحل)", "Produced (not posted)")}</option><option value="posted" ${AF.st === "posted" ? "selected" : ""}>${L("مرحل للمتكامل", "Posted")}</option></select>
      <label>${L("من", "From")} <input type="date" id="arF" value="${AF.from}"></label><label>${L("إلى", "To")} <input type="date" id="arT" value="${AF.to}"></label></div>
    <div class="kpis" id="arK"></div><div id="arList" class="mt"></div></div>
    <div class="card"><h2>🧪 ${L("إجمالي الخامات المنصرفة للأوامر المعروضة", "Total materials issued for shown orders")} ${exportBar("arm")}</h2><div id="arMat"></div></div>`;
  const cols = [{ k: "no", t: L("رقم الأمر", "Order"), f: r => `<code>${esc(r.no)}</code>` }, { k: "done_date", t: L("تاريخ الإنتاج", "Produced on") }, { k: "product", t: L("الكود", "Code"), f: r => `<code>${esc(r.product)}</code>` }, { k: "pname", t: L("المنتج", "Product"), f: r => `<span dir="ltr">${esc(r.pname)}</span>` }, { k: "grp", t: L("المجموعة", "Group") }, { k: "fno", t: L("فورمة", "F"), c: 1 }, { k: "batch", t: L("التشغيلة", "Batch") }, { k: "qty", t: L("المخطط كجم", "Planned kg"), n: 1, d: 0, sum: 1 }, { k: "produced", t: L("المنتج كجم", "Produced kg"), n: 1, d: 0, sum: 1 }, { k: "var", t: L("الفرق %", "Var %"), n: 1, d: 1, f: r => `<b style="color:${Math.abs(r.var) > 2 ? "var(--red)" : "var(--green)"}">${fmt(r.var, 1)}%</b>` }, { k: "rawPlan", t: L("خامات مخططة", "Raw planned"), n: 1, d: 1, sum: 1 }, { k: "rawAct", t: L("خامات منصرفة", "Raw issued"), n: 1, d: 1, sum: 1 }, { k: "packs", t: L("عبوات", "Packs"), n: 1, d: 0, sum: 1 }, { k: "erp_no", t: L("رقم المتكامل", "ERP no") }, { k: "status", t: L("الحالة", "Status"), f: r => stageTag(r.status), x: r => stageName(r.status) }];
  const mcols = [{ k: "item", t: L("الصنف", "Item"), f: r => `<code>${esc(r.item)}</code>` }, { k: "desc", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.desc)}</span>` }, { k: "unit", t: L("الوحدة", "Unit") }, { k: "req", t: L("المخطط", "Planned"), n: 1, d: 2, sum: 1 }, { k: "act", t: L("المنصرف فعلياً", "Issued"), n: 1, d: 2, sum: 1 }, { k: "diff", t: L("الفرق", "Diff"), n: 1, d: 2, sum: 1 }];
  let rows = [], mrows = [];
  const draw = () => {
    rows = Store.list("orders").filter(o => (AF.st ? o.status === AF.st : ["done", "posted"].includes(o.status)))
      .filter(o => { const d = o.done_date || o.date; return (!AF.from || d >= AF.from) && (!AF.to || d <= AF.to); })
      .filter(o => !AF.grp || o.grp === AF.grp || (Store.get("products", o.product) || {}).grp === AF.grp)
      .filter(o => searchMatch(AF.q, o.no, o.product, prodName(o.product), o.batch, o.erp_no, addCodeOf(o.product)))
      .map(o => { const kg = l => l.typ === "raw" && l.unit !== "PCS" && l.issue; const p = Store.get("products", o.product) || {}; return { ...o, pname: prodName(o.product), grp: p.grp || o.grp, done_date: o.done_date || o.date, var: o.qty ? (num(o.produced) - o.qty) / o.qty * 100 : 0, rawPlan: o.lines.filter(kg).reduce((a, l) => a + l.req, 0), rawAct: o.lines.filter(kg).reduce((a, l) => a + num(l.actual), 0), packs: o.produced_packs ?? (p.pack_kg ? num(o.produced) / p.pack_kg : 0) }; })
      .sort((a, b) => String(b.done_date).localeCompare(String(a.done_date)));
    const tot = (k) => rows.reduce((a, r) => a + num(r[k]), 0);
    $("arK").innerHTML = `<div class="kpi main"><div class="l">${L("أوامر منفذة", "Orders")}</div><div class="v">${rows.length}</div></div><div class="kpi k5"><div class="l">${L("إجمالي المنتج (كجم)", "Produced (kg)")}</div><div class="v">${fmt(tot("produced"))}</div></div><div class="kpi k3"><div class="l">${L("إجمالي الخامات المنصرفة (كجم)", "Raw issued (kg)")}</div><div class="v">${fmt(tot("rawAct"))}</div></div><div class="kpi k1"><div class="l">${L("إجمالي العبوات", "Packs")}</div><div class="v">${fmt(tot("packs"))}</div></div>` + GROUPS.map((g, i) => `<div class="kpi k${[2, 4, 6][i]}"><div class="l">${g}</div><div class="v">${fmt(rows.filter(r => r.grp === g).reduce((a, r) => a + num(r.produced), 0))}</div><div class="s">${L("كجم", "kg")}</div></div>`).join("");
    mountTable($("arList"), cols, rows, { click: r => showOrder(r.id), total: 1, empty: L("لا توجد أوامر منفذة في هذه الفترة", "No executed orders in this period") });
    const mm = new Map(); rows.forEach(o => o.lines.filter(l => l.issue).forEach(l => { const r = mm.get(l.item) || { item: l.item, desc: l.desc, unit: l.unit, req: 0, act: 0 }; r.req += l.req; r.act += num(l.actual); mm.set(l.item, r); }));
    mrows = [...mm.values()].map(r => ({ ...r, diff: r.act - r.req })).sort((a, b) => a.item.localeCompare(b.item));
    mountTable($("arMat"), mcols, mrows, { total: 1, click: r => moveHistory(r.item, S().store_raw) });
  };
  $("arQ").oninput = debounce(() => { AF.q = $("arQ").value.trim(); draw(); });
  $("arG").onchange = () => { AF.grp = $("arG").value; draw(); }; $("arS").onchange = () => { AF.st = $("arS").value; draw(); };
  $("arF").onchange = () => { AF.from = $("arF").value; draw(); }; $("arT").onchange = () => { AF.to = $("arT").value; draw(); };
  draw();
  wireExport(m, "arc", () => ({ title: L("أرشيف المواد المنفذة", "Executed orders archive"), sub: `${AF.from || ""} → ${AF.to || today()}`, file: "Archive", cols: cols.map(c => ({ ...c, f: null })), rows }));
  wireExport(m, "arm", () => ({ title: L("الخامات المنصرفة للأوامر المنفذة", "Materials issued for executed orders"), sub: `${AF.from || ""} → ${AF.to || today()}`, file: "Archive_Materials", cols: mcols.map(c => ({ ...c, f: null })), rows: mrows }));
};
