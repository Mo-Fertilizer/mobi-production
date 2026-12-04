"use strict";
/* =====================================================================
   خطة العمل وجدول الإنتاج الأسبوعي
   سجل plans: {id, date, kind: prod|task, product, fno, qty, title, assignee, line, status, order_no, notes, created_by, created_by_name, created_at}
   ===================================================================== */
const PL_ST = () => [["planned", L("مخطط", "Planned"), "🗓️"], ["progress", L("قيد التنفيذ", "In progress"), "⚙️"], ["done", L("تم", "Done"), "✅"], ["postponed", L("مؤجل", "Postponed"), "⏸️"], ["cancelled", L("ملغي", "Cancelled"), "⛔"]];
const plStName = s => (PL_ST().find(x => x[0] === s) || [])[1] || s;
const plStTag = s => `<span class="tag pl-${s}">${(PL_ST().find(x => x[0] === s) || [])[2] || ""} ${esc(plStName(s))}</span>`;
const PL_KIND = () => ({ prod: L("إنتاج", "Production"), task: L("مهمة", "Task") });
const addDays = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1, 2)}-${pad(x.getDate(), 2)}`; };
const weekStartOf = d => { const ws = num(S().week_start ?? 0); const x = new Date(d + "T12:00:00"); const diff = (x.getDay() - ws + 7) % 7; return addDays(d, -diff); };
const DAY_NAMES = () => L("الأحد،الإثنين،الثلاثاء،الأربعاء،الخميس،الجمعة،السبت", "Sun,Mon,Tue,Wed,Thu,Fri,Sat").split(/[،,]/);
const dayName = d => DAY_NAMES()[new Date(d + "T12:00:00").getDay()];
const canPlan = () => isAdmin() || can("p.edit");
// الكمية الفعلية والحالة المحسوبة لبند الخطة من أمر الإنتاج المرتبط
function planActual(it) {
  if (it.kind !== "prod") return { actual: 0, st: it.status };
  const o = it.order_no ? Store.get("orders", it.order_no) : null;
  if (!o) return { actual: 0, st: it.status, o: null };
  const done = ["done", "posted"].includes(o.status);
  const st = it.status === "cancelled" || it.status === "postponed" ? it.status : done ? "done" : o.status === "cancelled" ? it.status : "progress";
  return { actual: done ? num(o.produced ?? o.qty) : 0, st, o };
}
const plRows = (from, to) => Store.list("plans").filter(p => p.date >= from && p.date <= to).map(p => { const a = planActual(p); return { ...p, actual: a.actual, st: a.st, pname: p.kind === "prod" ? prodName(p.product) : "", who: p.assignee ? userName(p.assignee) : "", grp: (Store.get("products", p.product) || {}).grp || "" }; });
const PW = { wk: null, q: "", who: "", view: "rows" };

VIEW_FN["work/week"] = (m) => {
  if (!PW.wk) { PW.wk = weekStartOf(today()); try { PW.view = localStorage.getItem("pf-pw-view") || "rows"; } catch (e) {} }
  const from = PW.wk, to = addDays(from, 6), days = [...Array(7)].map((_, i) => addDays(from, i));
  const all = plRows(from, to).filter(r => (!PW.who || r.assignee === PW.who) && searchMatch(PW.q, r.title, r.product, r.pname, r.order_no, r.who));
  const prod = all.filter(r => r.kind === "prod" && r.st !== "cancelled"), tasks = all.filter(r => r.kind === "task" && r.st !== "cancelled");
  const planKg = prod.reduce((a, r) => a + num(r.qty), 0), actKg = prod.reduce((a, r) => a + r.actual, 0);
  const tDone = tasks.filter(r => r.st === "done").length;
  const late = all.filter(r => r.date < today() && !["done", "cancelled"].includes(r.st));
  const users = DB.users.filter(u => u.active !== false);
  m.innerHTML = `<div class="card"><h2>🗓️ ${L("جدول الإنتاج الأسبوعي وخطة العمل", "Weekly production schedule & work plan")} <span class="act">${canPlan() ? `<button class="btn sm green" id="pwAdd">➕ ${L("بند جديد", "New item")}</button><button class="btn sm ghost" id="pwCopy">📄 ${L("نسخ خطة الأسبوع السابق", "Copy last week")}</button>` : ""}${exportBar("pw")}</span></h2>
    <div class="toolbar"><button class="btn sm ghost" id="pwPrev">→ ${L("الأسبوع السابق", "Prev week")}</button><b class="wk">${esc(from)} — ${esc(to)}</b><button class="btn sm ghost" id="pwNext">${L("الأسبوع التالي", "Next week")} ←</button><button class="btn sm ghost" id="pwNow">${L("هذا الأسبوع", "This week")}</button>
      <input type="search" class="grow" id="pwQ" placeholder="${L("بحث…", "Search…")}" value="${esc(PW.q)}"><select id="pwW"><option value="">${L("كل الفريق", "Whole team")}</option>${users.map(u => `<option value="${esc(u.email)}" ${PW.who === u.email ? "selected" : ""}>${esc(u.full_name || u.email)}</option>`).join("")}</select></div>
    <div class="kpis mt">
      <div class="kpi main"><div class="l">${L("إنتاج مخطط (كجم)", "Planned (kg)")}</div><div class="v">${fmt(planKg)}</div><div class="s">${prod.length} ${L("بند", "items")}</div></div>
      <div class="kpi k4"><div class="l">${L("المنتج فعلياً (كجم)", "Produced (kg)")}</div><div class="v">${fmt(actKg)}</div><div class="s">${planKg ? fmt(actKg / planKg * 100) + "%" : "—"} ${L("نسبة الإنجاز", "achieved")}</div></div>
      <div class="kpi k5"><div class="l">${L("مهام الفريق", "Team tasks")}</div><div class="v">${tDone} / ${tasks.length}</div><div class="s">${L("منجزة", "done")}</div></div>
      <div class="kpi k3"><div class="l">${L("متأخرة", "Overdue")}</div><div class="v">${late.length}</div><div class="s">${L("لم تنجز في موعدها", "past due")}</div></div>
    </div>
    <div class="row mt"><span class="note">${L("طريقة العرض", "View")}:</span><div class="chips">${[["rows", "☰ " + L("صفوف تفصيلية", "Detailed rows")], ["grid", "▦ " + L("بطاقات الأيام", "Day cards")]].map(([k, v]) => `<button class="chip ${PW.view === k ? "on" : ""}" data-v="${k}">${esc(v)}</button>`).join("")}</div></div>
    ${PW.view === "grid" ? `<div class="pw-grid mt">${days.map(d => {
      const its = all.filter(r => r.date === d).sort((a, b) => (a.kind > b.kind ? 1 : -1) || String(a.line || "").localeCompare(String(b.line || "")));
      const kg = its.filter(r => r.kind === "prod" && r.st !== "cancelled").reduce((a, r) => a + num(r.qty), 0);
      return `<div class="pw-day ${d === today() ? "today" : ""}"><div class="pw-h"><b>${esc(dayName(d))}</b><small>${esc(d.slice(5))}</small>${kg ? `<span class="tag teal">${fmt(kg)} ${L("كجم", "kg")}</span>` : ""}${canPlan() ? `<button class="btn xs ghost" data-add="${d}">＋</button>` : ""}</div>
        ${its.map(r => `<div class="pw-it ${r.kind} st-${r.st}" data-it="${esc(r.id)}">${r.kind === "prod" ? `<div><code>${esc(r.product)}</code> ${L("ف", "F")}${r.fno || ""}</div><div class="nm" dir="ltr">${esc(r.pname)}</div><div><b>${fmt(r.qty)}</b> ${L("كجم", "kg")}${r.actual ? ` • ✓ ${fmt(r.actual)}` : ""}${r.order_no ? ` • <code>${esc(r.order_no)}</code>` : ""}</div>` : `<div class="nm">📌 ${esc(r.title)}</div>`}
          <div class="ft">${plStTag(r.st)}${r.who ? `<small>👤 ${esc(r.who)}</small>` : ""}${r.line ? `<small>🏭 ${esc(r.line)}</small>` : ""}</div></div>`).join("") || `<div class="note pw-empty">—</div>`}
      </div>`; }).join("")}</div>` : `<div class="tw mt pw-rows"><table><thead><tr><th>${L("النوع", "Type")}</th><th>${L("الكود", "Code")}</th><th>${L("المنتج / المهمة", "Product / task")}</th><th class="c">${L("الفورمة", "F")}</th><th class="n">${L("المخطط كجم", "Planned kg")}</th><th class="n">${L("الفعلي كجم", "Actual kg")}</th><th class="n">${L("الإنجاز", "Done")}</th><th>${L("أمر الإنتاج", "Order")}</th><th>${L("المسئول", "Owner")}</th><th>${L("الخط", "Line")}</th><th>${L("الحالة", "Status")}</th><th>${L("ملاحظات", "Notes")}</th></tr></thead><tbody>
      ${days.map(d => {
        const its = all.filter(r => r.date === d).sort((a, b) => (a.kind > b.kind ? 1 : -1) || String(a.line || "").localeCompare(String(b.line || "")));
        const pr = its.filter(r => r.kind === "prod" && r.st !== "cancelled"), kg = pr.reduce((a, r) => a + num(r.qty), 0), ak = pr.reduce((a, r) => a + r.actual, 0);
        return `<tr class="h pw-dh ${d === today() ? "today" : ""}"><td colspan="12"><b>${esc(dayName(d))}</b> <small>${esc(d)}</small>${kg ? ` <span class="tag teal">${fmt(kg)} ${L("كجم", "kg")}</span>` : ""}${ak ? ` <span class="tag green">✓ ${fmt(ak)}</span>` : ""} <small class="note">${its.length} ${L("بند", "items")}</small>${canPlan() ? ` <button class="btn xs ghost" data-add="${d}">＋ ${L("إضافة", "Add")}</button>` : ""}</td></tr>` +
          (its.map(r => `<tr class="click st-${r.st}" data-it="${esc(r.id)}"><td>${r.kind === "prod" ? "🏭 " + esc(PL_KIND().prod) : "📌 " + esc(PL_KIND().task)}</td><td>${r.kind === "prod" ? `<code>${esc(r.product)}</code>` : ""}</td><td>${r.kind === "prod" ? `<span dir="ltr">${esc(r.pname)}</span>` : esc(r.title)}</td><td class="c">${r.kind === "prod" ? esc(r.fno || "") : ""}</td><td class="n">${r.kind === "prod" ? fmt(r.qty) : ""}</td><td class="n">${r.actual ? fmt(r.actual) : ""}</td><td class="n">${r.kind === "prod" && num(r.qty) ? fmt(r.actual / num(r.qty) * 100) + "%" : ""}</td><td>${r.order_no ? `<code>${esc(r.order_no)}</code>` : ""}</td><td>${esc(r.who)}</td><td>${esc(r.line || "")}</td><td>${plStTag(r.st)}</td><td><small>${esc(r.notes || "")}</small></td></tr>`).join("") || `<tr><td colspan="12" class="note">—</td></tr>`);
      }).join("")}</tbody></table></div>`}</div>`;
  const rowsX = all.sort((a, b) => a.date.localeCompare(b.date));
  const cols = [C("date", L("التاريخ", "Date")), C("day", L("اليوم", "Day"), { x: r => dayName(r.date) }), C("kind", L("النوع", "Type"), { x: r => PL_KIND()[r.kind] }), C("product", L("الكود", "Code")), C("pname", L("المنتج / المهمة", "Product / task"), { x: r => r.kind === "prod" ? r.pname : r.title }), C("qty", L("المخطط كجم", "Planned kg"), { n: 1, d: 0, sum: 1 }), C("actual", L("الفعلي كجم", "Actual kg"), { n: 1, d: 0, sum: 1 }), C("order_no", L("أمر الإنتاج", "Order")), C("who", L("المسئول", "Owner")), C("line", L("الخط / المكان", "Line")), C("st", L("الحالة", "Status"), { x: r => plStName(r.st) }), C("notes", L("ملاحظات", "Notes"))];
  wireExport(m, "pw", () => ({ title: L("جدول الإنتاج الأسبوعي وخطة العمل", "Weekly production schedule & work plan"), sub: `${from} → ${to}`, file: `Work_Plan_${from}`, cols, rows: rowsX }));
  $("pwPrev").onclick = () => { PW.wk = addDays(PW.wk, -7); route(true); };
  $("pwNext").onclick = () => { PW.wk = addDays(PW.wk, 7); route(true); };
  $("pwNow").onclick = () => { PW.wk = weekStartOf(today()); route(true); };
  $("pwQ").oninput = debounce(() => { PW.q = $("pwQ").value.trim(); route(true); setTimeout(() => { const e = $("pwQ"); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }, 0); }, 400);
  $("pwW").onchange = () => { PW.who = $("pwW").value; route(true); };
  if ($("pwAdd")) $("pwAdd").onclick = () => editPlan(null, today() >= from && today() <= to ? today() : from);
  if ($("pwCopy")) $("pwCopy").onclick = async () => {
    const prev = Store.list("plans").filter(p => p.date >= addDays(from, -7) && p.date <= addDays(from, -1) && p.status !== "cancelled");
    if (!prev.length) return toast(L("لا توجد خطة في الأسبوع السابق", "No plan last week"));
    if (!await ask(L(`نسخ ${prev.length} بند من الأسبوع السابق إلى هذا الأسبوع؟`, `Copy ${prev.length} items from last week?`))) return;
    await Store.putMany("plans", prev.map(p => ({ ...p, id: uid(), date: addDays(p.date, 7), status: "planned", order_no: "", created_by: me.email, created_by_name: me.full_name, created_at: nowIso() })));
    await Store.log("create", "plans", from, `${L("نسخ خطة الأسبوع السابق", "Copied last week")} (${prev.length})`); route(true);
  };
  $$("[data-add]", m).forEach(b => b.onclick = e => { e.stopPropagation(); editPlan(null, b.dataset.add); });
  $$("[data-v]", m).forEach(c => c.onclick = () => { PW.view = c.dataset.v; try { localStorage.setItem("pf-pw-view", PW.view); } catch (e) {} route(true); });
  $$("[data-it]", m).forEach(el => el.onclick = () => editPlan(el.dataset.it));
};

VIEW_FN["work/today"] = (m) => {
  const d0 = PW.day || today();
  const its = plRows(d0, d0).filter(r => r.st !== "cancelled");
  const mine = me ? Store.list("plans").filter(p => p.assignee === me.email && !["done", "cancelled"].includes(planActual(p).st) && p.date <= addDays(today(), 7)).sort((a, b) => a.date.localeCompare(b.date)) : [];
  m.innerHTML = `<div class="grid"><div class="card"><h2>📅 ${L("خطة اليوم", "Daily plan")} <span class="act"><input type="date" id="pdD" value="${d0}">${canPlan() ? `<button class="btn sm green" id="pdAdd">➕ ${L("بند", "Item")}</button>` : ""}</span></h2><div id="pdL"></div></div>
    <div class="card"><h2>👤 ${L("مهامي القادمة", "My upcoming items")} <span class="tag gold">${mine.length}</span></h2>${mine.map(p => `<div class="sum pw-mine" data-it="${esc(p.id)}">${p.date < today() ? "⏰" : "🗓️"} <b>${esc(p.date)}</b> ${esc(dayName(p.date))} — ${p.kind === "prod" ? `<code>${esc(p.product)}</code> ${esc(prodName(p.product))} • ${fmt(p.qty)} ${L("كجم", "kg")}` : esc(p.title)} ${plStTag(planActual(p).st)}</div>`).join("") || `<div class="sum ok">✓ ${L("لا توجد مهام معلقة", "Nothing pending")}</div>`}</div></div>`;
  mountTable($("pdL"), [{ k: "kind", t: L("النوع", "Type"), f: r => esc(PL_KIND()[r.kind]) }, { k: "pname", t: L("المنتج / المهمة", "Product / task"), f: r => r.kind === "prod" ? `<code>${esc(r.product)}</code> <span dir="ltr">${esc(r.pname)}</span>` : esc(r.title) }, { k: "qty", t: L("المخطط", "Planned"), n: 1, d: 0, sum: 1 }, { k: "actual", t: L("الفعلي", "Actual"), n: 1, d: 0, sum: 1 }, { k: "who", t: L("المسئول", "Owner") }, { k: "line", t: L("الخط", "Line") }, { k: "st", t: L("الحالة", "Status"), f: r => plStTag(r.st) }], its, { click: r => editPlan(r.id), empty: L("لا توجد بنود لهذا اليوم", "No items for this day") });
  $("pdD").onchange = () => { PW.day = $("pdD").value; route(true); };
  if ($("pdAdd")) $("pdAdd").onclick = () => editPlan(null, d0);
  $$("[data-it]", m).forEach(el => el.onclick = () => editPlan(el.dataset.it));
};
VIEW_FN["work/rep"] = m => reportCenter(m, ["work"]);

function editPlan(id, date) {
  const p0 = id ? Store.get("plans", id) : null;
  const p = p0 ? { ...p0 } : { id: uid(), date: date || today(), kind: "prod", product: "", fno: 1, qty: 1000, title: "", assignee: "", line: "", status: "planned", order_no: "", notes: "" };
  const ro = !canPlan() && !(p0 && p0.assignee === me.email);
  const users = DB.users.filter(u => u.active !== false);
  const prods = productsSorted();
  const a = planActual(p);
  const b = openDlg(p0 ? `🗓️ ${p.kind === "prod" ? prodName(p.product) : p.title}` : `➕ ${L("بند جديد في الخطة", "New plan item")}`, `<div class="form">
    <div><label>${L("التاريخ", "Date")}</label><input type="date" id="epD" value="${esc(p.date)}" ${ro || !canPlan() ? "disabled" : ""}></div>
    <div><label>${L("النوع", "Type")}</label><select id="epK" ${!canPlan() ? "disabled" : ""}><option value="prod" ${p.kind === "prod" ? "selected" : ""}>${L("إنتاج", "Production")}</option><option value="task" ${p.kind === "task" ? "selected" : ""}>${L("مهمة للفريق", "Team task")}</option></select></div>
    <div class="full ep-prod"><label>${L("المنتج", "Product")}</label><select id="epP" ${!canPlan() ? "disabled" : ""}><option value="">—</option>${prods.map(x => `<option value="${esc(x.code)}" ${x.code === p.product ? "selected" : ""}>${esc(x.code)} — ${esc(x.name)}${x.add_code ? " [" + esc(x.add_code) + "]" : ""}</option>`).join("")}</select></div>
    <div class="ep-prod"><label>${L("الفورمة", "Formula")}</label><select id="epF" ${!canPlan() ? "disabled" : ""}></select></div>
    <div class="ep-prod"><label>${L("الكمية المخططة (كجم)", "Planned qty (kg)")}</label><input type="number" id="epQ" min="0" step="any" value="${esc(p.qty)}" ${!canPlan() ? "disabled" : ""}></div>
    <div class="full ep-task"><label>${L("المهمة", "Task")}</label><input id="epT" value="${esc(p.title)}" placeholder="${L("مثال: تنظيف خط السوائل، جرد مخزن 12، صيانة الخلاط…", "e.g. clean liquid line, stock count…")}" ${!canPlan() ? "disabled" : ""}></div>
    <div><label>${L("المسئول", "Owner")}</label><select id="epA" ${!canPlan() ? "disabled" : ""}><option value="">—</option>${users.map(u => `<option value="${esc(u.email)}" ${u.email === p.assignee ? "selected" : ""}>${esc(u.full_name || u.email)}</option>`).join("")}</select></div>
    <div><label>${L("الخط / المكان", "Line / area")}</label><input id="epL" value="${esc(p.line || "")}" ${!canPlan() ? "disabled" : ""}></div>
    <div><label>${L("الحالة", "Status")}</label><select id="epS" ${ro ? "disabled" : ""}>${PL_ST().map(s => `<option value="${s[0]}" ${s[0] === p.status ? "selected" : ""}>${s[2]} ${esc(s[1])}</option>`).join("")}</select></div>
    <div class="full"><label>${L("ملاحظات / سبب التأجيل", "Notes / postpone reason")}</label><input id="epN" value="${esc(p.notes || "")}" ${ro ? "disabled" : ""}></div>
    </div>
    ${p.kind === "prod" && p.order_no ? `<div class="sum mt">🔗 ${L("أمر الإنتاج المرتبط", "Linked order")}: <a href="#" id="epO"><code>${esc(p.order_no)}</code></a> ${a.o ? stageTag(a.o.status) : ""} ${a.actual ? `• ${L("الفعلي", "Actual")} <b>${fmt(a.actual)}</b> ${L("كجم", "kg")}` : ""}</div>` : ""}
    <div class="foot">${p0 && canPlan() ? `<button class="btn red" id="epDel">🗑️</button>` : ""}${p0 && p.kind === "prod" && !p.order_no && can("o.new") ? `<button class="btn amber" id="epMk">🏭 ${L("إنشاء أمر إنتاج من هذا البند", "Create production order")}</button>` : ""}<span class="sp"></span><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إغلاق", "Close")}</button>${ro ? "" : `<button class="btn green" id="epSv">💾 ${L("حفظ", "Save")}</button>`}</div>`, "mid", "dlg2");
  const kindUi = () => { const k = $("epK").value; $$(".ep-prod", b).forEach(e => e.style.display = k === "prod" ? "" : "none"); $$(".ep-task", b).forEach(e => e.style.display = k === "task" ? "" : "none"); };
  const fUi = () => { const fs = formulasOf($("epP").value); $("epF").innerHTML = fs.map(f => `<option value="${f.fno}" ${+f.fno === +p.fno ? "selected" : ""}>${L("فورمة", "F")} ${f.fno}${f.name ? " — " + esc(f.name) : ""}${f.is_default ? " ★" : ""}</option>`).join("") || `<option value="1">1</option>`; };
  $("epK").onchange = kindUi; $("epP").onchange = () => { p.fno = (formulasOf($("epP").value).find(f => f.is_default) || {}).fno || 1; fUi(); };
  kindUi(); fUi();
  if ($("epO")) $("epO").onclick = e => { e.preventDefault(); closeDlg("dlg2"); showOrder(p.order_no); };
  const collect = () => ({ ...p, date: $("epD").value || p.date, kind: $("epK").value, product: $("epP").value, fno: num($("epF").value) || 1, qty: round(num($("epQ").value), 3), title: $("epT").value.trim(), assignee: $("epA").value, line: $("epL").value.trim(), status: $("epS").value, notes: $("epN").value.trim() });
  const save = async (n) => {
    if (n.kind === "prod" && !n.product) { toast(L("اختر المنتج", "Choose a product")); return false; }
    if (n.kind === "task" && !n.title) { toast(L("اكتب المهمة", "Enter the task")); return false; }
    if (!p0) Object.assign(n, { created_by: me.email, created_by_name: me.full_name, created_at: nowIso() });
    n.updated_by_name = me.full_name;
    await Store.put("plans", n);
    await Store.log(p0 ? "update" : "create", "plans", n.date, `${n.kind === "prod" ? n.product + " • " + fmt(n.qty) + " " + L("كجم", "kg") : n.title} • ${plStName(n.status)}${n.assignee ? " • " + userName(n.assignee) : ""}`);
    return true;
  };
  if ($("epSv")) $("epSv").onclick = async () => { if (await save(collect())) { closeDlg("dlg2"); toast(L("✓ تم الحفظ", "✓ Saved")); route(true); } };
  if ($("epDel")) $("epDel").onclick = async () => { if (!await ask(L("حذف هذا البند من الخطة؟", "Delete this item?"))) return; await Store.del("plans", p.id); await Store.log("delete", "plans", p.date, p.kind === "prod" ? p.product : p.title); closeDlg("dlg2"); route(true); };
  if ($("epMk")) $("epMk").onclick = async () => { const n = collect(); if (!await save(n)) return; closeDlg("dlg2"); NO = newOrderState({ product: n.product, fno: n.fno, qty: n.qty, date: n.date, plan_id: n.id, notes: n.notes }); go("prod", "new"); };
}
// ربط أمر الإنتاج ببند الخطة عند حفظه (يستدعى من saveOrder)
async function linkPlanOrder(planId, orderNo) {
  const it = planId && Store.get("plans", planId); if (!it || it.order_no === orderNo) return;
  await Store.put("plans", { ...it, order_no: orderNo, status: it.status === "planned" ? "progress" : it.status });
}
