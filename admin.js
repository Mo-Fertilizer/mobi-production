"use strict";
/* =====================================================================
   مركز التقارير + الإدارة (طلبات الاعتماد، المستخدمون، الإعدادات، السجل)
   ===================================================================== */
const RP = { from: monthStart(), to: today(), grp: "", q: "" };
const inRange = d => (!RP.from || d >= RP.from) && (!RP.to || d <= RP.to);
const grpOk = code => !RP.grp || (Store.get("products", code) || {}).grp === RP.grp;
const C = (k, t, o = {}) => ({ k, t, ...o });
const REPORTS = () => [
  // ---------- حد الطلب ----------
  { id: "fg.reorder", sec: "fg", t: L("المنتجات المطلوب إنتاجها (تحت حد الطلب)", "Finished goods to produce (below minimum)"), d: L("الرصيد مقابل الحد الأدنى والكمية المقترحة", "Balance vs minimum and suggested qty"), run() {
    return { cols: [C("item", L("الكود", "Code")), C("add_code", L("الكود الإضافي", "Extra code")), C("name", L("المنتج", "Product")), C("grp", L("المجموعة", "Group")), C("bal", L("الرصيد كجم", "Balance kg"), { n: 1, d: 0 }), C("min_qty", L("الحد الأدنى", "Minimum"), { n: 1, d: 0 }), C("need", L("الكمية المقترحة", "Suggested"), { n: 1, d: 0, sum: 1 }), C("stN", L("الحالة", "Status"))],
      rows: reorderRows("fg").filter(r => ["out", "low"].includes(r.st) && (!RP.grp || r.grp === RP.grp)).map(r => ({ ...r, stN: RO_ST()[r.st][0] })) };
  } },
  { id: "raw.reorder", sec: "raw", t: L("الخامات ومواد التعبئة المطلوبة (تحت حد الطلب)", "Raw & packing below minimum"), d: L("مع الاستهلاك الشهري وعدد أيام التغطية", "With monthly use and days of cover"), run() {
    return { cols: [C("item", L("الكود", "Code")), C("name", L("الاسم", "Name")), C("typN", L("النوع", "Type")), C("unit", L("الوحدة", "Unit")), C("bal", L("الرصيد", "Balance"), { n: 1, d: 2 }), C("use", L("استهلاك شهري", "Monthly use"), { n: 1, d: 1 }), C("days", L("يكفي (يوم)", "Cover (days)"), { n: 1, d: 0 }), C("min_qty", L("الحد الأدنى", "Minimum"), { n: 1, d: 2 }), C("need", L("الكمية المقترحة", "Suggested"), { n: 1, d: 2 }), C("stN", L("الحالة", "Status"))],
      rows: reorderRows("raw").filter(r => ["out", "low"].includes(r.st)).map(r => ({ ...r, typN: typName(r.typ), stN: RO_ST()[r.st][0] })) };
  } },
  { id: "raw.purchase", sec: "raw", t: L("طلبات الشراء في فترة", "Purchase requests in period"), d: L("كل الأصناف المطلوبة وحالة كل طلب", "Requested items and status"), run() {
    const rows = [];
    Store.list("purchase").filter(p => inRange(p.date)).forEach(p => (p.lines || []).forEach(l => rows.push({ no: p.no, date: p.date, item: l.item, name: l.name, qty: l.qty, unit: l.unit, st: prStName(p.status), by: p.created_by_name || "" })));
    return { cols: [C("no", L("رقم الطلب", "No")), C("date", L("التاريخ", "Date")), C("item", L("الكود", "Code")), C("name", L("الصنف", "Item")), C("qty", L("الكمية", "Qty"), { n: 1, d: 2 }), C("unit", L("الوحدة", "Unit")), C("st", L("الحالة", "Status")), C("by", L("بواسطة", "By"))], rows: rows.sort((a, b) => String(b.no).localeCompare(String(a.no))) };
  } },
  // ---------- خطة العمل ----------
  { id: "work.vsActual", sec: "work", t: L("الخطة مقابل الفعلي حسب الأسبوع", "Plan vs actual by week"), d: L("الكمية المخططة والمنتجة ونسبة الإنجاز", "Planned, produced and achievement"), run() {
    const m = new Map();
    plRows(RP.from || "0000", RP.to || "9999").filter(r => r.kind === "prod" && r.st !== "cancelled" && grpOk(r.product)).forEach(r => { const w = weekStartOf(r.date); const x = m.get(w) || { wk: w, to: addDays(w, 6), n: 0, qty: 0, actual: 0, done: 0, late: 0 }; x.n++; x.qty += num(r.qty); x.actual += r.actual; if (r.st === "done") x.done++; if (r.date < today() && r.st !== "done") x.late++; m.set(w, x); });
    return { cols: [C("wk", L("بداية الأسبوع", "Week start")), C("to", L("نهاية الأسبوع", "Week end")), C("n", L("بنود الإنتاج", "Items"), { n: 1, d: 0, sum: 1 }), C("qty", L("المخطط كجم", "Planned kg"), { n: 1, d: 0, sum: 1 }), C("actual", L("المنتج كجم", "Produced kg"), { n: 1, d: 0, sum: 1 }), C("pct", L("نسبة الإنجاز %", "Achieved %"), { n: 1, d: 1 }), C("done", L("منجز", "Done"), { n: 1, d: 0, sum: 1 }), C("late", L("متأخر", "Late"), { n: 1, d: 0, sum: 1 })],
      rows: [...m.values()].sort((a, b) => a.wk.localeCompare(b.wk)).map(x => ({ ...x, pct: x.qty ? x.actual / x.qty * 100 : 0 })) };
  } },
  { id: "work.byProduct", sec: "work", t: L("الخطة مقابل الفعلي حسب المنتج", "Plan vs actual by product"), d: L("لكل منتج في الفترة", "Per product in period"), run() {
    const m = new Map();
    plRows(RP.from || "0000", RP.to || "9999").filter(r => r.kind === "prod" && r.st !== "cancelled" && grpOk(r.product)).forEach(r => { const x = m.get(r.product) || { grp: r.grp, product: r.product, pname: r.pname, n: 0, qty: 0, actual: 0 }; x.n++; x.qty += num(r.qty); x.actual += r.actual; m.set(r.product, x); });
    return { cols: [C("grp", L("المجموعة", "Group")), C("product", L("الكود", "Code")), C("pname", L("المنتج", "Product")), C("n", L("بنود", "Items"), { n: 1, d: 0, sum: 1 }), C("qty", L("المخطط كجم", "Planned kg"), { n: 1, d: 0, sum: 1 }), C("actual", L("المنتج كجم", "Produced kg"), { n: 1, d: 0, sum: 1 }), C("pct", L("نسبة الإنجاز %", "Achieved %"), { n: 1, d: 1 })],
      rows: [...m.values()].map(x => ({ ...x, pct: x.qty ? x.actual / x.qty * 100 : 0 })).sort((a, b) => b.qty - a.qty) };
  } },
  { id: "work.byOwner", sec: "work", t: L("إنجاز الفريق حسب المسئول", "Team completion by owner"), d: L("البنود والمهام لكل شخص", "Items and tasks per person"), run() {
    const m = new Map();
    plRows(RP.from || "0000", RP.to || "9999").filter(r => r.st !== "cancelled").forEach(r => { const k = r.assignee || "—"; const x = m.get(k) || { who: r.who || "—", n: 0, done: 0, progress: 0, postponed: 0, late: 0 }; x.n++; if (r.st === "done") x.done++; if (r.st === "progress") x.progress++; if (r.st === "postponed") x.postponed++; if (r.date < today() && r.st !== "done") x.late++; m.set(k, x); });
    return { cols: [C("who", L("المسئول", "Owner")), C("n", L("إجمالي البنود", "Items"), { n: 1, d: 0, sum: 1 }), C("done", L("منجز", "Done"), { n: 1, d: 0, sum: 1 }), C("progress", L("قيد التنفيذ", "In progress"), { n: 1, d: 0, sum: 1 }), C("postponed", L("مؤجل", "Postponed"), { n: 1, d: 0, sum: 1 }), C("late", L("متأخر", "Late"), { n: 1, d: 0, sum: 1 }), C("pct", L("نسبة الإنجاز %", "Done %"), { n: 1, d: 1 })],
      rows: [...m.values()].map(x => ({ ...x, pct: x.n ? x.done / x.n * 100 : 0 })) };
  } },
  { id: "work.list", sec: "work", t: L("كل بنود الخطة في فترة", "All plan items in period"), d: L("الإنتاج والمهام بالحالة", "Production and tasks with status"), run() {
    return { cols: [C("date", L("التاريخ", "Date")), C("kind", L("النوع", "Type")), C("product", L("الكود", "Code")), C("pname", L("المنتج / المهمة", "Product / task")), C("qty", L("المخطط كجم", "Planned kg"), { n: 1, d: 0, sum: 1 }), C("actual", L("الفعلي كجم", "Actual kg"), { n: 1, d: 0, sum: 1 }), C("order_no", L("أمر الإنتاج", "Order")), C("who", L("المسئول", "Owner")), C("st", L("الحالة", "Status")), C("notes", L("ملاحظات", "Notes"))],
      rows: plRows(RP.from || "0000", RP.to || "9999").filter(r => grpOk(r.product) || r.kind === "task").sort((a, b) => a.date.localeCompare(b.date)).map(r => ({ ...r, kind: PL_KIND()[r.kind], pname: r.kind === "prod" ? r.pname : r.title, st: plStName(r.st) })) };
  } },
  { id: "work.postponed", sec: "work", t: L("المؤجل والمتأخر", "Postponed & overdue"), d: L("لمتابعة أسباب التأخير", "Follow up delays"), run() {
    return { cols: [C("date", L("التاريخ", "Date")), C("pname", L("المنتج / المهمة", "Product / task")), C("qty", L("المخطط كجم", "Planned kg"), { n: 1, d: 0 }), C("who", L("المسئول", "Owner")), C("st", L("الحالة", "Status")), C("late", L("متأخر (يوم)", "Days late"), { n: 1, d: 0 }), C("notes", L("السبب / ملاحظات", "Reason / notes"))],
      rows: plRows(RP.from || "0000", RP.to || "9999").filter(r => r.st === "postponed" || (r.date < today() && !["done", "cancelled"].includes(r.st))).map(r => ({ ...r, pname: r.kind === "prod" ? `${r.product} ${r.pname}` : r.title, st: plStName(r.st), late: Math.max(0, Math.round((new Date(today()) - new Date(r.date)) / 864e5)) })) };
  } },
  // ---------- الإنتاج ----------
  { id: "prod.orders", sec: "prod", t: L("أوامر الإنتاج في فترة", "Orders in period"), d: L("كل الأوامر بمراحلها", "All orders with stage"), run() {
    return { cols: [C("no", L("رقم الأمر", "No")), C("date", L("التاريخ", "Date")), C("product", L("الكود", "Code")), C("pname", L("المنتج", "Product")), C("fno", L("فورمة", "F")), C("batch", L("التشغيلة", "Batch")), C("qty", L("الكمية كجم", "Qty kg"), { n: 1, d: 0, sum: 1 }), C("produced", L("المنتج كجم", "Produced"), { n: 1, d: 0, sum: 1 }), C("st", L("المرحلة", "Stage"))],
      rows: Store.list("orders").filter(o => inRange(o.date) && grpOk(o.product) && searchMatch(RP.q, o.no, o.product, prodName(o.product))).sort((a, b) => String(a.no).localeCompare(String(b.no))).map(o => ({ ...o, pname: prodName(o.product), st: stageName(o.status) })) };
  } },
  { id: "prod.byProduct", sec: "prod", t: L("الإنتاج حسب المنتج", "Production by product"), d: L("المخطط والمنتج فعلياً", "Planned vs produced"), run() {
    const m = new Map();
    Store.list("orders").filter(o => ["done", "posted"].includes(o.status) && inRange(o.done_date || o.date) && grpOk(o.product)).forEach(o => { const r = m.get(o.product) || { product: o.product, pname: prodName(o.product), grp: (Store.get("products", o.product) || {}).grp, n: 0, qty: 0, produced: 0, packs: 0 }; r.n++; r.qty += o.qty; r.produced += num(o.produced); r.packs += num(o.produced_packs); m.set(o.product, r); });
    return { cols: [C("grp", L("المجموعة", "Group")), C("product", L("الكود", "Code")), C("pname", L("المنتج", "Product")), C("n", L("عدد الأوامر", "Orders"), { n: 1, d: 0, sum: 1 }), C("qty", L("المخطط كجم", "Planned"), { n: 1, d: 0, sum: 1 }), C("produced", L("المنتج كجم", "Produced"), { n: 1, d: 0, sum: 1 }), C("packs", L("عبوات", "Packs"), { n: 1, d: 0, sum: 1 })], rows: [...m.values()].sort((a, b) => b.produced - a.produced) };
  } },
  { id: "prod.byGroup", sec: "prod", t: L("الإنتاج حسب المجموعة", "Production by group"), d: "Granular / Liquid / Soluble", run() {
    const rows = GROUPS.map(g => { const os = Store.list("orders").filter(o => ["done", "posted"].includes(o.status) && inRange(o.done_date || o.date) && (Store.get("products", o.product) || {}).grp === g); return { grp: g, n: os.length, produced: os.reduce((a, o) => a + num(o.produced), 0), liters: os.reduce((a, o) => a + litersOf(Store.get("products", o.product), num(o.produced)), 0) }; });
    return { cols: [C("grp", L("المجموعة", "Group")), C("n", L("عدد الأوامر", "Orders"), { n: 1, d: 0, sum: 1 }), C("produced", L("المنتج كجم", "Produced kg"), { n: 1, d: 0, sum: 1 }), C("liters", L("باللتر (للسوائل)", "Liters"), { n: 1, d: 0, sum: 1 })], rows };
  } },
  { id: "prod.byFormula", sec: "prod", t: L("استخدام الفورمات", "Formula usage"), d: L("كم مرة استخدمت كل فورمة", "How often each formula is used"), run() {
    const m = new Map();
    Store.list("orders").filter(o => o.status !== "cancelled" && inRange(o.date) && grpOk(o.product)).forEach(o => { const k = o.formula_id; const r = m.get(k) || { product: o.product, pname: prodName(o.product), fno: o.fno, run: o.run_code, n: 0, qty: 0 }; r.n++; r.qty += o.qty; m.set(k, r); });
    return { cols: [C("product", L("الكود", "Code")), C("pname", L("المنتج", "Product")), C("fno", L("فورمة", "F")), C("run", L("كود التشغيلة", "Run code")), C("n", L("مرات الاستخدام", "Uses"), { n: 1, d: 0, sum: 1 }), C("qty", L("الكمية كجم", "Qty kg"), { n: 1, d: 0, sum: 1 })], rows: [...m.values()].sort((a, b) => b.n - a.n) };
  } },
  { id: "prod.stages", sec: "prod", t: L("متابعة مراحل التنفيذ", "Stage tracking"), d: L("الأوامر الجارية ومدة كل أمر", "Open orders and age"), run() {
    const days = d => Math.round((Date.now() - new Date(d).getTime()) / 864e5);
    return { cols: [C("no", L("رقم الأمر", "No")), C("date", L("التاريخ", "Date")), C("pname", L("المنتج", "Product")), C("st", L("المرحلة الحالية", "Stage")), C("since", L("منذ (يوم)", "Days"), { n: 1, d: 0 }), C("by", L("آخر إجراء بواسطة", "Last by"))],
      rows: Store.list("orders").filter(o => !["posted", "cancelled"].includes(o.status) && grpOk(o.product)).map(o => { const h = (o.history || []).slice(-1)[0] || {}; return { no: o.no, date: o.date, pname: prodName(o.product), st: stageName(o.status), since: days(h.at || o.created_at), by: h.by || "" }; }).sort((a, b) => b.since - a.since) };
  } },
  // ---------- المنتج التام ----------
  { id: "fg.stock", sec: "fg", t: L("رصيد المنتج التام", "Finished goods stock"), d: L("مخزن", "Store") + " " + S().store_fg, run() {
    const bal = balances(S().store_fg);
    return { cols: [C("grp", L("المجموعة", "Group")), C("code", L("الكود", "Code")), C("add_code", L("الكود الإضافي", "Extra")), C("name", L("المنتج", "Product")), C("in", L("وارد", "In"), { n: 1, d: 0, sum: 1 }), C("out", L("منصرف", "Out"), { n: 1, d: 0, sum: 1 }), C("bal", L("الرصيد كجم", "Balance kg"), { n: 1, d: 0, sum: 1 }), C("packs", L("عبوات", "Packs"), { n: 1, d: 0, sum: 1 })],
      rows: productsSorted().filter(p => String(p.store || S().store_fg) === String(S().store_fg) && (!RP.grp || p.grp === RP.grp)).map(p => { const b = bal.get(p.code) || { in: 0, out: 0, bal: 0 }; return { ...p, ...b, packs: p.pack_kg ? b.bal / p.pack_kg : 0 }; }) };
  } },
  { id: "fg.receipts", sec: "fg", t: L("المستلم من الإنتاج في فترة", "Production receipts in period"), d: L("حركات الاستلام", "Receipt moves"), run() {
    return { cols: [C("date", L("التاريخ", "Date")), C("ref", L("أمر الإنتاج", "Order")), C("item", L("الكود", "Code")), C("name", L("المنتج", "Product")), C("qty", L("الكمية كجم", "Qty kg"), { n: 1, d: 0, sum: 1 }), C("note", L("البيان", "Note"))],
      rows: Store.list("moves").filter(x => x.kind === "prod_receipt" && inRange(x.date) && grpOk(x.item)).map(x => ({ ...x, name: prodName(x.item) })).sort((a, b) => a.date.localeCompare(b.date)) };
  } },
  { id: "fg.catalog", sec: "fg", t: L("دليل المنتجات والفورمات", "Products & formulas catalog"), d: L("مرتب حسب المجموعة", "Sorted by group"), run() {
    return { cols: [C("grp", L("المجموعة", "Group")), C("code", L("الكود", "Code")), C("add_code", L("الكود الإضافي", "Extra")), C("name", L("المنتج", "Product")), C("pack", L("العبوة", "Pack")), C("unit", L("الوحدة", "Unit")), C("nf", L("الفورمات", "Formulas"), { n: 1, d: 0, sum: 1 }), C("runs", L("أكواد التشغيلة", "Run codes"))],
      rows: productsSorted().filter(p => (!RP.grp || p.grp === RP.grp) && searchMatch(RP.q, p.code, p.name, p.add_code)).map(p => ({ ...p, nf: formulasOf(p.code).length, runs: formulasOf(p.code).map(f => f.run_code || f.cost_code).join(" / ") })) };
  } },
  { id: "fg.lines", sec: "fg", t: L("تفاصيل كل الفورمات", "All formula lines"), d: L("الأصناف والكميات لكل 1000", "Items per 1000"), run() {
    const rows = []; Store.list("formulas").filter(f => grpOk(f.product)).sort((a, b) => GROUPS.indexOf((Store.get("products", a.product) || {}).grp) - GROUPS.indexOf((Store.get("products", b.product) || {}).grp) || a.product.localeCompare(b.product) || a.fno - b.fno).forEach(f => (f.lines || []).forEach((l, i) => rows.push({ product: f.product, pname: prodName(f.product), fno: f.fno, n: i + 1, item: l.item, desc: l.desc, qty: l.qty, unit: l.unit, typ: typName(l.typ) })));
    return { cols: [C("product", L("المنتج", "Product")), C("pname", L("الاسم", "Name")), C("fno", L("فورمة", "F")), C("n", "#"), C("item", L("الصنف", "Item")), C("desc", L("اسم الصنف", "Description")), C("qty", L("الكمية / 1000", "Qty / 1000"), { n: 1, d: 3 }), C("unit", L("الوحدة", "Unit")), C("typ", L("النوع", "Type"))], rows, group: r => r.product + "|" + r.fno, once: ["product", "pname"] };
  } },
  // ---------- الخامات ----------
  { id: "raw.stock", sec: "raw", t: L("رصيد الخامات ومواد التعبئة", "Raw & packing stock"), d: L("مع حد الطلب والعجز", "With reorder level"), run() {
    const bal = balances(S().store_raw);
    return { cols: [C("code", L("الكود", "Code")), C("name", L("الاسم", "Name")), C("typ", L("النوع", "Type")), C("unit", L("الوحدة", "Unit")), C("in", L("وارد", "In"), { n: 1, d: 2, sum: 1 }), C("out", L("منصرف", "Out"), { n: 1, d: 2, sum: 1 }), C("bal", L("الرصيد", "Balance"), { n: 1, d: 2, sum: 1 }), C("min_qty", L("حد الطلب", "Min"), { n: 1, d: 0 }), C("need", L("المطلوب شراؤه", "To buy"), { n: 1, d: 2, sum: 1 })],
      rows: Store.list("materials").filter(x => searchMatch(RP.q, x.code, x.name)).sort((a, b) => a.code.localeCompare(b.code)).map(x => { const b = bal.get(x.code) || { in: 0, out: 0, bal: 0 }; return { ...x, typ: typName(x.typ), ...b, need: num(x.min_qty) > b.bal ? num(x.min_qty) - b.bal : 0 }; }) };
  } },
  { id: "raw.consumption", sec: "raw", t: L("استهلاك الخامات في فترة", "Material consumption in period"), d: L("المنصرف للإنتاج حسب الصنف", "Issued to production by item"), run() {
    const m = new Map();
    Store.list("moves").filter(x => x.kind === "prod_issue" && inRange(x.date)).forEach(x => { const o = Store.get("orders", x.ref); if (o && !grpOk(o.product)) return; const r = m.get(x.item) || { item: x.item, name: itemName(x.item), unit: (matOf(x.item) || {}).unit, qty: 0, n: 0 }; r.qty -= x.qty; r.n++; m.set(x.item, r); });
    return { cols: [C("item", L("الصنف", "Item")), C("name", L("الاسم", "Name")), C("unit", L("الوحدة", "Unit")), C("n", L("عدد الأوامر", "Orders"), { n: 1, d: 0 }), C("qty", L("الكمية المنصرفة", "Issued qty"), { n: 1, d: 2, sum: 1 })], rows: [...m.values()].sort((a, b) => b.qty - a.qty) };
  } },
  { id: "raw.variance", sec: "raw", t: L("فروق الصرف (المخطط / الفعلي)", "Issue variance (planned vs actual)"), d: L("لكل أمر وصنف", "Per order and item"), run() {
    const rows = []; Store.list("orders").filter(o => stageIdx(o.status) >= 2 && o.status !== "cancelled" && inRange(o.issue_date || o.date) && grpOk(o.product)).forEach(o => o.lines.filter(l => l.issue && Math.abs(num(l.actual) - l.req) > 0.0005).forEach(l => rows.push({ no: o.no, product: o.product, item: l.item, desc: l.desc, req: l.req, actual: num(l.actual), diff: num(l.actual) - l.req, pct: l.req ? (num(l.actual) - l.req) / l.req * 100 : 0 })));
    return { cols: [C("no", L("الأمر", "Order")), C("product", L("المنتج", "Product")), C("item", L("الصنف", "Item")), C("desc", L("الاسم", "Name")), C("req", L("المخطط", "Planned"), { n: 1, d: 3, sum: 1 }), C("actual", L("الفعلي", "Actual"), { n: 1, d: 3, sum: 1 }), C("diff", L("الفرق", "Diff"), { n: 1, d: 3, sum: 1 }), C("pct", "%", { n: 1, d: 1 })], rows };
  } },
  { id: "raw.whereUsed", sec: "raw", t: L("الخامات واستخدامها في الفورمات", "Where-used"), d: L("كل خامة في أي فورمات", "Each item in which formulas"), run() {
    const rows = []; Store.list("materials").filter(x => searchMatch(RP.q, x.code, x.name)).sort((a, b) => a.code.localeCompare(b.code)).forEach(x => { const fs = Store.list("formulas").filter(f => (f.lines || []).some(l => l.item === x.code)); rows.push({ code: x.code, name: x.name, typ: typName(x.typ), n: fs.length, list: fs.map(f => `${f.product}/F${f.fno}`).join("، ") }); });
    return { cols: [C("code", L("الكود", "Code")), C("name", L("الاسم", "Name")), C("typ", L("النوع", "Type")), C("n", L("عدد الفورمات", "Formulas"), { n: 1, d: 0 }), C("list", L("الفورمات", "Formulas list"))], rows };
  } },
  // ---------- الأرشيف ----------
  { id: "arc.prodVsIssue", sec: "archive", t: L("المنتج والمنصرف لكل أمر", "Produced vs issued per order"), d: L("للأوامر المنفذة", "Executed orders"), run() {
    const kg = l => l.typ === "raw" && l.unit !== "PCS" && l.issue;
    return { cols: [C("no", L("الأمر", "Order")), C("date", L("تاريخ الإنتاج", "Date")), C("product", L("المنتج", "Product")), C("pname", L("الاسم", "Name")), C("qty", L("المخطط", "Planned"), { n: 1, d: 0, sum: 1 }), C("produced", L("المنتج", "Produced"), { n: 1, d: 0, sum: 1 }), C("raw", L("خامات منصرفة كجم", "Raw issued kg"), { n: 1, d: 1, sum: 1 }), C("pcs", L("تعبئة منصرفة", "Packing issued"), { n: 1, d: 0, sum: 1 }), C("erp_no", L("رقم المتكامل", "ERP no"))],
      rows: Store.list("orders").filter(o => ["done", "posted"].includes(o.status) && inRange(o.done_date || o.date) && grpOk(o.product)).map(o => ({ ...o, date: o.done_date || o.date, pname: prodName(o.product), raw: o.lines.filter(kg).reduce((a, l) => a + num(l.actual), 0), pcs: o.lines.filter(l => l.unit === "PCS" && l.issue).reduce((a, l) => a + num(l.actual), 0) })) };
  } },
  // ---------- الأكواد ----------
  { id: "codes.dups", sec: "codes", t: L("الأكواد والأسماء المكررة", "Duplicate codes & names"), d: L("لتصحيحها في المتكامل", "To fix in ERP"), run() {
    return { cols: [C("add_code", L("الكود الإضافي", "Extra code")), C("item", L("كود الصنف", "Item")), C("name", L("الاسم", "Name")), C("grp", L("المجموعة", "Group")), C("status", L("الحالة", "Status")), C("pname", L("الاسم المقترح", "Proposed name"))], rows: Store.list("addcodes").filter(a => a.status !== "سليم").sort((a, b) => String(a.status).localeCompare(String(b.status)) || String(a.add_code).localeCompare(String(b.add_code))) };
  } },
  { id: "codes.missing", sec: "codes", t: L("منتجات بدون كود إضافي", "Products without extra code"), d: L("مع الكود المقترح", "With suggested code"), run() {
    return { cols: [C("code", L("الكود", "Code")), C("name", L("المنتج", "Product")), C("grp", L("المجموعة", "Group")), C("sug", L("الكود المقترح", "Suggested"))], rows: Store.list("products").filter(p => !p.add_code || !Store.list("addcodes").some(a => a.add_code === p.add_code)).map(p => ({ ...p, sug: p.add_code || nextAddCode(p.grp) })) };
  } }
];
const SEC_NAMES = () => ({ prod: L("🏭 الإنتاج", "🏭 Production"), fg: L("📦 المنتج التام", "📦 Finished goods"), raw: L("🧪 الخامات", "🧪 Raw materials"), archive: L("🗂️ الأرشيف", "🗂️ Archive"), work: L("🗓️ خطة العمل", "🗓️ Work plan"), codes: L("🏷️ الأكواد", "🏷️ Codes") });
let RC_SEL = {};
function reportCenter(m, secs) {
  const reps = REPORTS().filter(r => !secs || secs.includes(r.sec));
  const key = (secs || ["all"]).join(",");
  let sel = reps.find(r => r.id === RC_SEL[key]) || reps[0];
  m.innerHTML = `<div class="center"><div class="card" style="padding:8px">${[...new Set(reps.map(r => r.sec))].map(s => `<div class="rc-group">${esc(SEC_NAMES()[s])}</div>` + reps.filter(r => r.sec === s).map(r => `<button class="rc-item ${r === sel ? "on" : ""}" data-r="${r.id}">${esc(r.t)}</button>`).join("")).join("")}</div>
    <div class="card"><div class="rep-head"><div><div class="t">${esc(sel.t)}</div><div class="s">${esc(sel.d || "")}</div></div>${exportBar("rep")}</div>
      <div class="toolbar"><label>${L("من", "From")} <input type="date" id="rpF" value="${RP.from}"></label><label>${L("إلى", "To")} <input type="date" id="rpT" value="${RP.to}"></label>
        <div class="chips">${[["m", L("هذا الشهر", "This month")], ["y", L("هذه السنة", "This year")], ["a", L("الكل", "All")]].map(([k, v]) => `<button class="chip" data-p="${k}">${v}</button>`).join("")}</div>
        <select id="rpG"><option value="">${L("كل المجموعات", "All groups")}</option>${GROUPS.map(g => `<option ${RP.grp === g ? "selected" : ""}>${g}</option>`).join("")}</select><input type="search" id="rpQ" class="grow" value="${esc(RP.q)}" placeholder="${L("تصفية…", "Filter…")}"></div>
      <div id="rpOut"></div></div></div>`;
  let res;
  const draw = () => { res = sel.run(); res.cols.forEach(c => { if (!c.n && !c.f) c.f = (r, v) => /^(no|code|product|item|add_code|ref)$/.test(c.k) ? `<code>${esc(v)}</code>` : esc(v); }); mountTable($("rpOut"), res.cols, res.rows, { total: res.cols.some(c => c.sum), click: r => r.no && Store.get("orders", r.no) ? showOrder(r.no) : r.code && Store.get("products", r.code) ? showProduct(r.code) : (r.item || r.code) && Store.get("materials", r.item || r.code) ? showMaterial(r.item || r.code) : null }); $("rpOut").insertAdjacentHTML("afterbegin", `<div class="note">${res.rows.length} ${L("سطر", "rows")}</div>`); };
  $$("[data-r]", m).forEach(b => b.onclick = () => { RC_SEL[key] = b.dataset.r; reportCenter(m, secs); });
  $("rpF").onchange = () => { RP.from = $("rpF").value; draw(); }; $("rpT").onchange = () => { RP.to = $("rpT").value; draw(); };
  $("rpG").onchange = () => { RP.grp = $("rpG").value; draw(); }; $("rpQ").oninput = debounce(() => { RP.q = $("rpQ").value.trim(); draw(); });
  $$("[data-p]", m).forEach(b => b.onclick = () => { const k = b.dataset.p; RP.from = k === "m" ? monthStart() : k === "y" ? yearStart() : ""; RP.to = k === "a" ? "" : today(); reportCenter(m, secs); });
  draw();
  wireExport(m, "rep", () => ({ title: sel.t, sub: `${RP.from || "…"} → ${RP.to || "…"}${RP.grp ? " • " + RP.grp : ""}`, file: sel.id.replace(".", "_"), cols: res.cols.map(c => ({ ...c, f: null })), rows: res.rows, group: res.group, once: res.once }));
}
VIEW_FN["reports"] = m => reportCenter(m, null);
VIEW_FN["prod/rep"] = m => reportCenter(m, ["prod", "archive"]);
VIEW_FN["fg/rep"] = m => reportCenter(m, ["fg"]);
VIEW_FN["raw/rep"] = m => reportCenter(m, ["raw"]);

/* ============================ طلبات الاعتماد ============================ */
VIEW_FN["admin/approvals"] = (m) => {
  let st = "pending";
  const draw = () => {
    const R = Store.list("requests").filter(r => st === "all" || r.status === st).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    m.innerHTML = `<div class="card"><h2>📨 ${L("طلبات اعتماد التعديلات من الأجهزة الأخرى", "Change requests from other devices")}</h2>
      <p class="note">${L("أي تعديل على المنتجات أو الفورمات أو الخامات من مستخدم بدون صلاحية (التعديل المباشر) يصل هنا، ولا يُطبق على باقي الأجهزة إلا بعد موافقتك. كل قرار يُسجل في سجل التعديلات.", "Edits by users without direct-edit permission land here and apply to all devices only after approval.")}</p>
      <div class="chips">${[["pending", L("بانتظار الاعتماد", "Pending")], ["approved", L("معتمد", "Approved")], ["rejected", L("مرفوض", "Rejected")], ["all", L("الكل", "All")]].map(([k, v]) => `<button class="chip ${st === k ? "on" : ""}" data-s="${k}">${v}<span class="n">${k === "all" ? Store.list("requests").length : Store.list("requests").filter(r => r.status === k).length}</span></button>`).join("")}</div>
      <div class="mt">${R.map(r => `<div class="card" style="margin-top:10px"><div class="row"><b>${esc(r.summary)}</b><span class="sp"></span><span class="tag ${r.status === "pending" ? "amber" : r.status === "approved" ? "green" : "red"}">${esc({ pending: L("بانتظار", "Pending"), approved: L("معتمد", "Approved"), rejected: L("مرفوض", "Rejected") }[r.status])}</span></div>
        <div class="note">👤 ${esc(r.by_name)} • ${dt(r.at)} • ${esc(r.tbl)} / <code>${esc(r.key)}</code> ${r.op === "del" ? `<span class="tag red">${L("حذف", "Delete")}</span>` : ""}${r.decided_by ? ` • ${L("القرار", "Decision")}: ${esc(r.decided_by)} ${dt(r.decided_at)} ${r.reason ? "— " + esc(r.reason) : ""}` : ""}</div>
        <details><summary style="cursor:pointer;color:var(--navy);font-weight:700">${L("عرض التغييرات", "Show changes")}</summary>${diffHtml(r.before, r.op === "del" ? null : r.data)}</details>
        ${r.status === "pending" ? `<div class="row mt"><button class="btn green sm" data-ok="${esc(r.id)}">✓ ${L("اعتماد وتطبيق على كل الأجهزة", "Approve & apply")}</button><button class="btn red sm" data-no="${esc(r.id)}">✕ ${L("رفض", "Reject")}</button></div>` : ""}</div>`).join("") || `<div class="empty">${L("لا توجد طلبات", "No requests")}</div>`}</div></div>`;
    $$("[data-s]", m).forEach(c => c.onclick = () => { st = c.dataset.s; draw(); });
    $$("[data-ok]", m).forEach(b => b.onclick = async () => { await applyRequest(Store.get("requests", b.dataset.ok), true); toast(L("✓ تم الاعتماد والتطبيق", "✓ Approved")); draw(); paintBadges(); });
    $$("[data-no]", m).forEach(b => b.onclick = async () => { const why = await askText(L("سبب الرفض:", "Reason:"), ""); if (why === null) return; await applyRequest(Store.get("requests", b.dataset.no), false, why); draw(); paintBadges(); });
  };
  draw();
};
function diffHtml(a, b) {
  const keys = [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter(k => !k.startsWith("_"));
  const show = v => v == null ? "" : typeof v === "object" ? (Array.isArray(v) && v[0] && v[0].item ? v.map(l => `${l.item}: ${l.qty} ${l.unit}`).join("\n") : JSON.stringify(v)) : String(v);
  const rows = keys.filter(k => show((a || {})[k]) !== show((b || {})[k]));
  if (!rows.length) return `<div class="note">${L("لا يوجد اختلاف", "No differences")}</div>`;
  return `<div class="tw short mt"><table><thead><tr><th>${L("الحقل", "Field")}</th><th>${L("قبل", "Before")}</th><th>${L("بعد", "After")}</th></tr></thead><tbody>${rows.map(k => `<tr><td><b>${esc(k)}</b></td><td style="white-space:pre-wrap;color:var(--red)">${esc(show((a || {})[k]))}</td><td style="white-space:pre-wrap;color:var(--green)">${esc(show((b || {})[k]))}</td></tr>`).join("")}</tbody></table></div>`;
}

/* ============================ المستخدمون والصلاحيات ============================ */
VIEW_FN["admin/users"] = (m) => {
  m.innerHTML = `<div class="card"><h2>👥 ${L("مستخدمو النظام وصلاحياتهم", "Users & permissions")} <button class="btn sm green" id="usNew">➕ ${L("مستخدم جديد", "New user")}</button></h2><div id="usList"></div>
    <p class="note">${CLOUD ? L("المدير يرى كل الشاشات. المستخدم المحدود يرى الشاشات والإجراءات المحددة فقط. بعد إضافة البريد هنا يفتح الموظف الموقع ويضغط (أول دخول / إنشاء كلمة مرور).", "Admins see everything. After adding an email, the user opens the site and clicks First sign-in.") : L("في الوضع التجريبي تُحفظ كلمات المرور في هذا المتصفح فقط.", "In demo mode passwords are kept in this browser only.")}</p></div>`;
  const tree = PERM_TREE();
  mountTable($("usList"), [{ k: "full_name", t: L("الاسم", "Name"), f: r => `<b>${esc(r.full_name)}</b>` }, { k: "email", t: CLOUD ? L("البريد", "Email") : L("المستخدم", "User"), f: r => `<span dir="ltr">${esc(r.email)}</span>` }, { k: "role", t: L("النوع", "Role"), f: r => r.role === "admin" ? `<span class="tag amber">👑 ${L("مدير كامل", "Full admin")}</span>` : `<span class="tag">🔐 ${L("محدود", "Limited")}</span>` }, { k: "perms", t: L("الصلاحيات", "Permissions"), f: r => r.role === "admin" ? L("كل الشاشات", "All screens") : tree.map(([g, it]) => { const n = it.filter(x => (r.perms || []).includes(x[0])).length; return n ? `${esc(g)} <span class="tag">${n}/${it.length}</span>` : ""; }).join(" ") }, { k: "whatsapp", t: L("واتساب", "WhatsApp"), f: r => `<span dir="ltr">${esc(r.whatsapp || "")}</span>` }, { k: "active", t: L("الحالة", "Status"), f: r => r.active ? "✓ " + L("نشط", "Active") : `<span class="tag red">${L("موقوف", "Disabled")}</span>` }, { k: "x", t: "", f: () => `<button class="btn xs">✏️ ${L("تعديل", "Edit")}</button>` }], DB.users, { click: r => editUser(r) });
  $("usNew").onclick = () => editUser(null);
};
function editUser(u0, preset) {
  const u = u0 ? { ...u0, perms: [...(u0.perms || [])] } : { email: "", full_name: "", role: "staff", perms: ["v.home", "v.prod", "o.new", "x.export"], active: true, whatsapp: "", ...(preset || {}) };
  const tree = PERM_TREE();
  const b = openDlg(u0 ? `✏️ ${u.full_name}` : `➕ ${L("مستخدم جديد", "New user")}`, `<div class="form">
    <div><label>${L("الاسم", "Name")}</label><input id="euN" value="${esc(u.full_name)}"></div>
    <div><label>${CLOUD ? L("البريد الإلكتروني", "Email") : L("اسم المستخدم", "Username")}</label><input id="euE" class="ltr" value="${esc(u.email)}" ${u0 ? "disabled" : ""}></div>
    <div><label>${L("النوع", "Role")}</label><select id="euR"><option value="staff">${L("محدود (صلاحيات محددة)", "Limited")}</option><option value="admin" ${u.role === "admin" ? "selected" : ""}>${L("مدير كامل", "Full admin")}</option></select></div>
    <div><label>${L("الحالة", "Status")}</label><select id="euA"><option value="1">${L("نشط", "Active")}</option><option value="0" ${u.active ? "" : "selected"}>${L("موقوف", "Disabled")}</option></select></div>
    <div><label>${L("رقم واتساب (مع كود الدولة)", "WhatsApp (with country code)")}</label><input id="euW" class="ltr" value="${esc(u.whatsapp || "")}" placeholder="9665xxxxxxxx"></div>
    ${CLOUD ? "" : `<div><label>${u0 ? L("كلمة مرور جديدة (اتركها فارغة للإبقاء)", "New password (blank = keep)") : L("كلمة المرور", "Password")}</label><input id="euP" type="password" class="ltr"></div>`}
    </div>
    <div id="euPerms" class="mt"><div class="row"><b>${L("الصلاحيات", "Permissions")}</b><span class="sp"></span><button class="btn xs ghost" id="euAll">${L("تحديد الكل", "All")}</button><button class="btn xs ghost" id="euNone">${L("إلغاء الكل", "None")}</button><button class="btn xs" id="euBr" title="${L("شاشة طلبات الفروع فقط + الطباعة، ولا يرى أي بيانات أخرى", "Branch requests only + print, no other data")}">🏬 ${L("قالب مستخدم فرع", "Branch user template")}</button></div>
      <div class="pm-tree mt">${tree.map(([g, items], gi) => `<div class="pm-g"><label class="h"><input type="checkbox" data-g="${gi}"> ${esc(g)}</label>${items.map(([k, t]) => `<label><input type="checkbox" data-p="${k}" data-gi="${gi}" ${u.perms.includes(k) ? "checked" : ""}> ${esc(t)}</label>`).join("")}</div>`).join("")}</div></div>
    <div class="foot">${u0 && u0.email !== me.email ? `<button class="btn red" id="euD">🗑️ ${L("حذف", "Delete")}</button><span class="sp"></span>` : ""}${u0 ? `<button class="btn ghost" id="euSig">✍️ ${sigOf(u0.email) ? L("تعديل التوقيع", "Edit signature") : L("إضافة توقيع", "Add signature")}</button>` : ""}<button class="btn ghost" onclick="closeDlg()">${L("إلغاء", "Cancel")}</button><button class="btn green" id="euS">💾 ${L("حفظ", "Save")}</button></div>`, "mid");
  const sync = () => { $("euPerms").style.display = $("euR").value === "admin" ? "none" : ""; tree.forEach((_, gi) => { const all = $$(`[data-gi="${gi}"]`, b); $$(`[data-g="${gi}"]`, b)[0].checked = all.every(c => c.checked); }); };
  $("euR").onchange = sync; $$("[data-p]", b).forEach(c => c.onchange = sync);
  $$("[data-g]", b).forEach(c => c.onchange = () => { $$(`[data-gi="${c.dataset.g}"]`, b).forEach(x => x.checked = c.checked); });
  $("euBr").onclick = () => { const keep = ["v.branch", "v.plist", "b.items", "b.request", "b.mrep", "b.only", "x.export", "x.whatsapp"]; $$("[data-p]", b).forEach(c => { if (!c.dataset.p.startsWith("br:")) c.checked = keep.includes(c.dataset.p); }); sync(); toast(L("حدد الآن الفرع المسئول عنه من «الفروع المسئول عنها»", "Now tick the user's branch under Branches in charge"), 4000); };
  $("euAll").onclick = () => { $$("[data-p],[data-g]", b).forEach(c => c.checked = true); }; $("euNone").onclick = () => { $$("[data-p],[data-g]", b).forEach(c => c.checked = false); };
  sync();
  if ($("euD")) $("euD").onclick = async () => { if (!await ask(L("حذف المستخدم؟", "Delete user?"))) return; await Store.delUser(u.email); await Store.log("delete", "users", u.email, u.full_name); closeDlg(); route(true); };
  if ($("euSig")) $("euSig").onclick = () => editSignature(u0.email, u0.full_name);
  $("euS").onclick = async () => {
    const n = { ...u, full_name: $("euN").value.trim(), email: (u0 ? u.email : $("euE").value.trim().toLowerCase()), role: $("euR").value, active: $("euA").value === "1", whatsapp: $("euW").value.trim(), perms: $$("[data-p]:checked", b).map(c => c.dataset.p) };
    if (!n.email || !n.full_name) return toast(L("أدخل الاسم والبريد", "Enter name and email"));
    if (!u0 && DB.users.some(x => x.email.toLowerCase() === n.email)) return toast(L("المستخدم موجود", "User exists"));
    if (u0 && u0.email === me.email && n.role !== "admin") return toast(L("لا يمكنك إزالة صلاحية المدير عن نفسك", "You can't demote yourself"));
    if (!CLOUD) { const p = $("euP").value; if (!u0 && !p) return toast(L("أدخل كلمة المرور", "Enter a password")); if (p) n.pass = await sha256("pf:" + p); }
    await Store.saveUser(n); await Store.log(u0 ? "update" : "create", "users", n.email, `${n.full_name} • ${n.role} • ${n.perms.length} ${L("صلاحية", "perms")}`);
    toast(L("✓ تم الحفظ", "✓ Saved")); closeDlg(); route(true);
  };
}

/* ============================ الإعدادات ============================ */
VIEW_FN["admin/settings"] = (m) => {
  VIEW_LIVE = false;
  const s = S();
  const f = (k, t, o = {}) => `<div class="${o.w || ""}"><label>${t}</label><input data-k="${k}" ${o.type ? `type="${o.type}"` : ""} class="${o.ltr ? "ltr" : ""}" value="${esc(s[k])}"></div>`;
  m.innerHTML = `<div class="card"><h2>⚙️ ${L("الإعدادات العامة", "General settings")}</h2><div class="form f3">
      ${f("app_title", L("اسم النظام", "App title"))}${f("company", L("اسم المنشأة (عربي)", "Company (Arabic)"))}${f("company_en", L("اسم المنشأة (إنجليزي)", "Company (English)"), { ltr: 1 })}
      ${f("store_raw", L("كود مخزن الخامات", "Raw store code"), { ltr: 1 })}${f("store_fg", L("كود مخزن المنتج التام", "FG store code"), { ltr: 1 })}${f("order_prefix", L("بادئة رقم أمر الإنتاج", "Order no prefix"), { ltr: 1 })}
      ${f("batch_pattern", L("نمط رقم التشغيلة", "Batch pattern"), { ltr: 1 })}${f("wa_phone", L("رقم واتساب الافتراضي للإرسال", "Default WhatsApp no"), { ltr: 1 })}
      <div><label>${L("لغة النماذج المصدرة (PDF / طباعة / Excel / واتساب)", "Exported forms language")}</label><select data-k="doc_lang"><option value="both">${L("عربي + إنجليزي معاً", "Arabic + English")}</option><option value="en" ${s.doc_lang === "en" ? "selected" : ""}>English only</option><option value="ar" ${s.doc_lang === "ar" ? "selected" : ""}>${L("عربي فقط", "Arabic only")}</option></select></div>
      <div><label>${L("مصدر أرصدة المخازن", "Stock balance source")}</label><select data-k="bal_source"><option value="erp">${L("آخر ملف أرصدة من المتكامل", "Latest ERP balance file")}</option><option value="site" ${s.bal_source === "site" ? "selected" : ""}>${L("حركات الموقع فقط", "Site movements only")}</option></select></div>
      <div><label>${L("أول يوم في أسبوع الخطة", "Plan week starts on")}</label><select data-k="week_start">${DAY_NAMES().map((d, i) => `<option value="${i}" ${+s.week_start === i ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></div>
      <div><label>${L("بعد آخر اعتماد للأمر", "After the final approval")}</label><select data-k="auto_stages"><option value="true">${L("صرف وتشغيل وإنتاج تلقائياً", "Issue, run and produce automatically")}</option><option value="false" ${s.auto_stages === false || s.auto_stages === "false" ? "selected" : ""}>${L("كل مرحلة يدوياً", "Each stage manually")}</option></select></div>
      <div><label>${L("كميات الخامات في الفورمة وأمر الإنتاج", "Formula / order quantities")}</label><select data-k="round_qty"><option value="true">${L("تقريب لأقرب رقم صحيح", "Round to whole numbers")}</option><option value="false" ${s.round_qty === false || s.round_qty === "false" ? "selected" : ""}>${L("بالكسور (3 أرقام عشرية)", "With decimals (3 places)")}</option></select></div>
      <div><label>${L("تعديلات البيانات الأساسية", "Master-data edits")}</label><select data-k="require_approval"><option value="true">${L("تحتاج اعتماد المدير", "Need admin approval")}</option><option value="false" ${s.require_approval === false || s.require_approval === "false" ? "selected" : ""}>${L("مباشرة لمن لديه صلاحية التعديل", "Direct for editors")}</option></select></div>
    </div><p class="note">${L("نمط التشغيلة: {RUN} كود التشغيلة، {CODE} كود المنتج، {YY} أو {YYYY} السنة، {MM} الشهر، {SEQ} مسلسل الأمر.", "Batch pattern tokens: {RUN} {CODE} {YY} {YYYY} {MM} {SEQ}.")}</p></div>
    <div class="card"><h2>✅ ${L("مراحل اعتماد أمر الإنتاج", "Production order approval steps")} <span class="act"><button class="btn sm green" id="apAdd">➕ ${L("إضافة مرحلة", "Add step")}</button><button class="btn sm" id="apSave">💾 ${L("حفظ المراحل", "Save steps")}</button></span></h2>
      <p class="note">${L("يمر أمر الإنتاج على المراحل بالترتيب، ولا يصبح «معتمداً» إلا بعد آخر مرحلة. يظهر لكل شخص تنبيه في لوحة المتابعة بالأوامر المتوقفة على اعتماده. اترك القائمة فارغة لاعتماد من خطوة واحدة لمن لديه صلاحية «اعتماد الأمر».", "Orders pass the steps in order and become Approved after the last one. Each assignee sees the orders waiting for them on the dashboard. Leave empty for single-step approval.")}</p>
      <div class="steps-ed" id="apList"></div></div>
    <div class="card"><h2>🧾 ${L("القيم الافتراضية لشاشة التشغيلة النمطية في المتكامل", "ERP standard-run defaults")}</h2><div class="form f4">
      ${f("run_qty", L("كمية الإنتاج", "Run qty"), { type: "number" })}${f("stages", L("عدد المراحل", "Stages"), { type: "number" })}${f("unit_kg_code", L("كود وحدة الكيلو", "kg unit code"))}${f("unit_kg_name", L("اسم وحدة الكيلو", "kg unit name"))}
      ${f("unit_l_code", L("كود وحدة اللتر", "L unit code"))}${f("unit_l_name", L("اسم وحدة اللتر", "L unit name"))}${f("stage_code", L("كود المرحلة", "Stage code"))}${f("stage_name", L("اسم المرحلة", "Stage name"))}
      ${f("stage_kind", L("مميز المرحلة", "Stage type"))}${f("op_code", L("كود العملية", "Op code"))}${f("op_name", L("اسم العملية", "Op name"))}${f("branch_code", L("كود الفرع", "Branch code"))}
      ${f("branch_name", L("اسم الفرع", "Branch name"))}${f("party_code", L("كود الجهة المقابلة", "Counterparty code"))}${f("party_name", L("الجهة المقابلة", "Counterparty"))}${f("wo_code", L("مميز أمر الشغل", "WO flag code"))}
      ${f("wo_name", L("اسم مميز أمر الشغل", "WO flag name"))}${f("cost_group", L("مجموعة التكلفة", "Cost group"))}${f("cost_group_name", L("اسم مجموعة التكلفة", "Cost group name"))}${f("cost_el", L("عنصر التكلفة", "Cost element"))}
      ${f("cost_el_name", L("اسم عنصر التكلفة", "Cost element name"))}${f("load_unit", L("وحدة التحميل", "Load unit"))}${f("load_unit_name", L("اسم وحدة التحميل", "Load unit name"))}
    </div><div class="row mt"><span class="sp"></span><button class="btn green" id="seSave">💾 ${L("حفظ الإعدادات", "Save settings")}</button></div></div>
    <div class="card"><h2>🗄️ ${L("البيانات والنسخ الاحتياطي", "Data & backup")}</h2>
      <div class="sum">${CLOUD ? `🟢 ${L("متصل بقاعدة البيانات — كل الأجهزة ترى نفس البيانات لحظياً", "Connected — all devices share live data")}` : `🟡 ${L("وضع تجريبي — البيانات في هذا المتصفح فقط. لربط الأجهزة: ضع بيانات Supabase في ملف config.js (راجع README).", "Demo mode — data in this browser only. Fill config.js to go multi-device (see README).")}`}</div>
      <div class="kpis mt">${TABLES.filter(t => t !== "settings").map(t => `<div class="kpi"><div class="l">${esc(t)}</div><div class="v">${DB.t[t].size}</div></div>`).join("")}</div>
      <div class="row mt"><button class="btn" id="seBk">💾 ${L("تنزيل نسخة احتياطية كاملة (JSON)", "Download full backup (JSON)")}</button><button class="btn ghost" id="seRs">📥 ${L("استعادة من نسخة احتياطية", "Restore backup")}</button><button class="btn ghost" id="seSeed">🌱 ${L("إعادة تحميل البيانات المعتمدة (المنتجات والفورمات)", "Reload approved master data")}</button>${CLOUD ? "" : `<button class="btn red" id="seClr">🗑️ ${L("مسح كل بيانات المتصفح", "Clear browser data")}</button>`}</div></div>`;
  // محرر مراحل الاعتماد
  let steps = (s.approval_steps || []).map(x => ({ ...x, users: [...(x.users || [])] }));
  const users = DB.users.filter(u => u.active !== false);
  const drawSteps = () => {
    $("apList").innerHTML = steps.length ? steps.map((st, i) => `<div class="stp" data-i="${i}"><span class="n">${i + 1}</span>
      <div><label>${L("اسم المرحلة", "Step name")}</label><input data-f="name" value="${esc(st.name)}" placeholder="${L("مثال: مدير الإنتاج", "e.g. Production manager")}"></div>
      <div><label>${L("الاسم بالإنجليزي", "English name")}</label><input data-f="name_en" class="ltr" value="${esc(st.name_en || "")}" placeholder="Production manager"></div>
      <div><label>${L("المسئول عن الاعتماد", "Approver(s)")}</label><div class="users">${users.map(u => `<label><input type="checkbox" data-u="${esc(u.email)}" ${isStepUser(st, u.email) ? "checked" : ""}> ${esc(u.full_name || u.email)}</label>`).join("")}</div></div>
      <div class="row" style="flex-wrap:nowrap"><button class="btn xs ghost" data-mv="-1" ${i ? "" : "disabled"}>▲</button><button class="btn xs ghost" data-mv="1" ${i < steps.length - 1 ? "" : "disabled"}>▼</button><button class="btn xs red" data-del>✕</button></div></div>`).join("")
      : `<div class="sum">${L("لا توجد مراحل — الاعتماد من خطوة واحدة.", "No steps — single-step approval.")}</div>`;
    $$(".stp", $("apList")).forEach(row => {
      const i = +row.dataset.i;
      $$("[data-f]", row).forEach(inp => inp.oninput = () => steps[i][inp.dataset.f] = inp.value);
      $$("[data-u]", row).forEach(cb => cb.onchange = () => { const e = cb.dataset.u; steps[i].users = cb.checked ? [...new Set([...steps[i].users, e])] : steps[i].users.filter(x => x !== e); });
      $$("[data-mv]", row).forEach(bt => bt.onclick = () => { const j = i + +bt.dataset.mv; [steps[i], steps[j]] = [steps[j], steps[i]]; drawSteps(); });
      row.querySelector("[data-del]").onclick = () => { steps.splice(i, 1); drawSteps(); };
    });
  };
  drawSteps();
  $("apAdd").onclick = () => { steps.push({ id: uid().slice(0, 8), name: "", name_en: "", users: [] }); drawSteps(); };
  $("apSave").onclick = async () => {
    const clean = steps.map(x => ({ ...x, name: (x.name || "").trim(), name_en: (x.name_en || "").trim() })).filter(x => x.name);
    if (clean.some(x => !x.users.length) && !await ask(L("توجد مرحلة بدون مسئول — سيعتمدها المدير أو من لديه صلاحية «اعتماد الأمر». متابعة؟", "A step has no approver — admins / approvers will handle it. Continue?"))) return;
    await Store.put("settings", { ...S(), id: "main", approval_steps: clean });
    await Store.log("update", "settings", "approval_steps", clean.map((x, i) => `${i + 1}. ${x.name} (${x.users.map(userName).join("، ") || "—"})`).join(" • "));
    toast(L("✓ تم حفظ مراحل الاعتماد", "✓ Approval steps saved")); route(true);
  };
  $("seSave").onclick = async () => {
    const n = { ...S(), id: "main" };
    $$("[data-k]", m).forEach(i => { const k = i.dataset.k; n[k] = (k === "require_approval" || k === "auto_stages" || k === "round_qty") ? i.value === "true" : (["run_qty", "stages", "week_start"].includes(k) ? num(i.value) : i.value.trim()); });
    await Store.put("settings", n); await Store.log("update", "settings", "main", L("تعديل الإعدادات", "Settings changed")); toast(L("✓ تم حفظ الإعدادات", "✓ Saved")); paintShell(); route(true);
  };
  $("seBk").onclick = () => { const o = { app: "pf", at: nowIso(), tables: Object.fromEntries(TABLES.map(t => [t, Store.list(t)])), users: DB.users.map(u => ({ ...u, pass: undefined })) }; download(new Blob([JSON.stringify(o, null, 1)], { type: "application/json" }), `backup_${today()}.json`); Store.log("backup", "", "", "JSON"); };
  $("seRs").onclick = () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json"; inp.onchange = async () => { try { const o = JSON.parse(await inp.files[0].text()); if (o.app !== "pf") throw new Error(L("ملف غير صالح", "Invalid file")); if (!await ask(L("استعادة النسخة؟ سيتم استبدال السجلات الموجودة بنفس الكود.", "Restore? Records with the same id will be replaced."))) return; for (const t of TABLES) if (o.tables[t]?.length) await Store.putMany(t, o.tables[t]); await Store.log("restore", "", "", inp.files[0].name); toast(L("✓ تمت الاستعادة", "✓ Restored")); route(true); } catch (e) { toast("⚠ " + e.message); } }; inp.click(); };
  $("seSeed").onclick = async () => { if (!await ask(L("إعادة تحميل المنتجات والفورمات والخامات والأكواد من البيانات المعتمدة؟\nسيتم استبدال التعديلات على نفس الأكواد (الأوامر والحركات لا تتأثر).", "Reload approved master data? Same-code edits will be overwritten (orders/moves untouched)."))) return; await loadSeed(); };
  if ($("seClr")) $("seClr").onclick = async () => { if (!await ask(L("مسح كل البيانات في هذا المتصفح نهائياً؟", "Erase all data in this browser?"))) return; localStorage.removeItem(LKEY); sessionStorage.clear(); location.reload(); };
};

/* ============================ سجل التعديلات ============================ */
VIEW_FN["admin/log"] = async (m) => {
  m.innerHTML = `<div class="card"><h2>📜 ${L("سجل التعديلات — من عدّل ماذا ومتى ومن أي جهاز", "Change log — who, what, when, which device")} ${exportBar("log")}</h2><div class="toolbar"><input type="search" class="grow" id="lgQ" placeholder="${L("بحث…", "Search…")}"><select id="lgA"><option value="">${L("كل الإجراءات", "All actions")}</option></select></div><div id="lgList"><div class="loading"><span class="spin"></span></div></div></div>`;
  let all = [];
  try { all = (await Store.audit(2000)).filter(a => a.action !== "login"); } catch (e) { $("lgList").innerHTML = `<div class="sum bad">${esc(e.message)}</div>`; return; }
  const AN = { login: L("دخول", "Sign in"), create: L("إضافة", "Create"), update: L("تعديل", "Update"), delete: L("حذف", "Delete"), stage: L("مرحلة", "Stage"), request: L("طلب اعتماد", "Request"), approve: L("اعتماد", "Approve"), reject: L("رفض", "Reject"), export: L("تصدير", "Export"), whatsapp: L("واتساب", "WhatsApp"), seed: L("تحميل بيانات", "Seed"), import: L("استيراد", "Import"), review: L("مراجعة", "Review"), backup: L("نسخ احتياطي", "Backup"), restore: L("استعادة", "Restore") };
  $("lgA").innerHTML += [...new Set(all.map(a => a.action))].map(a => `<option value="${esc(a)}">${esc(AN[a] || a)}</option>`).join("");
  const cols = [{ k: "at", t: L("الوقت", "Time"), f: r => dt(r.at), x: r => dt(r.at) }, { k: "by_name", t: L("المستخدم", "User") }, { k: "dev", t: L("الجهاز", "Device") }, { k: "action", t: L("الإجراء", "Action"), f: r => `<span class="tag ${r.action === "delete" || r.action === "reject" ? "red" : r.action === "approve" ? "green" : ""}">${esc(AN[r.action] || r.action)}</span>`, x: r => AN[r.action] || r.action }, { k: "tbl", t: L("الجدول", "Table") }, { k: "key", t: L("المفتاح", "Key"), f: r => `<code>${esc(r.key)}</code>` }, { k: "text", t: L("التفاصيل", "Details") }];
  let rows = [];
  const draw = () => { const q = $("lgQ").value.trim(), a = $("lgA").value; rows = all.filter(r => (!a || r.action === a) && searchMatch(q, r.by_name, r.key, r.text, r.tbl)); mountTable($("lgList"), cols, rows); };
  $("lgQ").oninput = debounce(draw); $("lgA").onchange = draw; draw();
  wireExport(m, "log", () => ({ title: L("سجل التعديلات", "Change log"), file: "Change_Log", cols: cols.map(c => ({ ...c, f: null })), rows }));
};
