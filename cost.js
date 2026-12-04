"use strict";
/* =====================================================================
   أسعار الخامات وتكلفة المنتجات النهائية
   - مصدر الأسعار: تقرير المتكامل «أرصدة المخازن _ كمية / قيمة» (نوع الرصيد: آخر ترحيل) ← زر Excel ← ملف CSV
   - سجل prices: {id: كود الصنف, item, name, store, erp_unit, erp_cost (سعر المتكامل لوحدته), price (سعر وحدة الموقع: كجم أو حبة),
                  prev (السعر السابق), src: "erp"|"manual", at, report_date, by}
   - تكلفة المنتج للطن = Σ (كمية الخامة في الفورمة لكل 1000 كجم × سعر وحدتها) + تكاليف إضافية للطن (من الإعدادات)
   ===================================================================== */
const canCost = () => isAdmin() || can("v.cost");
const canPrice = () => isAdmin() || can("s.price");
const priceRec = item => Store.get("prices", item);
const priceOf = item => { const p = priceRec(item); return p && p.price != null ? num(p.price) : null; };
const costExtraT = () => num(S().cost_extra_t);

// تكلفة فورمة: لكل سطر الكمية للطن والسعر والقيمة
function formulaCost(f, p) {
  const lines = (f.lines || []).map(l => {
    const m = matOf(l.item) || {}, typ = l.typ || m.typ || "raw", water = typ === "water";
    const pr = water ? 0 : priceOf(l.item);
    const gone = !water && !Store.get("materials", l.item) && !Store.get("products", l.item);
    return { item: l.item, name: l.desc || m.name || "", typ, unit: l.unit || m.unit || "", qty: num(l.qty), price: pr, value: pr == null ? 0 : num(l.qty) * pr, missing: pr == null, gone };
  });
  const matT = lines.reduce((a, l) => a + l.value, 0), extraT = costExtraT(), t = matT + extraT, kg = t / 1000;
  const lpk = p ? litersOf(p, 1) : 0;
  lines.forEach(l => l.share = t ? l.value / t * 100 : 0);
  return { lines, matT, extraT, t, kg, pack: p && num(p.pack_kg) ? kg * num(p.pack_kg) : null, liter: lpk ? kg / lpk : null, missing: lines.filter(l => l.missing) };
}
const defFormula = code => formulasOf(code).find(x => x.is_default) || formulasOf(code)[0];

function costRows() {
  return productsSorted().filter(p => p.active !== false).map(p => {
    const f = defFormula(p.code), c = f ? formulaCost(f, p) : null, erp = priceOf(p.code);
    return { item: p.code, add_code: p.add_code || addCodeOf(p.code), name: p.name, grp: p.grp, pack: p.pack, pack_kg: p.pack_kg, unit: p.unit, fno: f ? f.fno : "", fname: f ? f.name : "",
      kg: c ? c.kg : null, packC: c ? c.pack : null, t: c ? c.t : null, liter: c ? c.liter : null, miss: c ? c.missing.length : null, gone: c ? c.lines.filter(l => l.gone).length : 0, erp_kg: erp, diff: c && erp ? (c.kg - erp) / erp * 100 : null,
      fc: formulasOf(p.code).map(x => { const k = formulaCost(x, p); return { fno: x.fno, name: x.name, def: f && x.id === f.id, kg: k.kg, pack: k.pack, t: k.t, liter: k.liter, miss: k.missing.length }; }) };
  });
}

/* ---------- استيراد الأسعار من تقرير «أرصدة المخازن كمية / قيمة» ---------- */
function parseValueReport(rows) {
  let store = null, head = null, date = "";
  const out = [];
  rows.forEach(r => {
    const c = r.map(cleanCell);
    const di = c.findIndex(x => /حتى\s*تاريخ|في\s*تاريخ/.test(x)); if (di >= 0 && c[di + 1]) date = c[di + 1];
    const si = c.findIndex(x => /^كود\s*المخزن/.test(x)); if (si >= 0) { store = c[si + 1]; return; }
    if (/^كود\s*الصنف$/.test(c[0])) { head = { add: c.findIndex(x => /ال?[اإ]?ضاف/.test(x)), name: c.findIndex(x => /اسم\s*الصنف/.test(x)), unit: c.findIndex(x => /^الوحدة/.test(x)), qty: c.findIndex(x => /رصيد/.test(x)), cost: c.findIndex(x => /سعر\s*التكلفة|التكلفة/.test(x)), val: c.findIndex(x => /^القيمة/.test(x)) }; return; }
    if (!store || !head || !c[0] || /^[اإ]جمال/.test(c[2] || "")) return;
    const n = i => i >= 0 ? Number(String(c[i] || "").replace(/,/g, "")) : NaN;
    const cost = n(head.cost), unit = c[head.unit] || "";
    if (!unit || !isFinite(cost)) return;
    out.push({ store, item: c[0], add_code: head.add >= 0 ? c[head.add] : "", name: c[head.name] || "", unit, qty: n(head.qty), erp_cost: cost, value: n(head.val) });
  });
  return { date, rows: out };
}
async function importPrices() {
  if (!canPrice()) return toast(L("لا تملك صلاحية تحديث الأسعار", "No permission"));
  const file = await pickFile(".csv,.txt,.xlsx,.xls"); if (!file) return;
  let parsed;
  try { parsed = parseValueReport(await readErpTable(file)); } catch (e) { return toast("⚠ " + e.message, 5000); }
  if (!parsed.rows.length) return toast(L("الملف ليس تقرير «أرصدة المخازن _ كمية / قيمة» أو لا يحتوي أصنافاً", "Not a store quantity/value report"), 6000);
  const known = c => Store.get("products", c) || Store.get("materials", c);
  // سعر وحدة الموقع = سعر وحدة المتكامل ÷ (عدد وحدات الموقع في وحدة المتكامل) — طن ÷1000، عبوة/سطل ÷ وزن العبوة
  // الصنف قد يتكرر في أكثر من مخزن (تقرير الشركة بالكامل): نجمعه في سطر واحد بمتوسط مرجح = إجمالي القيمة ÷ إجمالي الكمية
  const grp = new Map();
  parsed.rows.forEach(r => { const g = grp.get(r.item); if (!g) grp.set(r.item, { ...r, stores: [r.store], rows: [r] }); else { g.stores.push(r.store); g.rows.push(r); } });
  const merged = [...grp.values()].map(g => {
    if (g.rows.length === 1) return { ...g, store: g.store };
    const pos = g.rows.filter(r => r.qty > 0 && r.value > 0), q = pos.reduce((a, r) => a + r.qty, 0), v = pos.reduce((a, r) => a + r.value, 0);
    const cost = q > 0 ? v / q : Math.max(...g.rows.map(r => r.erp_cost));
    const main = g.rows.find(r => known(r.item) && String(r.store) === String(S().store_raw)) || g.rows[0];
    return { ...main, erp_cost: round(cost, 4), qty: g.rows.reduce((a, r) => a + (r.qty || 0), 0), value: g.rows.reduce((a, r) => a + (r.value || 0), 0), store: main.store, stores: g.stores };
  });
  const dupN = merged.filter(r => r.stores.length > 1).length;
  // نحفظ سعر كل الأصناف (حتى غير الموجودة في الموقع) لاستخدامها عند تصحيح أكواد الفورمات أو إضافة أصناف جديدة
  const keep = merged.map(r => { const f = erpToSite(r.item, r.unit, 1) || 1; return { ...r, price: round(r.erp_cost / f, 6) }; });
  const skip = [];
  const noPrice = keep.filter(r => !(r.erp_cost > 0));
  const use = keep.filter(r => r.erp_cost > 0);
  const changed = use.filter(r => { const p = priceRec(r.item); return !p || round(num(p.price), 4) !== round(r.price, 4); });
  const unit = it => (Store.get("materials", it) || {}).unit || "K.G";
  openDlg(`💲 ${L("تحديث الأسعار من المتكامل", "Update prices from the ERP")}`, `
    <p class="note">${esc(file.name)}${parsed.date ? ` • ${L("حتى تاريخ", "As of")} <b>${esc(parsed.date)}</b>` : ""} • ${L("سعر التكلفة حسب آخر ترحيل", "Cost price as of last posting")}</p>
    <div class="kpis">
      <div class="kpi main"><div class="l">${L("أصناف بأسعار", "Items with prices")}</div><div class="v">${use.length}</div></div>
      <div class="kpi k4"><div class="l">${L("أسعار تغيرت", "Changed")}</div><div class="v">${changed.length}</div></div>
      <div class="kpi k3"><div class="l">${L("سعرها صفر (تجاهل)", "Zero cost (ignored)")}</div><div class="v">${noPrice.length}</div></div>
      <div class="kpi"><div class="l">${L("ليست في الموقع (تجاهل)", "Not in site (ignored)")}</div><div class="v">${skip.length}</div></div>
      <div class="kpi"><div class="l">${L("أصناف بالمتكامل ليست في الموقع (سعرها محفوظ)", "ERP items not in site (price kept)")}</div><div class="v">${use.filter(r => !known(r.item)).length}</div></div>
      ${dupN ? `<div class="kpi"><div class="l">${L("أصناف في أكثر من مخزن (متوسط مرجح)", "Items in several stores (weighted avg)")}</div><div class="v">${dupN}</div></div>` : ""}
    </div>
    <div class="tw mt" style="max-height:340px;overflow:auto"><table><thead><tr><th>${L("الصنف", "Item")}</th><th>${L("سعر المتكامل", "ERP cost")}</th><th>${L("سعر وحدة الموقع", "Site unit price")}</th><th>${L("السابق", "Previous")}</th><th>${L("التغير", "Change")}</th></tr></thead><tbody>
      ${changed.filter(r => known(r.item)).slice(0, 250).map(r => { const p = priceRec(r.item), pv = p ? num(p.price) : null, ch = pv ? (r.price - pv) / pv * 100 : null; return `<tr><td><code>${esc(r.item)}</code> <small dir="ltr">${esc(r.name)}</small></td><td class="n">${fmt(r.erp_cost, 2)} / ${esc(r.unit)}</td><td class="n"><b>${fmt(r.price, 4)}</b> / ${esc(unit(r.item))}</td><td class="n">${pv != null ? fmt(pv, 4) : "—"}</td><td class="n" style="color:${ch > 0 ? "var(--red)" : "var(--green)"}">${ch != null ? fmt(ch, 1) + "%" : L("جديد", "new")}</td></tr>`; }).join("") || `<tr><td colspan="5" class="note">${L("لا يوجد تغيير عن آخر تحديث", "No change since last update")}</td></tr>`}
    </tbody></table></div>
    ${skip.length ? `<details class="mt"><summary style="cursor:pointer">${L("أصناف في الملف وليست في الموقع", "Items not in the site")} (${skip.length})</summary>${skip.map(r => `<div><code>${esc(r.item)}</code> <span dir="ltr">${esc(r.name)}</span> — ${fmt(r.erp_cost, 2)} / ${esc(r.unit)}</div>`).join("")}</details>` : ""}
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="ipGo">💲 ${L("تأكيد تحديث الأسعار", "Confirm update")}</button></div>`, "mid", "dlg2");
  $("ipGo").onclick = async () => {
    $("ipGo").disabled = true;
    try {
      const at = nowIso();
      await Store.putMany("prices", use.map(r => { const p = priceRec(r.item); return { id: r.item, item: r.item, name: r.name, store: r.store, stores: r.stores, in_site: !!known(r.item), erp_unit: r.unit, erp_cost: r.erp_cost, price: r.price, ...withHist(p, r.price, at, "erp"), src: "erp", at, report_date: parsed.date, file: file.name, by: me.full_name }; }));
      await Store.put("sync", { id: "prices", at, kept: use.length, changed: changed.length, file: file.name, report_date: parsed.date, by: me.full_name });
      await Store.log("import", "prices", file.name, `${L("تحديث الأسعار من المتكامل", "ERP price update")} • ${use.length} ${L("صنف", "items")} • ${L("تغير", "changed")} ${changed.length}`);
      closeDlg("dlg2"); toast(L("✓ تم تحديث الأسعار", "✓ Prices updated"), 4000); route(true);
    } catch (e) { $("ipGo").disabled = false; toast("⚠ " + (e.message || e), 5000); }
  };
}
function pricesBanner() {
  const s = Store.get("sync", "prices");
  if (!s) return `<div class="sum warn">💲 ${L("لم يتم استيراد أسعار بعد — صدّر تقرير «أرصدة المخازن _ كمية / قيمة» (آخر ترحيل، مخزن 11 إلى 12) من المتكامل بزر Excel ثم اضغط «تحديث الأسعار».", "No prices yet — export the ERP “store balances qty/value” report and press “Update prices”.")}</div>`;
  const days = (Date.now() - new Date(s.at).getTime()) / 864e5;
  return `<div class="sum ${days > 31 ? "warn" : "ok"}">💲 ${L("آخر تحديث للأسعار", "Prices last updated")}: <b>${dt(s.at)}</b> • ${s.kept} ${L("صنف", "items")} • ${esc(s.by || "")}${s.report_date ? ` • ${L("تقرير حتى", "report as of")} ${esc(s.report_date)}` : ""}</div>`;
}
/* ---------- تصحيح كود صنف داخل كل الفورمات (مثال: 121DAPJ ← 111DAPJ) ---------- */
// أكواد شكاير في الفورمات القديمة ← كودها في المتكامل (حسب الاسم في تقرير الأرصدة)
const CODE_FIX = { "11212306": "112123006", "1121230625": "11212300625", "11215388": "112153808", "11216406": "112164006", "11218185125": "1121818525", "11223230": "1122323" };
const canFixCode = () => isAdmin() || can("m.direct");
// اقتراحات: صنف في فورمة بدون سعر، وله صنف آخر بنفس الاسم وله سعر
function codeFixSuggestions() {
  const used = new Map(); Store.list("formulas").forEach(f => (f.lines || []).forEach(l => { if (l.typ !== "water") used.set(l.item, (used.get(l.item) || 0) + 1); }));
  const out = [];
  used.forEach((n, it) => {
    if (priceOf(it) != null) return;
    const m = Store.get("materials", it); if (!m) return;
    const twin = Store.list("materials").find(x => x.code !== it && norm(x.name) === norm(m.name) && priceOf(x.code) != null);
    if (twin) return out.push({ from: it, to: twin.code, name: m.name, n });
    const k = CODE_FIX[it]; if (k && priceOf(k) != null) out.push({ from: it, to: k, name: (priceRec(k) || {}).name || m.name, n });
  });
  return out;
}
async function replaceFormulaCode(from, to) {
  from = String(from || "").trim(); to = String(to || "").trim();
  if (!from || !to || from === to) return false;
  let tm = Store.get("materials", to) || Store.get("products", to), newMat = null;
  if (!tm) {
    const pr = priceRec(to);
    if (!pr) { toast(`${L("الكود غير موجود في الموقع ولا في آخر ملف أسعار", "Code not found in site or last price file")}: ${to}`, 5000); return false; }
    const pcs = /حب|رول|pc/i.test(pr.erp_unit || ""), old = Store.get("materials", from) || {};
    newMat = { code: to, name: pr.name || old.name || to, unit: pcs ? "PCS" : "K.G", typ: pcs ? "pack" : (old.typ || "raw"), store: num(pr.store) || 12, issue: true, min_qty: 0, active: true, notes: L("أضيف من ملف أسعار المتكامل", "Added from ERP price file") };
    tm = newMat;
  }
  const fs = Store.list("formulas").filter(f => (f.lines || []).some(l => l.item === from));
  if (!fs.length) { toast(`${L("الكود غير مستخدم في أي فورمة", "Code not used in any formula")}: ${from}`, 4000); return false; }
  if (!await ask(L(`استبدال ${from} بـ ${to} في ${fs.length} فورمة؟`, `Replace ${from} with ${to} in ${fs.length} formula(s)?`))) return false;
  const nm = tm.name || "";
  if (newMat) { await Store.put("materials", { ...newMat, id: newMat.code }); await Store.log("create", "materials", newMat.code, L("صنف جديد من ملف أسعار المتكامل", "New item from ERP price file")); }
  await Store.putMany("formulas", fs.map(f => ({ ...f, lines: f.lines.map(l => l.item === from ? { ...l, item: to, desc: nm || l.desc } : l) })));
  await Store.log("update", "formulas", from + " → " + to, `${L("تصحيح كود في الفورمات", "Code corrected in formulas")}: ${from} → ${to} (${fs.length}): ${fs.map(f => f.product + "/" + f.fno).join(", ")}`);
  toast(`✓ ${L("تم تصحيح الكود في", "Code corrected in")} ${fs.length} ${L("فورمة", "formulas")}`, 4000);
  return true;
}
async function askFixCode() {
  const from = await askText(L("الكود الخطأ الموجود في الفورمات:", "Wrong code used in formulas:"), ""); if (!from) return;
  const to = await askText(L("الكود الصحيح (كما في المتكامل):", "Correct code (as in the ERP):"), ""); if (!to) return;
  if (await replaceFormulaCode(from, to)) route(true);
}
function codeFixBanner() {
  if (!canFixCode()) return "";
  const sg = codeFixSuggestions(); if (!sg.length) return "";
  return `<div class="sum warn">🔁 ${L("أكواد في الفورمات بدون سعر، ولها صنف بنفس الاسم في المتكامل:", "Formula codes without a price that have a same-name ERP item:")} ${sg.map(x => `<button class="btn sm" data-fix="${esc(x.from)}|${esc(x.to)}">${esc(x.from)} ← ${esc(x.to)} <small dir="ltr">${esc(x.name)}</small> (${x.n})</button>`).join(" ")}</div>`;
}
function wireCodeFix(m) { $$("[data-fix]", m).forEach(bt => bt.onclick = async () => { const [a, b] = bt.dataset.fix.split("|"); if (await replaceFormulaCode(a, b)) route(true); }); if ($("cxFix")) $("cxFix").onclick = askFixCode; }
const noCost = m => { m.innerHTML = `<div class="card"><div class="sum warn">🔒 ${L("لا تملك صلاحية عرض التكاليف والأسعار", "You can't view costs and prices")}</div></div>`; };

/* ---------- شاشة أسعار الخامات ---------- */
// سجل تاريخ السعر داخل سجل الصنف: hist = [{at, price, src}] — يضاف سطر فقط عند تغير السعر
function withHist(p, price, at, src) {
  const h = [...((p && p.hist) || (p && p.price != null ? [{ at: p.at, price: num(p.price), src: p.src || "erp" }] : []))];
  const last = h[h.length - 1];
  if (!last || round(num(last.price), 6) !== round(num(price), 6)) h.push({ at, price: round(num(price), 6), src });
  const changed = !!last && round(num(last.price), 6) !== round(num(price), 6);
  return { hist: h.slice(-120), prev: changed ? last.price : (p ? p.prev ?? null : null), prev_at: changed ? last.at : (p ? p.prev_at ?? null : null), chg_at: changed ? at : (p ? p.chg_at || null : null) };
}
const histOf = it => { const p = priceRec(it); return p ? (p.hist || (p.price != null ? [{ at: p.at, price: num(p.price) }] : [])) : []; };
// السعر في تاريخ معين = آخر سعر مسجل قبل نهاية هذا اليوم
const priceAt = (it, d) => { const h = histOf(it).filter(x => String(x.at).slice(0, 10) <= d); return h.length ? num(h[h.length - 1].price) : null; };

const CPF = { q: "", f: "all", typ: "", from: "", to: "" };
VIEW_FN["raw/prices"] = m => {
  if (!canCost()) return noCost(m);
  VIEW_LIVE = false;
  const used = new Set(); Store.list("formulas").forEach(f => (f.lines || []).forEach(l => used.add(l.item)));
  const pf = CPF.from, pt = CPF.to || today();
  const all = Store.list("materials").filter(x => x.typ !== "water").map(x => {
    const p = priceRec(x.code) || {}, cur = p.price ?? null;
    // التغير: خلال الفترة المحددة إن وُجدت، وإلا مقارنة بالسعر السابق
    let base = null, now = cur;
    if (pf) { base = priceAt(x.code, addDays(pf, -1)) ?? (histOf(x.code)[0] || {}).price ?? null; now = priceAt(x.code, pt) ?? cur; }
    else base = p.prev ?? null;
    const chg = base && now != null && num(base) ? (num(now) - num(base)) / num(base) * 100 : null;
    return { item: x.code, name: x.name, typ: x.typ, unit: x.unit, price: cur, erp_cost: p.erp_cost ?? null, erp_unit: p.erp_unit || "", prev: base, chg: chg && Math.abs(chg) > 0.0001 ? chg : null, src: p.src || "", at: p.at || "", used: used.has(x.code), nh: histOf(x.code).length };
  }).sort((a, b) => String(a.item).localeCompare(String(b.item)));
  const F = {
    all: () => true, nop: r => r.price == null, miss: r => r.price == null && r.used, up: r => r.chg > 0, down: r => r.chg < 0, manual: r => r.src === "manual", used: r => r.used
  };
  const base = all.filter(r => !CPF.typ || r.typ === CPF.typ);
  const chips = [["all", L("الكل", "All")], ["nop", "⛔ " + L("بدون سعر", "No price")], ["miss", "⚠️ " + L("بدون سعر ومستخدمة في فورمة", "No price, used in a formula")], ["up", "📈 " + L("زاد سعرها", "Price up")], ["down", "📉 " + L("نقص سعرها", "Price down")], ["manual", "✍️ " + L("أسعار يدوية", "Manual prices")], ["used", "🧪 " + L("مستخدمة في الفورمات", "Used in formulas")]];
  m.innerHTML = `<div class="card"><h2>💲 ${L("أسعار الخامات ومواد التعبئة", "Raw & packing prices")} <span class="act">${canPrice() ? `<button class="btn sm green" id="cpImp">💲 ${L("تحديث الأسعار", "Update prices")}</button><button class="btn sm" id="cpSave" disabled>💾 ${L("حفظ الأسعار اليدوية", "Save manual prices")}</button>` : ""}${canFixCode() ? `<button class="btn sm" id="cxFix">🔁 ${L("تصحيح كود في الفورمات", "Fix a code in formulas")}</button>` : ""}<button class="btn sm ghost" onclick="go('fg','cost')">🧮 ${L("تكلفة المنتجات", "Product costs")}</button>${exportBar("cp")}</span></h2>
    ${pricesBanner()}${codeFixBanner()}
    <div class="chips" id="cpCh">${chips.map(c => `<button class="chip ${CPF.f === c[0] ? "on" : ""}" data-f="${c[0]}">${esc(c[1])}<span class="n">${base.filter(F[c[0]]).length}</span></button>`).join("")}</div>
    <div class="toolbar mt"><input type="search" class="grow" id="cpQ" placeholder="${L("بحث بالكود أو الاسم…", "Search…")}" value="${esc(CPF.q)}">
      <select id="cpTy"><option value="">${L("كل الأنواع", "All types")}</option>${[...new Set(all.map(r => r.typ))].map(t => `<option value="${esc(t)}" ${CPF.typ === t ? "selected" : ""}>${esc(typName(t))}</option>`).join("")}</select>
      <label>${L("التغير من", "Change from")} <input type="date" id="cpF" value="${esc(CPF.from)}"></label><label>${L("إلى", "To")} <input type="date" id="cpT2" value="${esc(CPF.to)}"></label>
      ${CPF.from || CPF.to ? `<button class="btn xs ghost" id="cpClr">✕ ${L("مسح الفترة", "Clear period")}</button>` : ""}</div>
    <div id="cpT"></div>
    <p class="note">${L("السعر بوحدة الموقع: للكيلو للخامات، وللحبة لمواد التعبئة. حدد فترة لمعرفة الزيادة أو النقص خلالها. اضغط 📈 بجانب أي صنف لعرض خط سعره.", "Price per site unit. Pick a period to see increases/decreases in it. Press 📈 next to an item for its price line.")}</p></div>`;
  const edits = new Map(); let rows = [];
  const cols = [
    { k: "item", t: L("الكود", "Code"), f: r => `<code>${esc(r.item)}</code>` }, { k: "name", t: L("الاسم", "Name"), f: r => `<span dir="ltr">${esc(r.name)}</span>` },
    { k: "typN", t: L("النوع", "Type"), x: r => typName(r.typ), f: r => esc(typName(r.typ)) }, { k: "unit", t: L("الوحدة", "Unit") },
    { k: "erp_cost", t: L("سعر المتكامل", "ERP cost"), n: 1, d: 2, f: r => r.erp_cost != null ? `${fmt(r.erp_cost, 2)} <small>/ ${esc(r.erp_unit)}</small>` : "—" },
    { k: "price", t: L("سعر الوحدة", "Unit price"), n: 1, d: 4, f: r => canPrice() ? `<input class="q mini" type="number" min="0" step="any" data-pr="${esc(r.item)}" value="${r.price ?? ""}">` : r.price != null ? fmt(r.price, 4) : "—" },
    { k: "prev", t: pf ? L("السعر في بداية الفترة", "Price at period start") : L("السعر السابق", "Previous"), n: 1, d: 4 },
    { k: "chg", t: L("التغير %", "Change %"), n: 1, d: 1, f: r => r.chg ? `<b style="color:${r.chg > 0 ? "var(--red)" : "var(--green)"}">${r.chg > 0 ? "▲" : "▼"} ${fmt(Math.abs(r.chg), 1)}%</b>` : "" },
    { k: "srcN", t: L("المصدر", "Source"), x: r => r.src === "erp" ? L("المتكامل", "ERP") : r.src ? L("يدوي", "Manual") : "", f: r => r.src === "erp" ? L("المتكامل", "ERP") : r.src ? `✍️ ${L("يدوي", "Manual")}` : `<span class="note">—</span>` },
    { k: "at", t: L("آخر تحديث", "Updated"), f: r => r.at ? dt(r.at) : "", x: r => r.at ? dt(r.at) : "" },
    { k: "h", t: "", noX: 1, f: r => r.nh ? `<button class="btn xs ghost" data-h="${esc(r.item)}" title="${L("خط السعر", "Price line")}">📈 ${r.nh}</button>` : "" }
  ];
  const draw = () => {
    rows = base.filter(F[CPF.f] || F.all).filter(r => searchMatch(CPF.q, r.item, r.name)).sort((a, b) => CPF.f === "up" ? b.chg - a.chg : CPF.f === "down" ? a.chg - b.chg : 0);
    mountTable($("cpT"), cols, rows, { rowCls: r => r.price == null && r.used ? "warn" : "", empty: L("لا توجد أصناف", "No items") });
    $$("[data-pr]", m).forEach(i => i.oninput = () => { edits.set(i.dataset.pr, i.value === "" ? null : num(i.value)); $("cpSave").disabled = false; $("cpSave").textContent = `💾 ${L("حفظ الأسعار اليدوية", "Save manual prices")} (${edits.size})`; });
    $$("[data-h]", m).forEach(bt => bt.onclick = () => showPriceHist(bt.dataset.h));
  };
  draw();
  const re = () => VIEW_FN["raw/prices"](m);
  $$("#cpCh .chip").forEach(c => c.onclick = () => { CPF.f = c.dataset.f; re(); });
  $("cpQ").oninput = debounce(() => { CPF.q = $("cpQ").value.trim(); draw(); });
  $("cpTy").onchange = () => { CPF.typ = $("cpTy").value; re(); };
  $("cpF").onchange = () => { CPF.from = $("cpF").value; re(); };
  $("cpT2").onchange = () => { CPF.to = $("cpT2").value; re(); };
  if ($("cpClr")) $("cpClr").onclick = () => { CPF.from = CPF.to = ""; re(); };
  if ($("cpImp")) $("cpImp").onclick = importPrices;
  wireCodeFix(m);
  if ($("cpSave")) $("cpSave").onclick = async () => {
    const at = nowIso(), put = [], del = [];
    edits.forEach((v, it) => { const p = priceRec(it), x = Store.get("materials", it) || {}; if (v == null) { if (p) del.push(it); } else put.push({ ...(p || {}), id: it, item: it, name: x.name || (p || {}).name || "", price: v, ...withHist(p, v, at, "manual"), src: "manual", at, by: me.full_name }); });
    if (put.length) await Store.putMany("prices", put);
    for (const it of del) await Store.del("prices", it);
    await Store.log("update", "prices", "manual", `${L("أسعار يدوية", "Manual prices")}: ${[...edits.keys()].join(", ")}`);
    toast(`✓ ${L("تم حفظ الأسعار", "Prices saved")} (${edits.size})`); re();
  };
  wireExport(m, "cp", () => ({ title: L("أسعار الخامات ومواد التعبئة", "Raw & packing prices"), sub: pf ? `${L("التغير من", "Change from")} ${pf} ${L("إلى", "to")} ${pt}` : L("حتى تاريخ", "As of") + " " + today(), file: "Prices", cols: cols.filter(c => !c.noX).map(c => ({ ...c, f: null })), rows }));
};

// خط سعر صنف خلال فترة
function showPriceHist(it, from, to) {
  const x = Store.get("materials", it) || Store.get("products", it) || {}, h = histOf(it);
  from = from || (h[0] ? String(h[0].at).slice(0, 10) : addDays(today(), -365)); to = to || today();
  const pts = h.filter(p => String(p.at).slice(0, 10) >= from && String(p.at).slice(0, 10) <= to);
  const start = priceAt(it, addDays(from, -1)), first = start ?? (pts[0] || {}).price, last = pts.length ? pts[pts.length - 1].price : start;
  const chg = first && last != null ? (last - first) / first * 100 : null;
  const vals = pts.map(p => num(p.price)), mx = vals.length ? Math.max(...vals) : null, mn = vals.length ? Math.min(...vals) : null;
  openDlg(`📈 ${it} — ${x.name || ""}`, `
    <div class="toolbar"><label>${L("من", "From")} <input type="date" id="phF" value="${esc(from)}"></label><label>${L("إلى", "To")} <input type="date" id="phT" value="${esc(to)}"></label></div>
    <div class="kpis mt">
      <div class="kpi"><div class="l">${L("السعر في البداية", "Start price")}</div><div class="v">${first != null ? fmt(first, 4) : "—"}</div></div>
      <div class="kpi main"><div class="l">${L("السعر في النهاية", "End price")}</div><div class="v">${last != null ? fmt(last, 4) : "—"}</div></div>
      <div class="kpi ${chg > 0 ? "k3" : "k4"}"><div class="l">${L("مقدار التغير", "Change")}</div><div class="v">${chg != null ? (chg > 0 ? "▲ " : chg < 0 ? "▼ " : "") + fmt(Math.abs(chg), 1) + "%" : "—"}</div><div class="s">${first != null && last != null ? fmt(last - first, 4) + " / " + esc(x.unit || "K.G") : ""}</div></div>
      <div class="kpi"><div class="l">${L("أعلى / أقل", "Max / Min")}</div><div class="v" style="font-size:1rem">${mx != null ? fmt(mx, 4) + " / " + fmt(mn, 4) : "—"}</div></div>
    </div>
    <div style="height:300px" class="mt"><canvas id="phC"></canvas></div>
    <div id="phL" class="mt"></div>
    <p class="note">${L("كل نقطة = تحديث غيّر السعر (من ملف المتكامل أو يدوياً). تاريخ الأسعار يبدأ من أول استيراد.", "Each point is an update that changed the price. History starts at the first import.")}</p>`, "wide");
  if (pts.length && window.Chart) new Chart($("phC"), { type: "line", data: { labels: pts.map(p => String(p.at).slice(0, 10)), datasets: [{ label: `${it} / ${x.unit || "K.G"}`, data: vals, borderColor: "#1C5596", backgroundColor: "rgba(28,85,150,.12)", fill: true, tension: .25, pointRadius: 4, stepped: false }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } });
  else $("phC").parentNode.innerHTML = `<div class="sum">${L("لا توجد تغييرات في هذه الفترة", "No changes in this period")}</div>`;
  mountTable($("phL"), [{ k: "d", t: L("التاريخ", "Date") }, { k: "price", t: L("السعر", "Price"), n: 1, d: 4 }, { k: "c", t: L("التغير %", "Change %"), n: 1, d: 1 }, { k: "srcN", t: L("المصدر", "Source") }],
    pts.map((p, i) => { const pv = i ? pts[i - 1].price : start; return { d: dt(p.at), price: p.price, c: pv ? (p.price - pv) / pv * 100 : null, srcN: p.src === "manual" ? L("يدوي", "Manual") : L("المتكامل", "ERP") }; }).reverse(), { short: 1 });
  $("phF").onchange = $("phT").onchange = () => showPriceHist(it, $("phF").value, $("phT").value);
}

/* ---------- شاشة تكلفة المنتجات النهائية ---------- */
const CFq = { q: "", grp: "", f: "all", u: "kg" };
const CU = () => ({ kg: [L("الكيلو", "kg"), 3], pack: [L("العبوة", "pack"), 2], t: [L("الطن", "tonne"), 2], liter: [L("اللتر", "liter"), 3] });
VIEW_FN["fg/cost"] = m => {
  if (!canCost()) return noCost(m);
  VIEW_LIVE = false;
  const all = costRows(), grps = [...new Set(all.map(r => r.grp).filter(Boolean))];
  const withC = all.filter(r => r.kg != null), miss = all.filter(r => r.miss);
  const maxF = Math.max(1, ...all.map(r => r.fc.length)), u = CFq.u, ud = CU()[u][1];
  const FF = { all: () => true, miss: r => r.miss, multi: r => r.fc.length > 1, cheaper: r => r.fc.length > 1 && r.fc.some(x => !x.def && !x.miss && x.kg < r.kg - 1e-9), diff: r => r.diff != null && Math.abs(r.diff) > 10, nof: r => r.kg == null };
  const fchips = [["all", L("الكل", "All")], ["multi", "🧪 " + L("أكثر من فورمة", "Several formulas")], ["cheaper", "💡 " + L("فورمة أرخص من الافتراضية", "Cheaper than default")], ["miss", "⚠️ " + L("ينقصها سعر", "Missing a price")], ["diff", "↕️ " + L("فرق عن المتكامل > 10%", "Diff vs ERP > 10%")], ["nof", L("بدون فورمة", "No formula")]];
  m.innerHTML = `<div class="card"><h2>🧮 ${L("تكلفة المنتجات النهائية", "Finished product costs")} <span class="act">${canPrice() ? `<button class="btn sm green" id="cfImp">💲 ${L("تحديث الأسعار", "Update prices")}</button>` : ""}${canFixCode() ? `<button class="btn sm" id="cxFix">🔁 ${L("تصحيح كود في الفورمات", "Fix a code in formulas")}</button>` : ""}<button class="btn sm ghost" onclick="go('raw','prices')">💲 ${L("أسعار الخامات", "Raw prices")}</button>${exportBar("cf")}</span></h2>
    ${pricesBanner()}${codeFixBanner()}
    <div class="kpis">
      <div class="kpi main"><div class="l">${L("منتجات محسوبة", "Products costed")}</div><div class="v">${withC.length}</div></div>
      <div class="kpi k3"><div class="l">${L("ينقصها سعر خامة", "Missing a price")}</div><div class="v">${miss.length}</div></div>
      <div class="kpi"><div class="l">${L("تكاليف إضافية للطن", "Extra cost per tonne")}</div><div class="v">${isAdmin() ? `<input class="q mini" id="cfX" type="number" min="0" step="any" value="${costExtraT() || ""}" placeholder="0" style="width:110px">` : fmt(costExtraT(), 2)}</div><div class="s">${L("تشغيل / عمالة / كهرباء (اختياري)", "Labour / power / overhead (optional)")}</div></div>
    </div>
    <div class="chips mt" id="cfCh">${fchips.map(c => `<button class="chip ${CFq.f === c[0] ? "on" : ""}" data-f="${c[0]}">${esc(c[1])}<span class="n">${all.filter(r => (!CFq.grp || r.grp === CFq.grp) && FF[c[0]](r)).length}</span></button>`).join("")}</div>
    <div class="toolbar mt"><input type="search" class="grow" id="cfQ" placeholder="${L("بحث بالكود أو الاسم أو الكود الإضافي…", "Search…")}" value="${esc(CFq.q)}"><select id="cfG"><option value="">${L("كل المجموعات", "All groups")}</option>${grps.map(g => `<option ${CFq.grp === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
      <label>${L("مقارنة الفورمات بتكلفة", "Compare formulas per")} <select id="cfU">${Object.entries(CU()).map(([k, v]) => `<option value="${k}" ${u === k ? "selected" : ""}>${esc(v[0])}</option>`).join("")}</select></label></div>
    <div id="cfT"></div>
    <p class="note">${L("التكلفة محسوبة من الفورمة الافتراضية لكل منتج: كمية كل خامة ومادة تعبئة لكل طن × سعرها. اضغط على أي منتج لعرض تفاصيل التكلفة واختيار فورمة أخرى. «تكلفة المتكامل» هي سعر تكلفة المنتج التام في تقرير الأرصدة للمقارنة.", "Cost from each product's default formula: qty per tonne × price. Click a product for the breakdown. “ERP cost” is the finished-goods cost in the ERP report, for comparison.")}</p></div>`;
  let rows = [];
  const cols = [
    { k: "item", t: L("الكود", "Code"), f: r => `<code>${esc(r.item)}</code>` }, { k: "add_code", t: L("الكود الإضافي", "Extra code") },
    { k: "name", t: L("المنتج", "Product"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, { k: "grp", t: L("المجموعة", "Group") },
    { k: "fno", t: L("الفورمة", "Formula"), c: 1 },
    // مقارنة كل فورمات المنتج جنباً إلى جنب بالوحدة المختارة — الأخضر الأرخص والأحمر الأغلى
    ...Array.from({ length: maxF }, (_, i) => ({ k: "f" + (i + 1), t: `${L("فورمة", "Formula")} ${i + 1} / ${CU()[u][0]}`, n: 1, d: ud, x: r => { const v = r.fc[i]; return v ? v[u] : null; },
      f: r => { const v = r.fc[i]; if (!v || v[u] == null) return ""; const vs = r.fc.filter(z => !z.miss).map(z => z[u]).filter(z => z != null), best = Math.min(...vs), worst = Math.max(...vs);
        return `<span class="${v.miss ? "" : vs.length > 1 && v[u] === best ? "best" : vs.length > 1 && v[u] === worst ? "worst" : ""}" title="${esc(v.name || "")}">${!v.miss && vs.length > 1 && v[u] === best ? "🟢 " : ""}<b>${fmt(v[u], ud)}</b>${v.def ? ` <small>★</small>` : ""}${v.miss ? ` <small class="worst">⚠${v.miss}</small>` : ""}</span>`; } })),
    ...(maxF > 1 ? [{ k: "save", t: L("الوفر بأرخص فورمة", "Saving with cheapest"), n: 1, d: ud, x: r => { const vs = r.fc.filter(z => !z.miss).map(z => z[u]).filter(z => z != null); return vs.length > 1 ? Math.max(...vs) - Math.min(...vs) : null; },
      f: r => { const vs = r.fc.filter(z => !z.miss).map(z => z[u]).filter(z => z != null); if (vs.length < 2) return ""; const d = Math.max(...vs) - Math.min(...vs), b = r.fc.find(z => !z.miss && z[u] === Math.min(...vs)); return `${fmt(d, ud)} <small>(${fmt(d / Math.max(...vs) * 100, 1)}%) → ${L("ف", "F")}${b.fno}</small>`; } }] : []),
    { k: "kg", t: L("تكلفة الكيلو", "Cost / kg"), n: 1, d: 3, f: r => r.kg != null ? `<b>${fmt(r.kg, 3)}</b>` : "—" },
    { k: "packC", t: L("تكلفة العبوة", "Cost / pack"), n: 1, d: 2, f: r => r.packC != null ? `<b>${fmt(r.packC, 2)}</b><br><small>${esc(r.pack || "")}</small>` : "—" },
    { k: "liter", t: L("تكلفة اللتر", "Cost / liter"), n: 1, d: 3, f: r => r.liter != null ? fmt(r.liter, 3) : "" },
    { k: "t", t: L("تكلفة الطن", "Cost / tonne"), n: 1, d: 2 },
    { k: "erp_kg", t: L("تكلفة المتكامل / كجم", "ERP cost / kg"), n: 1, d: 3 },
    { k: "diff", t: L("الفرق %", "Diff %"), n: 1, d: 1, f: r => r.diff != null ? `<span style="color:${Math.abs(r.diff) > 10 ? "var(--red)" : "inherit"}">${fmt(r.diff, 1)}%</span>` : "" },
    { k: "miss", t: L("أسعار ناقصة", "Missing prices"), n: 1, d: 0, f: r => r.miss ? `<span class="tag ro-low">⚠️ ${r.miss}</span>` : r.kg != null ? "✓" : `<span class="note">${L("لا فورمة", "No formula")}</span>` },
  ];
  const draw = () => {
    rows = all.filter(r => (!CFq.grp || r.grp === CFq.grp) && (FF[CFq.f] || FF.all)(r) && searchMatch(CFq.q, r.item, r.name, r.add_code));
    mountTable($("cfT"), cols, rows, { click: r => showCost(r.item), rowCls: r => r.miss ? "warn" : "", empty: L("لا توجد منتجات", "No products") });
    $("cfT").classList.add("fcmp");
  };
  draw();
  $("cfQ").oninput = debounce(() => { CFq.q = $("cfQ").value.trim(); draw(); });
  $("cfG").onchange = () => { CFq.grp = $("cfG").value; VIEW_FN["fg/cost"](m); };
  $("cfU").onchange = () => { CFq.u = $("cfU").value; VIEW_FN["fg/cost"](m); };
  $$("#cfCh .chip").forEach(c => c.onclick = () => { CFq.f = c.dataset.f; VIEW_FN["fg/cost"](m); });
  if ($("cfImp")) $("cfImp").onclick = importPrices;
  wireCodeFix(m);
  if ($("cfX")) $("cfX").onchange = async () => { await Store.put("settings", { ...S(), id: "main", cost_extra_t: num($("cfX").value) }); await Store.log("update", "settings", "cost_extra_t", `${L("تكاليف إضافية للطن", "Extra cost per tonne")}: ${num($("cfX").value)}`); toast(L("✓ تم الحفظ", "✓ Saved")); VIEW_FN["fg/cost"](m); };
  wireExport(m, "cf", () => ({ title: L("تكلفة المنتجات النهائية", "Finished product costs"), sub: L("حتى تاريخ", "As of") + " " + today(), file: "Product_Costs", cols: cols.map(c => ({ ...c, f: null })), rows: rows.map(r => ({ ...r, ...Object.fromEntries(Array.from({ length: maxF }, (_, i) => ["f" + (i + 1), r.fc[i] ? r.fc[i][u] : null])) })), landscape: true }));
};

function costDocHtml(p, f, c) {
  const n = (v, d) => `<td style="direction:ltr;text-align:end">${v == null ? "—" : fmt(v, d)}</td>`;
  return docHtml(L("تكلفة منتج", "Product cost sheet"), `
    <div class="kv"><div><b>${L("كود المنتج", "Product code")}</b>${esc(p.code)}</div><div><b>${L("المنتج", "Product")}</b><span dir="ltr">${esc(p.name)}</span></div><div><b>${L("الفورمة", "Formula")}</b>${esc(f.fno)} — ${esc(f.name || "")}</div>
      <div><b>${L("العبوة", "Pack")}</b>${esc(p.pack || "")}${p.pack_kg ? ` (${fmt(p.pack_kg, 2)} ${L("كجم", "kg")})` : ""}</div><div><b>${L("تاريخ الأسعار", "Prices as of")}</b>${esc((Store.get("sync", "prices") || {}).report_date || dt((Store.get("sync", "prices") || {}).at || ""))}</div><div><b>${L("المجموعة", "Group")}</b>${esc(p.grp || "")}</div></div>
    <table><thead><tr><th>#</th><th>${L("كود الصنف", "Item")}</th><th>${L("اسم الصنف", "Description")}</th><th>${L("الكمية للطن", "Qty / tonne")}</th><th>${L("الوحدة", "Unit")}</th><th>${L("سعر الوحدة", "Unit price")}</th><th>${L("القيمة للطن", "Value / tonne")}</th><th>%</th></tr></thead>
    <tbody>${c.lines.map((l, i) => `<tr><td>${i + 1}</td><td style="direction:ltr">${esc(l.item)}</td><td style="direction:ltr;text-align:start">${esc(l.name)}</td>${n(l.qty, 3)}<td>${esc(l.unit)}</td>${l.typ === "water" ? `<td>—</td>` : n(l.price, 4)}${n(l.value, 2)}${n(l.share, 1)}</tr>`).join("")}
      ${c.extraT ? `<tr><td></td><td></td><td>${L("تكاليف إضافية", "Extra costs")}</td><td></td><td></td><td></td>${n(c.extraT, 2)}<td></td></tr>` : ""}
      <tr style="font-weight:800"><td colspan="6">${L("إجمالي تكلفة الطن", "Total cost per tonne")}</td>${n(c.t, 2)}<td></td></tr></tbody></table>
    <div class="kv mt"><div><b>${L("تكلفة الكيلو", "Cost per kg")}</b>${fmt(c.kg, 3)}</div>${c.pack != null ? `<div><b>${L("تكلفة العبوة", "Cost per pack")} (${esc(p.pack || "")})</b>${fmt(c.pack, 2)}</div>` : ""}${c.liter != null ? `<div><b>${L("تكلفة اللتر", "Cost per liter")}</b>${fmt(c.liter, 3)}</div>` : ""}<div><b>${L("تكلفة الطن", "Cost per tonne")}</b>${fmt(c.t, 2)}</div></div>
    ${c.missing.length ? `<p style="color:#b00;font-size:12px">⚠ ${L("أصناف بدون سعر (محسوبة صفراً)", "Items without a price (counted as zero)")}: ${c.missing.map(l => esc(l.item)).join(", ")}</p>` : ""}`, { code: p.add_code || addCodeOf(p.code), sub: today() });
}
function showCost(code, fno) {
  const p = Store.get("products", code); if (!p) return;
  const fs = formulasOf(code); if (!fs.length) return toast(L("لا توجد فورمة لهذا المنتج", "No formula for this product"));
  const f = fs.find(x => String(x.fno) === String(fno)) || defFormula(code), c = formulaCost(f, p), erp = priceOf(code);
  const b = openDlg(`🧮 ${code} — ${p.name}`, `
    <div class="row"><label>${L("الفورمة", "Formula")} <select id="scF">${fs.map(x => `<option value="${x.fno}" ${x.fno === f.fno ? "selected" : ""}>${x.fno} — ${esc(x.name || "")}</option>`).join("")}</select></label><span class="sp"></span>
      ${can("x.export") ? `<button class="btn ghost sm" data-a="pdf">📕 PDF</button><button class="btn ghost sm" data-a="xlsx">📗 Excel</button><button class="btn ghost sm" data-a="print">🖨️</button>` : ""}${can("x.whatsapp") ? `<button class="btn wa sm" data-a="wa">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}</div>
    <div class="kpis mt">
      <div class="kpi main"><div class="l">${L("تكلفة الكيلو", "Cost / kg")}</div><div class="v">${fmt(c.kg, 3)}</div></div>
      ${c.pack != null ? `<div class="kpi k4"><div class="l">${L("تكلفة العبوة", "Cost / pack")}</div><div class="v">${fmt(c.pack, 2)}</div><div class="s">${esc(p.pack || "")}</div></div>` : ""}
      ${c.liter != null ? `<div class="kpi k5"><div class="l">${L("تكلفة اللتر", "Cost / liter")}</div><div class="v">${fmt(c.liter, 3)}</div></div>` : ""}
      <div class="kpi k1"><div class="l">${L("تكلفة الطن", "Cost / tonne")}</div><div class="v">${fmt(c.t, 2)}</div></div>
      ${erp ? `<div class="kpi"><div class="l">${L("تكلفة المتكامل / كجم", "ERP cost / kg")}</div><div class="v">${fmt(erp, 3)}</div><div class="s">${L("الفرق", "Diff")} ${fmt((c.kg - erp) / erp * 100, 1)}%</div></div>` : ""}
    </div>
    ${c.missing.length ? `<div class="sum warn">⚠️ ${L("أصناف بدون سعر محسوبة صفراً", "Items without a price counted as zero")}: ${c.missing.map(l => `<code>${esc(l.item)}</code>`).join(" ")} — <a href="#raw/prices" onclick="closeDlg()">${L("إضافة سعر", "Add price")}</a></div>` : ""}
    ${fs.length > 1 ? `<h3 class="mt">${L("مقارنة الفورمات", "Formula comparison")}</h3><div id="scC"></div>` : ""}
    <h3 class="mt">${L("تفاصيل الفورمة", "Formula breakdown")} ${f.fno}</h3><div id="scL"></div>`, "wide");
  const cols = [{ k: "item", t: L("الكود", "Code"), f: r => `<code>${esc(r.item)}</code>` }, { k: "name", t: L("الصنف", "Item"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, { k: "qty", t: L("الكمية للطن", "Qty / tonne"), n: 1, d: 3 }, { k: "unit", t: L("الوحدة", "Unit") },
    { k: "price", t: L("سعر الوحدة", "Unit price"), n: 1, d: 4, f: r => r.typ === "water" ? "—" : r.gone ? `<span class="tag ro-out">⛔ ${L("صنف محذوف", "Deleted item")}</span>` : r.missing ? `<span class="tag ro-low">${L("بدون سعر", "No price")}</span>` : fmt(r.price, 4) }, { k: "value", t: L("القيمة للطن", "Value / tonne"), n: 1, d: 2, sum: 1 }, { k: "share", t: "%", n: 1, d: 1 }];
  mountTable($("scL"), cols, c.lines, { total: 1 });
  if (fs.length > 1) {
    const cmp = fs.map(x => { const k = formulaCost(x, p); return { fno: x.fno, name: x.name || "", kg: k.kg, pack: k.pack, liter: k.liter, t: k.t, miss: k.missing.length, def: x.id === (defFormula(code) || {}).id }; });
    const ok = cmp.filter(x => !x.miss), best = ok.length ? Math.min(...ok.map(x => x.kg)) : null;
    cmp.forEach(x => x.vs = best && !x.miss ? (x.kg - best) / best * 100 : null);
    mountTable($("scC"), [{ k: "fno", t: L("الفورمة", "Formula"), f: r => `<b>${r.fno}</b>${r.def ? " ★" : ""}${String(r.fno) === String(f.fno) ? " 👁" : ""}` }, { k: "name", t: L("الاسم", "Name") },
      { k: "kg", t: L("تكلفة الكيلو", "Cost / kg"), n: 1, d: 3, f: r => `<b style="color:${!r.miss && r.kg === best ? "var(--green)" : "inherit"}">${!r.miss && r.kg === best ? "🟢 " : ""}${fmt(r.kg, 3)}</b>${r.miss ? ` <small style="color:var(--red)">(${L("غير مكتملة", "incomplete")})</small>` : ""}` },
      ...(p.pack_kg ? [{ k: "pack", t: `${L("تكلفة العبوة", "Cost / pack")} (${p.pack || ""})`, n: 1, d: 2 }] : []), ...(cmp[0].liter != null ? [{ k: "liter", t: L("تكلفة اللتر", "Cost / liter"), n: 1, d: 3 }] : []),
      { k: "t", t: L("تكلفة الطن", "Cost / tonne"), n: 1, d: 2 }, { k: "vs", t: L("أغلى من الأرخص بـ", "Above cheapest"), n: 1, d: 1, f: r => r.miss ? "⚠" : r.vs ? `+${fmt(r.vs, 1)}%` : "—" },
      { k: "miss", t: L("أسعار ناقصة", "Missing"), n: 1, d: 0, f: r => r.miss ? `<span class="tag ro-low">⚠️ ${r.miss}</span>` : "✓" }], cmp, { click: r => showCost(code, r.fno) });
  }
  $("scF").onchange = () => showCost(code, $("scF").value);
  const file = `Cost_${code}_F${f.fno}`;
  $$("[data-a]", b).forEach(x => x.onclick = () => {
    const a = x.dataset.a;
    if (a === "pdf") savePdf(withDoc(() => costDocHtml(p, f, c)), file);
    else if (a === "print") printDoc(withDoc(() => costDocHtml(p, f, c)));
    else if (a === "xlsx") exportXlsx(file, cols.map(k => ({ ...k, f: null })), c.lines, `${L("تكلفة منتج", "Product cost")} ${code} — ${L("تكلفة الكيلو", "Cost/kg")} ${fmt(c.kg, 3)}`);
    else if (a === "wa") sendWhatsApp(withDoc(() => costDocHtml(p, f, c)), file, withDoc(() => `${L("تكلفة منتج", "Product cost")} ${code} ${p.name}\n${L("الكيلو", "kg")}: ${fmt(c.kg, 3)}${c.pack != null ? `\n${L("العبوة", "pack")} ${p.pack}: ${fmt(c.pack, 2)}` : ""}${c.liter != null ? `\n${L("اللتر", "liter")}: ${fmt(c.liter, 3)}` : ""}\n${L("الطن", "tonne")}: ${fmt(c.t, 2)}`), "");
  });
}
