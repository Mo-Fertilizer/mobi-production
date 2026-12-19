/* =====================================================================
   💰 العمولة والمبيعات (عمولة الأسمدة الشهرية)
   طريقة الاحتساب (مطابقة لكشف نوفمبر 2026):
   - عمولة الفرع = التحصيلات ÷ (1 + الضريبة 15%) × نسبة الفرع (1%)
   - نصيب كل مستفيد = عمولة الفرع × نسبته، والباقي غير الموزع لا يدخل في الإجمالي (مثل «ر عن الرياض»)
   - يُحجز نصيب المستفيد إذا زادت مديونيته أكثر من 90 يوماً عن الحد (أو يدوياً)
   - عمولات عامة: نسبة من إجمالي التحصيلات بدون الضريبة، أو نسبة من الزيادة عن متوسط التحصيلات الأساسي
   جدول comm: id "cfg" = النسب والمستفيدون ، id "M-YYYY-MM" = عمولة الشهر
   ===================================================================== */
const fmtM = (n, d = 0) => d === 2 && n !== "" && n != null && isFinite(n) ? Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : fmt(n, d);
const r2 = v => Math.round(num(v) * 100) / 100;
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthLabel = ym => { const [y, mo] = String(ym || "").split("-"); const i = +mo - 1; return i >= 0 && i < 12 ? `${L(MONTHS_AR[i], MONTHS_EN[i])} ${y}` : ym; };
const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}`; };
const HOLD = () => [["auto", L("تلقائي حسب المديونية", "Auto by debt")], ["hold", L("حجز", "Hold")], ["pay", L("صرف", "Pay")]];
const GKIND = () => [["total", L("نسبة من إجمالي التحصيلات بدون الضريبة", "% of total net collections")], ["growth", L("نسبة من الزيادة عن متوسط التحصيلات", "% of growth over baseline")]];

// الإعداد الافتراضي من كشف عمولة نوفمبر 2026
const COMM_DEFAULT = () => ({
  id: "cfg", title: "عمولة الأسمدة", vat: 15, limit: 100000, baseline: 1347322.24, baseline_label: "متوسط تحصيلات 2025", base: "coll", bank_acct: "1202101", bank_name: "بنك الراجحي",
  groups: [
    { id: "g1", name: "الوادي", rate: 1, ben: [{ name: "عبد الرحمن", pct: 77, acct: "120410106002" }, { name: "احمد علام", pct: 22, acct: "120410105007" }, { name: "جسوم", pct: 1, acct: "120410105003" }] },
    { id: "g2", name: "طبرجل", rate: 1, ben: [{ name: "فيصل بله", pct: 80, acct: "" }, { name: "عبد الهادي", pct: 10, acct: "120410115006" }, { name: "جمال مياه", pct: 10, acct: "120410115008" }] },
    { id: "g3", name: "حائل", rate: 1, ben: [{ name: "اسامه السبكي", pct: 90, acct: "1204455527" }, { name: "بلال", pct: 10, acct: "120410101235" }] },
    { id: "g4", name: "خميس", rate: 1, ben: [{ name: "زين", pct: 95, acct: "1204455933" }, { name: "طلعت", pct: 5, acct: "120410101144" }] },
    { id: "g5", name: "القصيم", rate: 1, ben: [{ name: "النور", pct: 95, acct: "" }, { name: "ابراهيم", pct: 5, acct: "1204455797" }] },
    { id: "g6", name: "الرياض", rate: 1, ben: [{ name: "المهدي", pct: 5, acct: "120410101211" }] }
  ],
  glob: [
    { name: "منصور", kind: "total", pct: 0.75, acct: "120410101080" },
    { name: "عبد الله عبد العزيز", kind: "total", pct: 0.125, acct: "120420101106" },
    { name: "محمد فهد محمد", kind: "total", pct: 0.0625, acct: "120410101129" },
    { name: "اسامه رباح الشايب", kind: "growth", pct: 1, acct: "120410101336" }
  ]
});
const commCfg = () => Store.get("comm", "cfg") || COMM_DEFAULT();
const commMonths = () => Store.list("comm").filter(x => x.id !== "cfg" && x.month).sort((a, b) => String(b.month).localeCompare(String(a.month)));
function newMonthRec(ym, from) {
  const c = from || commCfg(), last = commMonths()[0];
  return { id: "M-" + ym, month: ym, status: "draft", title: c.title || "عمولة الأسمدة", vat: num(c.vat), limit: num(c.limit), baseline: num(c.baseline), baseline_label: c.baseline_label || "", base: c.base || "coll", bank_acct: c.bank_acct || "", bank_name: c.bank_name || "",
    groups: (c.groups || []).map(g => ({ id: g.id || uid(), name: g.name, rate: num(g.rate), sales: 0, coll: 0, ben: (g.ben || []).map(b => { const prev = last && (last.groups || []).find(x => x.name === g.name)?.ben.find(y => y.name === b.name); return { name: b.name, pct: num(b.pct), acct: b.acct || "", debt: prev ? num(prev.debt) : 0, hold_mode: "auto" }; }) })),
    glob: (c.glob || []).map(x => ({ name: x.name, kind: x.kind || "total", pct: num(x.pct), acct: x.acct || "", hold_mode: "pay" })), notes: "" };
}
// الحساب الكامل (يرجع نسخة فيها كل القيم المحسوبة)
function commCalc(M) {
  const vf = 1 + num(M.vat) / 100, lim = num(M.limit);
  const isHeld = b => b.hold_mode === "hold" || (b.hold_mode !== "pay" && lim > 0 && num(b.debt) > lim);
  const groups = (M.groups || []).map(g => {
    const netRaw = (M.base === "sales" ? num(g.sales) : num(g.coll)) / vf, commRaw = netRaw * num(g.rate) / 100, net = r2(netRaw), comm = r2(commRaw);
    const ben = (g.ben || []).map(b => { const raw = commRaw * num(b.pct) / 100, amt = r2(raw), held = isHeld(b); return { ...b, amt, raw, held, paid: held ? 0 : amt, praw: held ? 0 : raw }; });
    const alloc = ben.reduce((a, b) => a + b.raw, 0);
    return { ...g, net, comm, ben, alloc: r2(alloc), unalloc: r2(Math.max(0, commRaw - alloc)), pctSum: ben.reduce((a, b) => a + num(b.pct), 0) };
  });
  const T = { sales: r2(groups.reduce((a, g) => a + num(g.sales), 0)), coll: r2(groups.reduce((a, g) => a + num(g.coll), 0)) };
  T.net = r2((M.base === "sales" ? T.sales : T.coll) / vf);
  T.growth = r2(Math.max(0, T.net - num(M.baseline)));
  const glob = (M.glob || []).map(x => { const base = x.kind === "growth" ? T.growth : T.net, raw = base * num(x.pct) / 100, amt = r2(raw), held = x.hold_mode === "hold"; return { ...x, baseAmt: base, amt, raw, held, paid: held ? 0 : amt, praw: held ? 0 : raw }; });
  T.branchComm = r2(groups.reduce((a, g) => a + g.alloc, 0));
  T.globComm = r2(glob.reduce((a, x) => a + x.raw, 0));
  T.comm = r2(groups.reduce((a, g) => a + g.alloc, 0) + glob.reduce((a, x) => a + x.raw, 0));
  T.paid = r2(groups.reduce((a, g) => a + g.ben.reduce((s, b) => s + b.praw, 0), 0) + glob.reduce((a, x) => a + x.praw, 0));
  T.held = r2(T.comm - T.paid);
  T.unalloc = r2(groups.reduce((a, g) => a + g.unalloc, 0));
  return { ...M, groups, glob, T };
}
// قائمة المستفيدين للصرف والقيد
function commPayees(C) {
  const out = [];
  C.groups.forEach(g => g.ben.forEach(b => out.push({ name: b.name, branch: g.name, acct: b.acct || "", pct: b.pct, amt: b.amt, debt: num(b.debt), held: b.held, paid: b.paid })));
  C.glob.forEach(x => out.push({ name: x.name, branch: L("كل الفروع", "All branches"), acct: x.acct || "", pct: x.pct, amt: x.amt, debt: 0, held: x.held, paid: x.paid }));
  return out;
}

/* ============================ احتساب عمولة الشهر ============================ */
let CM = null; // سجل الشهر الجاري تعديله
VIEW_FN["comm/calc"] = (m) => {
  VIEW_LIVE = false;
  const edit = can("c.edit");
  if (!CM) { const ym = prevMonth(); CM = Store.get("comm", "M-" + ym) ? JSON.parse(JSON.stringify(Store.get("comm", "M-" + ym))) : newMonthRec(ym); }
  const saved = Store.get("comm", CM.id), locked = CM.status === "approved" || !edit;
  const inp = (path, v, o = {}) => locked ? `<span class="${o.cls || ""}">${o.txt ?? fmtM(v, 2)}</span>` : `<input class="q ${o.cls || ""}" style="width:${o.w || 120}px" inputmode="decimal" data-v="${path}" value="${esc(v ?? "")}">`;
  m.innerHTML = `<div class="card"><h2>💰 ${esc(CM.title || L("عمولة الأسمدة", "Fertilizer commission"))} — ${esc(monthLabel(CM.month))} ${CM.status === "approved" ? `<span class="tag green">✅ ${L("معتمدة", "Approved")} • ${esc(CM.approved_by || "")}</span>` : saved ? `<span class="tag amber">📝 ${L("مسودة محفوظة", "Saved draft")}</span>` : `<span class="tag gray">${L("جديدة — غير محفوظة", "New — not saved")}</span>`}
      <span class="act">${can("x.export") ? `<button class="btn sm ghost" id="cmTpl">📥 ${L("ملف إدخال البيانات (Excel)", "Data entry file (Excel)")}</button>` : ""}${edit && !locked ? `<button class="btn sm ghost" id="cmImp">📤 ${L("استيراد الملف", "Import file")}</button>` : ""}</span></h2>
    <div class="toolbar"><label>${L("الشهر", "Month")} <input type="month" id="cmM" value="${esc(CM.month)}"></label>
      ${!locked ? `<label>${L("الضريبة %", "VAT %")} ${inp("vat", CM.vat, { w: 60 })}</label><label>${L("حد المديونية +90 يوم للحجز", "Debt 90+ hold limit")} ${inp("limit", CM.limit, { w: 110 })}</label><label>${esc(CM.baseline_label || L("متوسط التحصيلات الأساسي", "Baseline"))} ${inp("baseline", CM.baseline, { w: 120 })}</label>` : `<span class="note">${L("الضريبة", "VAT")} ${fmtM(CM.vat)}% • ${L("حد الحجز", "Hold limit")} ${fmtM(CM.limit)} • ${esc(CM.baseline_label || "")} ${fmtM(CM.baseline, 2)}</span>`}
      <span class="sp"></span>${edit && !locked && saved ? "" : ""}${edit && !locked ? `<button class="btn sm ghost" id="cmRe" title="${L("يعيد المستفيدين والنسب من شاشة «النسب والمستفيدون» مع الإبقاء على المبيعات والتحصيلات", "Reload beneficiaries/rates from setup, keep sales")}">🔄 ${L("تحديث النسب من الإعداد", "Reload rates")}</button>` : ""}</div>
    <p class="note">${L("عمولة الفرع = التحصيلات ÷ (1 + الضريبة) × نسبة الفرع. يُحجز نصيب المستفيد تلقائياً إذا زادت مديونيته لأكثر من 90 يوماً عن الحد، ويمكن اختيار «صرف» أو «حجز» يدوياً.", "Branch commission = collections ÷ (1 + VAT) × branch rate. A share is held automatically when 90+ day debt exceeds the limit.")}</p>
    <div id="cmK"></div></div>
    <div class="card"><h2>🏬 ${L("الفروع والمستفيدون", "Branches & beneficiaries")}</h2><div class="tw"><table class="cm-t"><thead><tr><th>${L("البيان", "Description")}</th><th class="n">${L("المبيعات", "Sales")}</th><th class="n">${L("التحصيلات", "Collections")}</th><th class="n">${L("بدون الضريبة", "Net of VAT")}</th><th class="n">${L("النسبة %", "Rate %")}</th><th class="n">${L("العمولة", "Commission")}</th><th class="n">${L("مديونية +90", "Debt 90+")}</th><th>${L("الصرف", "Payment")}</th><th class="n">${L("العمولة المصروفة", "Paid")}</th></tr></thead><tbody>
      ${CM.groups.map((g, gi) => `<tr class="cm-g"><td><b>${esc(g.name)}</b></td><td class="n">${inp(`groups.${gi}.sales`, g.sales)}</td><td class="n">${inp(`groups.${gi}.coll`, g.coll)}</td><td class="n" data-o="g${gi}.net"></td><td class="n">${inp(`groups.${gi}.rate`, g.rate, { w: 60 })}</td><td class="n"><b data-o="g${gi}.comm"></b></td><td></td><td></td><td class="n" data-o="g${gi}.paid"></td></tr>
        ${g.ben.map((b, bi) => `<tr><td style="padding-inline-start:22px">${esc(b.name)}</td><td></td><td></td><td></td><td class="n">${inp(`groups.${gi}.ben.${bi}.pct`, b.pct, { w: 60 })}</td><td class="n" data-o="g${gi}.b${bi}.amt"></td><td class="n">${inp(`groups.${gi}.ben.${bi}.debt`, b.debt, { w: 110 })}</td>
          <td>${locked ? `<span data-o="g${gi}.b${bi}.st"></span>` : `<select data-v="groups.${gi}.ben.${bi}.hold_mode">${HOLD().map(h => `<option value="${h[0]}" ${(b.hold_mode || "auto") === h[0] ? "selected" : ""}>${esc(h[1])}</option>`).join("")}</select> <span data-o="g${gi}.b${bi}.st"></span>`}</td><td class="n" data-o="g${gi}.b${bi}.paid"></td></tr>`).join("")}
        <tr class="cm-u" data-o="g${gi}.urow"><td style="padding-inline-start:22px" colspan="5">${L("غير موزع (لا يدخل في الإجمالي)", "Unallocated (not in total)")} — ${esc(g.name)}</td><td class="n" data-o="g${gi}.un"></td><td colspan="3"></td></tr>`).join("")}
      <tr class="cm-tot"><td>${L("إجمالي الفروع", "Branches total")}</td><td class="n" data-o="T.sales"></td><td class="n" data-o="T.coll"></td><td class="n" data-o="T.net"></td><td></td><td class="n" data-o="T.branchComm"></td><td></td><td></td><td class="n" data-o="T.bpaid"></td></tr>
      </tbody></table></div></div>
    <div class="card"><h2>👥 ${L("عمولات على إجمالي الفروع", "Commissions on all branches")}</h2><div class="tw"><table class="cm-t"><thead><tr><th>${L("المستفيد", "Beneficiary")}</th><th>${L("الطريقة", "Method")}</th><th class="n">${L("الأساس", "Base")}</th><th class="n">${L("النسبة %", "Rate %")}</th><th class="n">${L("العمولة", "Commission")}</th><th>${L("الصرف", "Payment")}</th><th class="n">${L("المصروف", "Paid")}</th></tr></thead><tbody>
      ${CM.glob.map((x, i) => `<tr><td>${esc(x.name)}</td><td>${esc((GKIND().find(k => k[0] === x.kind) || ["", ""])[1])}</td><td class="n" data-o="x${i}.base"></td><td class="n">${inp(`glob.${i}.pct`, x.pct, { w: 70 })}</td><td class="n"><b data-o="x${i}.amt"></b></td><td>${locked ? `<span data-o="x${i}.st"></span>` : `<select data-v="glob.${i}.hold_mode">${HOLD().filter(h => h[0] !== "auto").map(h => `<option value="${h[0]}" ${(x.hold_mode || "pay") === h[0] ? "selected" : ""}>${esc(h[1])}</option>`).join("")}</select>`}</td><td class="n" data-o="x${i}.paid"></td></tr>`).join("") || `<tr><td colspan="7" class="note">${L("لا يوجد", "None")}</td></tr>`}
      </tbody></table></div>
      <div class="form mt"><div class="full"><label>${L("ملاحظات", "Notes")}</label>${locked ? `<div>${esc(CM.notes || "—")}</div>` : `<input id="cmN" value="${esc(CM.notes || "")}">`}</div></div>
      <div class="row mt"><span class="sp"></span>
        ${can("x.export") ? `<button class="btn ghost" id="cmPr">🖨️ ${L("طباعة", "Print")}</button><button class="btn ghost" id="cmPdf">📕 PDF</button><button class="btn ghost" id="cmJ">📗 ${L("قيد الصرف (Excel)", "Payment entry (Excel)")}</button>` : ""}${can("x.whatsapp") ? `<button class="btn wa" id="cmWa">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}
        ${edit && !locked ? `<button class="btn" id="cmSv">💾 ${L("حفظ", "Save")}</button>` : ""}
        ${(isAdmin() || can("c.approve")) && CM.status !== "approved" && saved ? `<button class="btn green" id="cmAp">✅ ${L("اعتماد العمولة", "Approve")}</button>` : ""}
        ${(isAdmin() || can("c.approve")) && CM.status === "approved" ? `<button class="btn ghost" id="cmUn">↩️ ${L("إلغاء الاعتماد للتعديل", "Unapprove")}</button>` : ""}
        ${isAdmin() && saved && CM.status !== "approved" ? `<button class="btn red" id="cmDel">🗑️</button>` : ""}
      </div></div>`;
  const get = (o, path) => path.split(".").reduce((a, k) => a == null ? a : a[k], o);
  const set = (o, path, v) => { const ks = path.split("."), last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; };
  const out = (k, v) => { const e = m.querySelector(`[data-o="${k}"]`); if (e) e.innerHTML = v; };
  const refresh = () => {
    const C = commCalc(CM), T = C.T;
    C.groups.forEach((g, gi) => {
      out(`g${gi}.net`, fmtM(g.net, 2)); out(`g${gi}.comm`, fmtM(g.comm, 2)); out(`g${gi}.paid`, fmtM(g.ben.reduce((a, b) => a + b.paid, 0), 2));
      g.ben.forEach((b, bi) => { out(`g${gi}.b${bi}.amt`, fmtM(b.amt, 2)); out(`g${gi}.b${bi}.paid`, b.held ? `<span class="tag amber">${L("محجوز", "Held")}</span>` : fmtM(b.paid, 2)); out(`g${gi}.b${bi}.st`, b.held ? (locked ? `<span class="tag amber">${L("حجز", "Held")}</span>` : "🔒") : (locked ? L("صرف", "Pay") : "")); });
      out(`g${gi}.un`, fmtM(g.unalloc, 2)); const ur = m.querySelector(`[data-o="g${gi}.urow"]`); if (ur) ur.style.display = g.unalloc > 0.004 ? "" : "none";
    });
    C.glob.forEach((x, i) => { out(`x${i}.base`, fmtM(x.baseAmt, 2)); out(`x${i}.amt`, fmtM(x.amt, 2)); out(`x${i}.paid`, x.held ? `<span class="tag amber">${L("محجوز", "Held")}</span>` : fmtM(x.paid, 2)); out(`x${i}.st`, x.held ? L("حجز", "Held") : L("صرف", "Pay")); });
    out("T.sales", fmtM(T.sales, 2)); out("T.coll", fmtM(T.coll, 2)); out("T.net", fmtM(T.net, 2)); out("T.branchComm", fmtM(T.branchComm, 2)); out("T.bpaid", fmtM(C.groups.reduce((a, g) => a + g.ben.reduce((s, b) => s + b.paid, 0), 0), 2));
    const warn = C.groups.filter(g => g.pctSum > 100.0001).map(g => g.name);
    $("cmK").innerHTML = `${warn.length ? `<div class="sum bad">⚠ ${L("مجموع نسب المستفيدين أكبر من 100% في", "Beneficiary % over 100 in")}: ${esc(warn.join("، "))}</div>` : ""}<div class="kpis">
      <div class="kpi k4"><div class="l">${L("المبيعات", "Sales")}</div><div class="v">${fmtM(T.sales, 2)}</div></div>
      <div class="kpi k2"><div class="l">${L("التحصيلات", "Collections")}</div><div class="v">${fmtM(T.coll, 2)}</div><div class="s">${L("بدون الضريبة", "net")} ${fmtM(T.net, 2)}</div></div>
      <div class="kpi main"><div class="l">${L("إجمالي العمولة عن الشهر", "Total commission")}</div><div class="v">${fmtM(T.comm, 2)}</div><div class="s">${L("فروع", "branches")} ${fmtM(T.branchComm, 2)} • ${L("عامة", "general")} ${fmtM(T.globComm, 2)}</div></div>
      <div class="kpi leafy"><div class="l">${L("إجمالي العمولة المصروفة", "Total paid")}</div><div class="v">${fmtM(T.paid, 2)}</div></div>
      <div class="kpi k1"><div class="l">${L("محجوز", "Held")}</div><div class="v">${fmtM(T.held, 2)}</div></div>
      <div class="kpi k6"><div class="l">${L("غير موزع", "Unallocated")}</div><div class="v">${fmtM(T.unalloc, 2)}</div><div class="s">${L("الزيادة عن المتوسط", "Growth")} ${fmtM(T.growth, 2)}</div></div></div>`;
  };
  refresh();
  $$("[data-v]", m).forEach(x => { const h = () => { set(CM, x.dataset.v, x.tagName === "SELECT" ? x.value : num(x.value)); refresh(); }; x.oninput = h; x.onchange = h; });
  if ($("cmN")) $("cmN").oninput = () => CM.notes = $("cmN").value;
  $("cmM").onchange = async () => {
    const ym = $("cmM").value; if (!ym) return;
    if (!saved && CM.groups.some(g => num(g.sales) || num(g.coll)) && !await ask(L("لم تحفظ بيانات هذا الشهر. الانتقال بدون حفظ؟", "Unsaved data. Switch month?"))) { $("cmM").value = CM.month; return; }
    const r = Store.get("comm", "M-" + ym); CM = r ? JSON.parse(JSON.stringify(r)) : newMonthRec(ym); route(true);
  };
  if ($("cmRe")) $("cmRe").onclick = () => {
    const n = newMonthRec(CM.month);
    n.groups.forEach(g => { const o = CM.groups.find(x => x.name === g.name); if (o) { g.sales = o.sales; g.coll = o.coll; g.ben.forEach(b => { const ob = o.ben.find(y => y.name === b.name); if (ob) { b.debt = ob.debt; b.hold_mode = ob.hold_mode; } }); } });
    Object.assign(CM, { groups: n.groups, glob: n.glob, vat: n.vat, limit: n.limit, baseline: n.baseline, baseline_label: n.baseline_label, base: n.base, bank_acct: n.bank_acct, bank_name: n.bank_name, title: n.title });
    toast(L("✓ تم تحديث النسب والمستفيدين", "✓ Rates reloaded")); route(true);
  };
  const doSave = async (status) => {
    const C = commCalc(CM);
    const rec = { ...JSON.parse(JSON.stringify(CM)), totals: C.T, status: status || CM.status || "draft" };
    if (!saved) Object.assign(rec, { created_by: me.email, created_by_name: me.full_name, created_at: nowIso() });
    if (status === "approved") Object.assign(rec, { approved_by: me.full_name, approved_email: me.email, approved_at: nowIso() });
    if (status === "draft") { delete rec.approved_by; delete rec.approved_email; delete rec.approved_at; }
    await Store.put("comm", rec); await Store.log(saved ? "update" : "create", "comm", rec.month, `${L("عمولة", "Commission")} ${rec.month} • ${L(status === "approved" ? "اعتماد" : "حفظ", status === "approved" ? "approved" : "saved")}`);
    CM = JSON.parse(JSON.stringify(rec)); toast(L("✓ تم الحفظ", "✓ Saved")); route(true);
  };
  if ($("cmSv")) $("cmSv").onclick = () => doSave();
  if ($("cmAp")) $("cmAp").onclick = async () => { if (!await ask(L(`اعتماد عمولة ${monthLabel(CM.month)}؟ لن يمكن تعديلها إلا بإلغاء الاعتماد.`, "Approve this commission?"))) return; await doSave("approved"); };
  if ($("cmUn")) $("cmUn").onclick = async () => { if (!await ask(L("إلغاء الاعتماد لإتاحة التعديل؟", "Unapprove to allow edits?"))) return; await doSave("draft"); };
  if ($("cmDel")) $("cmDel").onclick = async () => { if (!await ask(L("حذف عمولة هذا الشهر؟", "Delete this month?"))) return; await Store.del("comm", CM.id); await Store.log("delete", "comm", CM.month, ""); CM = null; route(true); };
  const file = () => `Commission_${CM.month}`;
  if ($("cmPr")) $("cmPr").onclick = () => printDoc(withDoc(() => commDocHtml(commCalc(CM))));
  if ($("cmPdf")) $("cmPdf").onclick = () => savePdf(withDoc(() => commDocHtml(commCalc(CM))), file());
  if ($("cmWa")) $("cmWa").onclick = () => { const C = commCalc(CM); sendWhatsApp(withDoc(() => commDocHtml(C)), file(), `${C.title} — ${monthLabel(C.month)}\n${L("إجمالي العمولة", "Total commission")}: ${fmtM(C.T.comm, 2)}\n${L("المصروف", "Paid")}: ${fmtM(C.T.paid, 2)}\n${L("محجوز", "Held")}: ${fmtM(C.T.held, 2)}`, ""); };
  if ($("cmJ")) $("cmJ").onclick = () => commJournal(commCalc(CM));
  if ($("cmTpl")) $("cmTpl").onclick = () => commTemplate(CM);
  if ($("cmImp")) $("cmImp").onclick = async () => { const f = await pickFile(".xlsx,.xls"); if (f) await commImport(f); };
};

/* ---------- نموذج الطباعة ---------- */
function commDocHtml(C) {
  const T = C.T, n2 = v => `<td style="direction:ltr;text-align:end">${v === "" || v == null ? "" : fmtM(v, 2)}</td>`;
  const held = `<td style="text-align:center;background:#fff3c4;font-weight:800">${L("محجوز", "Held")}</td>`;
  const rows = C.groups.map(g => `<tr style="background:#dff0d8;font-weight:800"><td>${esc(g.name)}</td>${n2(g.sales)}${n2(g.coll)}${n2(g.net)}<td style="text-align:center">${fmtM(g.rate, 3)}%</td>${n2(g.comm)}<td></td>${n2(g.ben.reduce((a, b) => a + b.paid, 0))}</tr>
    ${g.ben.map(b => `<tr><td style="padding-inline-start:18px">${esc(b.name)}</td><td></td><td></td><td></td><td style="text-align:center">${fmtM(b.pct, 3)}%</td>${n2(b.amt)}${n2(num(b.debt) || "")}${b.held ? held : n2(b.paid)}</tr>`).join("")}
    ${g.unalloc > 0.004 ? `<tr style="color:#777"><td style="padding-inline-start:18px">${L("غير موزع", "Unallocated")} — ${esc(g.name)}</td><td></td><td></td><td></td><td></td>${n2(g.unalloc)}<td colspan="2" style="font-size:10px">${L("لا يدخل في الإجمالي", "not in total")}</td></tr>` : ""}`).join("");
  const grows = C.glob.map(x => `<tr><td>${esc(x.name)}</td><td colspan="2" style="font-size:10.5px">${esc((GKIND().find(k => k[0] === x.kind) || ["", ""])[1])}</td>${n2(x.baseAmt)}<td style="text-align:center">${fmtM(x.pct, 4)}%</td>${n2(x.amt)}<td></td>${x.held ? held : n2(x.paid)}</tr>`).join("");
  const th = `<tr><th>${L("البيان", "Description")}</th><th>${L("المبيعات", "Sales")}</th><th>${L("التحصيلات", "Collections")}</th><th>${L("بدون الضريبة", "Net of VAT")}</th><th>${L("النسبة", "Rate")}</th><th>${L("العمولة", "Commission")}</th><th>${L("مديونية +90", "Debt 90+")}</th><th>${L("العمولة المصروفة", "Paid")}</th></tr>`;
  return docHtml(`${C.title || L("عمولة الأسمدة", "Fertilizer commission")} — ${monthLabel(C.month)}`, `
    <div class="kv"><div><b>${L("عن شهر", "Month")}</b>${esc(monthLabel(C.month))}</div><div><b>${L("الضريبة", "VAT")}</b>${fmtM(C.vat)}%</div><div><b>${L("الحالة", "Status")}</b>${C.status === "approved" ? L("معتمدة", "Approved") : L("مسودة", "Draft")}</div>
      <div><b>${L("إجمالي المبيعات", "Total sales")}</b>${fmtM(T.sales, 2)}</div><div><b>${L("إجمالي التحصيلات", "Total collections")}</b>${fmtM(T.coll, 2)}</div><div><b>${L("التحصيلات بدون الضريبة", "Net collections")}</b>${fmtM(T.net, 2)}</div></div>
    <table style="margin-top:8px"><thead>${th}</thead><tbody>${rows}
      <tr style="background:#1f4e3d;color:#fff;font-weight:800"><td>${L("إجمالي الفروع", "Branches total")}</td>${n2(T.sales)}${n2(T.coll)}${n2(T.net)}<td></td>${n2(T.branchComm)}<td></td>${n2(C.groups.reduce((a, g) => a + g.ben.reduce((s, b) => s + b.paid, 0), 0))}</tr></tbody></table>
    ${C.glob.length ? `<h3>${L("عمولات على إجمالي الفروع", "Commissions on all branches")}</h3><table><thead><tr><th>${L("المستفيد", "Beneficiary")}</th><th colspan="2">${L("الطريقة", "Method")}</th><th>${L("الأساس", "Base")}</th><th>${L("النسبة", "Rate")}</th><th>${L("العمولة", "Commission")}</th><th></th><th>${L("المصروف", "Paid")}</th></tr></thead><tbody>${grows}</tbody></table>` : ""}
    <table style="margin-top:10px;font-size:12.5px"><tbody>
      <tr><td style="font-weight:800">${L("إجمالي العمولة عن الشهر", "Total commission for the month")}</td>${n2(T.comm)}<td style="font-weight:800">${L("إجمالي العمولة المصروفة", "Total commission paid")}</td>${n2(T.paid)}</tr>
      <tr><td>${L("محجوز", "Held")}</td>${n2(T.held)}<td>${L("غير موزع (لا يدخل في الإجمالي)", "Unallocated (not in total)")}</td>${n2(T.unalloc)}</tr>
      <tr style="background:#fff3c4;font-weight:800"><td colspan="4" style="text-align:center">${L("تم احتساب عمولة", "Commission calculated")} ${fmtM(T.comm, 2)} ${L("عن تحصيلات", "on collections of")} ${fmtM(T.net, 2)} ${L("ومبيعات", "and sales of")} ${fmtM(T.sales, 2)}</td></tr>
      ${num(C.baseline) ? `<tr><td>${esc(C.baseline_label || L("متوسط التحصيلات الأساسي", "Baseline"))}</td>${n2(C.baseline)}<td>${L("الزيادة عن المتوسط", "Growth over baseline")}</td>${n2(T.growth)}</tr>` : ""}
    </tbody></table>
    ${C.notes ? `<h3>${L("ملاحظات", "Notes")}</h3><div style="font-size:12px">${esc(C.notes)}</div>` : ""}
    <div class="sig">${sigCell(L("إعداد", "Prepared by"), C.created_by_name || me.full_name, C.created_by || me.email)}<div>${L("المحاسب", "Accountant")}<br>&nbsp;</div>${C.approved_by ? sigCell(L("المدير العام", "General manager"), C.approved_by, C.approved_email) : `<div>${L("المدير العام", "General manager")}<br>&nbsp;</div>`}<div>${L("المراجعة", "Review")}<br>&nbsp;</div></div>`, { no: C.month, sub: today() });
}

/* ---------- قيد الصرف (Excel): مدين لكل مستفيد ودائن البنك ---------- */
function commJournal(C) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const desc = `${C.title || "عمولة الأسمدة"} ${L("عن شهر", "for")} ${monthLabel(C.month)}`;
  const P = commPayees(C).filter(p => p.paid > 0);
  const aoa = [[desc], [], ["م", "كود الحساب", "اسم الحساب", "الفرع", "مدين", "دائن", "البيان"]];
  P.forEach((p, i) => aoa.push([i + 1, p.acct, p.name, p.branch, r2(p.paid), "", desc]));
  aoa.push([P.length + 1, C.bank_acct || "", C.bank_name || L("البنك", "Bank"), "", "", r2(P.reduce((a, p) => a + p.paid, 0)), desc]);
  aoa.push([], ["", "", "الإجمالي", "", r2(P.reduce((a, p) => a + p.paid, 0)), r2(P.reduce((a, p) => a + p.paid, 0))]);
  const held = commPayees(C).filter(p => p.held && p.amt > 0);
  if (held.length) { aoa.push([], ["محجوز (لا يصرف)"]); held.forEach(p => aoa.push(["", p.acct, p.name, p.branch, "", "", `${r2(p.amt)} — مديونية ${fmtM(p.debt, 2)}`])); }
  const miss = P.filter(p => !p.acct).map(p => p.name);
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = [{ wch: 5 }, { wch: 16 }, { wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 36 }];
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(wb, ws, "قيد الصرف");
  XLSX.writeFile(wb, `Commission_Entry_${C.month}.xlsx`); Store.log("export", "comm", C.month, "journal");
  if (miss.length) toast(L("⚠ بدون رقم حساب: ", "⚠ Missing account no: ") + miss.join("، "), 6000);
}

/* ---------- ملف إدخال البيانات (تصدير قالب Excel ثم استيراده) ---------- */
const CT = { meta: "بيانات الشهر", br: "الفروع", ben: "المستفيدون", glob: "عمولات عامة" };
function commTemplate(M) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }, { RTL: true }, { RTL: true }, { RTL: true }] };
  const add = (name, aoa, w) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = w.map(x => ({ wch: x })); XLSX.utils.book_append_sheet(wb, ws, name); };
  add(CT.meta, [["البند", "القيمة", "ملاحظة"], ["الشهر", M.month, "بصيغة YYYY-MM مثل 2026-11"], ["العنوان", M.title || "عمولة الأسمدة", ""], ["نسبة الضريبة %", num(M.vat), "التحصيلات تُقسم على (1 + الضريبة)"], ["حد المديونية أكثر من 90 يوم للحجز", num(M.limit), "يُحجز نصيب المستفيد إذا زادت مديونيته عن الحد"], ["متوسط التحصيلات الأساسي", num(M.baseline), M.baseline_label || ""], ["أساس العمولة", M.base === "sales" ? "المبيعات" : "التحصيلات", "التحصيلات أو المبيعات"], ["حساب البنك", M.bank_acct || "", M.bank_name || ""]], [34, 18, 46]);
  add(CT.br, [["الفرع", "المبيعات", "التحصيلات", "نسبة العمولة %"], ...M.groups.map(g => [g.name, num(g.sales), num(g.coll), num(g.rate)])], [18, 16, 16, 14]);
  add(CT.ben, [["الفرع", "المستفيد", "النسبة %", "مديونية أكثر من 90 يوم", "الصرف (تلقائي / حجز / صرف)", "رقم الحساب"], ...M.groups.flatMap(g => g.ben.map(b => [g.name, b.name, num(b.pct), num(b.debt), { auto: "تلقائي", hold: "حجز", pay: "صرف" }[b.hold_mode || "auto"], b.acct || ""]))], [16, 24, 10, 20, 24, 16]);
  add(CT.glob, [["المستفيد", "الطريقة (إجمالي / زيادة)", "النسبة %", "الصرف (حجز / صرف)", "رقم الحساب"], ...M.glob.map(x => [x.name, x.kind === "growth" ? "زيادة" : "إجمالي", num(x.pct), x.hold_mode === "hold" ? "حجز" : "صرف", x.acct || ""])], [24, 22, 10, 16, 16]);
  XLSX.writeFile(wb, `Commission_Data_${M.month}.xlsx`); Store.log("export", "comm", M.month, "template");
  toast(L("✓ تم تنزيل الملف — اكتب المبيعات والتحصيلات والمديونيات ثم استورده", "✓ Downloaded — fill it, then import"), 5000);
}
async function commImport(file) {
  try {
    const wb = XLSX.read(await file.arrayBuffer());
    const sh = (name, i) => { const s = wb.Sheets[name] || wb.Sheets[wb.SheetNames[i]]; return s ? XLSX.utils.sheet_to_json(s, { header: 1, raw: true, defval: "" }) : []; };
    const meta = sh(CT.meta, 0), br = sh(CT.br, 1).slice(1), ben = sh(CT.ben, 2).slice(1), gl = sh(CT.glob, 3).slice(1);
    const mv = k => { const r = meta.find(x => String(x[0]).trim().startsWith(k)); return r ? r[1] : ""; };
    const s = v => String(v ?? "").trim();
    let ym = s(mv("الشهر")); if (/^\d{4}-\d{1,2}$/.test(ym)) ym = ym.slice(0, 5) + pad(ym.slice(5), 2); else ym = CM ? CM.month : prevMonth();
    const hm = v => /حجز|hold/i.test(s(v)) ? "hold" : /صرف|pay/i.test(s(v)) ? "pay" : "auto";
    const groups = br.filter(r => s(r[0])).map(r => ({ id: uid(), name: s(r[0]), sales: num(r[1]), coll: num(r[2]), rate: r[3] === "" ? 1 : num(r[3]), ben: [] }));
    ben.filter(r => s(r[1])).forEach(r => { let g = groups.find(x => x.name === s(r[0])); if (!g) { g = { id: uid(), name: s(r[0]) || "—", sales: 0, coll: 0, rate: 1, ben: [] }; groups.push(g); } g.ben.push({ name: s(r[1]), pct: num(r[2]), debt: num(r[3]), hold_mode: hm(r[4]), acct: s(r[5]) }); });
    if (!groups.length) throw new Error(L("لم أجد بيانات الفروع في الملف", "No branch rows found"));
    const base = CM && CM.month === ym ? CM : newMonthRec(ym);
    const ex = Store.get("comm", "M-" + ym);
    if (ex && ex.status === "approved") throw new Error(L("عمولة هذا الشهر معتمدة — ألغِ الاعتماد أولاً", "This month is approved — unapprove first"));
    CM = { ...(ex ? JSON.parse(JSON.stringify(ex)) : base), id: "M-" + ym, month: ym, title: s(mv("العنوان")) || base.title, vat: mv("نسبة الضريبة") === "" ? base.vat : num(mv("نسبة الضريبة")), limit: mv("حد المديونية") === "" ? base.limit : num(mv("حد المديونية")), baseline: mv("متوسط التحصيلات") === "" ? base.baseline : num(mv("متوسط التحصيلات")), base: /مبيعات/.test(s(mv("أساس العمولة"))) ? "sales" : "coll", bank_acct: s(mv("حساب البنك")) || base.bank_acct, groups,
      glob: gl.filter(r => s(r[0])).map(r => ({ name: s(r[0]), kind: /زيادة|growth/i.test(s(r[1])) ? "growth" : "total", pct: num(r[2]), hold_mode: /حجز|hold/i.test(s(r[3])) ? "hold" : "pay", acct: s(r[4]) })), status: "draft" };
    toast(L(`✓ تم استيراد ${groups.length} فرع و${groups.reduce((a, g) => a + g.ben.length, 0)} مستفيد — راجع ثم اضغط حفظ`, `✓ Imported — review then Save`), 6000);
    if (location.hash !== "#comm/calc") go("comm", "calc"); else route(true);
  } catch (e) { toast("⚠ " + (e.message || e), 6000); }
}

/* ============================ سجل العمولات ============================ */
VIEW_FN["comm/list"] = (m) => {
  const R = commMonths();
  m.innerHTML = `<div class="card"><h2>📚 ${L("سجل العمولات الشهرية", "Monthly commission records")} <span class="act">${can("c.edit") ? `<button class="btn sm green" id="clNew">➕ ${L("عمولة شهر جديد", "New month")}</button>` : ""}${exportBar("cml")}</span></h2><div id="clT"></div></div>`;
  const cols = [{ k: "mN", t: L("الشهر", "Month") }, { k: "sales", t: L("المبيعات", "Sales"), n: 1, d: 2, sum: 1 }, { k: "coll", t: L("التحصيلات", "Collections"), n: 1, d: 2, sum: 1 }, { k: "net", t: L("بدون الضريبة", "Net"), n: 1, d: 2, sum: 1 }, { k: "comm", t: L("إجمالي العمولة", "Commission"), n: 1, d: 2, sum: 1 }, { k: "paid", t: L("المصروف", "Paid"), n: 1, d: 2, sum: 1 }, { k: "held", t: L("محجوز", "Held"), n: 1, d: 2, sum: 1 }, { k: "stN", t: L("الحالة", "Status"), f: r => r.status === "approved" ? `<span class="tag green">✅ ${L("معتمدة", "Approved")}</span>` : `<span class="tag amber">📝 ${L("مسودة", "Draft")}</span>` }, { k: "by", t: L("إعداد", "By") }];
  const rows = R.map(r => { const T = commCalc(r).T; return { ...r, mN: monthLabel(r.month), sales: T.sales, coll: T.coll, net: T.net, comm: T.comm, paid: T.paid, held: T.held, stN: r.status === "approved" ? L("معتمدة", "Approved") : L("مسودة", "Draft"), by: r.created_by_name || "" }; });
  mountTable($("clT"), cols, rows, { total: 1, click: r => { CM = JSON.parse(JSON.stringify(Store.get("comm", r.id))); go("comm", "calc"); }, empty: L("لا توجد عمولات محفوظة بعد", "No records yet") });
  if ($("clNew")) $("clNew").onclick = () => { CM = null; go("comm", "calc"); };
  wireExport(m, "cml", () => ({ title: L("سجل العمولات الشهرية", "Monthly commissions"), file: "Commission_Records", cols: cols.map(c => ({ ...c, f: null })), rows }));
};

/* ============================ تقرير المبيعات والتحصيلات ============================ */
const CSR = { y: String(new Date().getFullYear()), v: "coll" };
VIEW_FN["comm/sales"] = (m) => {
  const all = commMonths().slice().reverse(), years = [...new Set(all.map(r => r.month.slice(0, 4)))].sort().reverse();
  if (years.length && !years.includes(CSR.y)) CSR.y = years[0];
  const R = all.filter(r => r.month.startsWith(CSR.y)).map(commCalc);
  const brs = [...new Set(R.flatMap(r => r.groups.map(g => g.name)))];
  m.innerHTML = `<div class="card"><h2>📈 ${L("المبيعات والتحصيلات والعمولة", "Sales, collections & commission")} <span class="act">${exportBar("cs1")}</span></h2>
    <div class="toolbar"><select id="csY">${(years.length ? years : [CSR.y]).map(y => `<option ${y === CSR.y ? "selected" : ""}>${y}</option>`).join("")}</select>
      <div class="chips" id="csV">${[["sales", L("المبيعات", "Sales")], ["coll", L("التحصيلات", "Collections")], ["comm", L("العمولة", "Commission")]].map(c => `<button class="chip ${CSR.v === c[0] ? "on" : ""}" data-v="${c[0]}">${esc(c[1])}</button>`).join("")}</div></div>
    <div class="chart" style="height:300px"><canvas id="csC"></canvas></div><div id="csT" class="mt"></div></div>
    <div class="card"><h2>👥 ${L("العمولة حسب المستفيد", "Commission by beneficiary")} ${exportBar("cs2")}</h2><div id="csB"></div></div>`;
  const val = (g, v) => v === "sales" ? num(g.sales) : v === "coll" ? num(g.coll) : g.comm;
  const cols = [{ k: "br", t: L("الفرع", "Branch") }, ...R.map(r => ({ k: r.month, t: monthLabel(r.month), n: 1, d: 0, sum: 1 })), { k: "tot", t: L("الإجمالي", "Total"), n: 1, d: 0, sum: 1 }];
  const rows = brs.map(b => { const o = { br: b, tot: 0 }; R.forEach(r => { const g = r.groups.find(x => x.name === b); o[r.month] = g ? val(g, CSR.v) : 0; o.tot += o[r.month]; }); return o; });
  if (CSR.v === "comm") { const o = { br: L("عمولات عامة", "General"), tot: 0 }; R.forEach(r => { o[r.month] = r.T.globComm; o.tot += o[r.month]; }); rows.push(o); }
  mountTable($("csT"), cols, rows, { total: 1, empty: L("لا توجد بيانات — احفظ عمولة شهر أولاً", "No data yet") });
  const P = new Map();
  R.forEach(r => commPayees(r).forEach(p => { const x = P.get(p.name) || { name: p.name, branch: p.branch, acct: p.acct, amt: 0, paid: 0, held: 0, n: 0 }; x.amt += p.amt; x.paid += p.paid; x.held += p.held ? p.amt : 0; x.n++; P.set(p.name, x); }));
  const prow = [...P.values()].sort((a, b) => b.amt - a.amt);
  const pcols = [{ k: "name", t: L("المستفيد", "Beneficiary") }, { k: "branch", t: L("الفرع", "Branch") }, { k: "acct", t: L("رقم الحساب", "Account") }, { k: "n", t: L("عدد الأشهر", "Months"), n: 1, d: 0 }, { k: "amt", t: L("العمولة المستحقة", "Earned"), n: 1, d: 2, sum: 1 }, { k: "paid", t: L("المصروف", "Paid"), n: 1, d: 2, sum: 1 }, { k: "held", t: L("محجوز", "Held"), n: 1, d: 2, sum: 1 }];
  mountTable($("csB"), pcols, prow, { total: 1 });
  $("csY").onchange = () => { CSR.y = $("csY").value; route(true); };
  $$("#csV .chip").forEach(c => c.onclick = () => { CSR.v = c.dataset.v; route(true); });
  wireExport(m, "cs1", () => ({ title: `${L("تقرير", "Report")} ${({ sales: L("المبيعات", "Sales"), coll: L("التحصيلات", "Collections"), comm: L("العمولة", "Commission") })[CSR.v]} ${CSR.y}`, file: `Sales_${CSR.v}_${CSR.y}`, cols, rows }));
  wireExport(m, "cs2", () => ({ title: `${L("العمولة حسب المستفيد", "Commission by beneficiary")} ${CSR.y}`, file: `Commission_Beneficiaries_${CSR.y}`, cols: pcols, rows: prow }));
  if (window.Chart && R.length) {
    const pal = ["#2f6fb5", "#12C2C2", "#3aa56b", "#F2B33D", "#FF7A5C", "#6f569a", "#c39257", "#1C5596"];
    new Chart($("csC"), { type: "bar", data: { labels: R.map(r => monthLabel(r.month)), datasets: rows.map((x, i) => ({ label: x.br, backgroundColor: pal[i % pal.length], borderRadius: 4, data: R.map(r => x[r.month]) })) }, options: { maintainAspectRatio: false, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true } }, plugins: { legend: { position: "bottom" } } } });
  }
};

/* ============================ النسب والمستفيدون ============================ */
VIEW_FN["comm/setup"] = (m) => {
  VIEW_LIVE = false;
  if (!can("c.edit")) { m.innerHTML = `<div class="card empty">${L("غير مسموح", "Not allowed")}</div>`; return; }
  const c = JSON.parse(JSON.stringify(commCfg()));
  const draw = () => {
    m.innerHTML = `<div class="card"><h2>⚙️ ${L("إعداد العمولة: النسب والمستفيدون", "Commission setup")} <span class="act"><button class="btn sm green" id="csSv">💾 ${L("حفظ الإعداد", "Save setup")}</button></span></h2>
      <p class="note">${L("هذه النسب تُنسخ لكل شهر جديد. تعديلها لا يغير الأشهر المحفوظة إلا بزر «تحديث النسب من الإعداد» داخل الشهر.", "These rates are copied into each new month.")}</p>
      <div class="form f4">
        <div><label>${L("عنوان الكشف", "Title")}</label><input data-c="title" value="${esc(c.title || "")}"></div>
        <div><label>${L("نسبة الضريبة %", "VAT %")}</label><input data-c="vat" class="ltr" value="${esc(c.vat)}"></div>
        <div><label>${L("حد المديونية +90 يوم للحجز", "Debt 90+ hold limit")}</label><input data-c="limit" class="ltr" value="${esc(c.limit)}"></div>
        <div><label>${L("أساس العمولة", "Commission base")}</label><select data-c="base"><option value="coll">${L("التحصيلات", "Collections")}</option><option value="sales" ${c.base === "sales" ? "selected" : ""}>${L("المبيعات", "Sales")}</option></select></div>
        <div><label>${L("وصف متوسط التحصيلات الأساسي", "Baseline label")}</label><input data-c="baseline_label" value="${esc(c.baseline_label || "")}"></div>
        <div><label>${L("متوسط التحصيلات الأساسي", "Baseline amount")}</label><input data-c="baseline" class="ltr" value="${esc(c.baseline)}"></div>
        <div><label>${L("رقم حساب البنك (للقيد)", "Bank account (entry)")}</label><input data-c="bank_acct" class="ltr" value="${esc(c.bank_acct || "")}"></div>
        <div><label>${L("اسم البنك", "Bank name")}</label><input data-c="bank_name" value="${esc(c.bank_name || "")}"></div>
      </div></div>
      <div class="grid">${c.groups.map((g, gi) => `<div class="card"><h2><input class="fld" data-g="${gi}" data-k="name" value="${esc(g.name)}" style="font-weight:800;width:140px"> <span class="note">${L("نسبة الفرع %", "Rate %")}</span><input class="fld ltr" data-g="${gi}" data-k="rate" value="${esc(g.rate)}" style="width:64px"><button class="btn xs red" data-xg="${gi}">✕</button></h2>
        <div class="tw"><table class="lines" style="width:100%"><thead><tr><th>${L("المستفيد", "Beneficiary")}</th><th>%</th><th>${L("رقم الحساب", "Account")}</th><th></th></tr></thead><tbody>${g.ben.map((b, bi) => `<tr><td><input style="width:100%;min-width:110px" data-g="${gi}" data-b="${bi}" data-k="name" value="${esc(b.name)}"></td><td><input class="ltr" style="width:52px" data-g="${gi}" data-b="${bi}" data-k="pct" value="${esc(b.pct)}"></td><td><input class="ltr" style="width:118px" data-g="${gi}" data-b="${bi}" data-k="acct" value="${esc(b.acct || "")}"></td><td><button class="btn xs red" data-xb="${gi}.${bi}">✕</button></td></tr>`).join("")}</tbody></table></div>
        <div class="row mt"><button class="btn xs ghost" data-ab="${gi}">➕ ${L("مستفيد", "Beneficiary")}</button><span class="sp"></span><span class="note">${L("المجموع", "Sum")}: ${fmtM(g.ben.reduce((a, b) => a + num(b.pct), 0), 3)}% ${g.ben.reduce((a, b) => a + num(b.pct), 0) < 100 ? `(${L("الباقي غير موزع", "rest unallocated")})` : ""}</span></div></div>`).join("")}
        <div class="card" style="display:flex;align-items:center;justify-content:center"><button class="btn green" id="csAg">➕ ${L("إضافة فرع", "Add branch")}</button></div></div>
      <div class="card"><h2>👥 ${L("عمولات على إجمالي الفروع", "Commissions on all branches")} <button class="btn sm ghost" id="csAx">➕ ${L("إضافة", "Add")}</button></h2>
        <table class="lines"><thead><tr><th>${L("المستفيد", "Beneficiary")}</th><th>${L("الطريقة", "Method")}</th><th>%</th><th>${L("رقم الحساب", "Account")}</th><th></th></tr></thead><tbody>${c.glob.map((x, i) => `<tr><td><input data-x="${i}" data-k="name" value="${esc(x.name)}"></td><td><select data-x="${i}" data-k="kind">${GKIND().map(k => `<option value="${k[0]}" ${x.kind === k[0] ? "selected" : ""}>${esc(k[1])}</option>`).join("")}</select></td><td><input class="ltr" style="width:80px" data-x="${i}" data-k="pct" value="${esc(x.pct)}"></td><td><input class="ltr" style="width:130px" data-x="${i}" data-k="acct" value="${esc(x.acct || "")}"></td><td><button class="btn xs red" data-xx="${i}">✕</button></td></tr>`).join("")}</tbody></table></div>`;
    const NUMK = ["vat", "limit", "baseline", "rate", "pct"];
    const val = (k, v) => NUMK.includes(k) ? num(v) : v;
    $$("[data-c]", m).forEach(x => x.onchange = () => c[x.dataset.c] = val(x.dataset.c, x.value));
    $$("[data-g]", m).forEach(x => x.onchange = () => { const g = c.groups[+x.dataset.g]; if (x.dataset.b != null) g.ben[+x.dataset.b][x.dataset.k] = val(x.dataset.k, x.value); else g[x.dataset.k] = val(x.dataset.k, x.value); if (x.dataset.k === "pct") draw(); });
    $$("[data-x]", m).forEach(x => x.onchange = () => c.glob[+x.dataset.x][x.dataset.k] = val(x.dataset.k, x.value));
    $$("[data-xg]", m).forEach(x => x.onclick = async () => { if (await ask(L("حذف الفرع من العمولة؟", "Remove branch?"))) { c.groups.splice(+x.dataset.xg, 1); draw(); } });
    $$("[data-xb]", m).forEach(x => x.onclick = () => { const [gi, bi] = x.dataset.xb.split(".").map(Number); c.groups[gi].ben.splice(bi, 1); draw(); });
    $$("[data-ab]", m).forEach(x => x.onclick = () => { c.groups[+x.dataset.ab].ben.push({ name: "", pct: 0, acct: "" }); draw(); });
    $$("[data-xx]", m).forEach(x => x.onclick = () => { c.glob.splice(+x.dataset.xx, 1); draw(); });
    $("csAg").onclick = () => { c.groups.push({ id: uid(), name: L("فرع جديد", "New branch"), rate: 1, ben: [] }); draw(); };
    $("csAx").onclick = () => { c.glob.push({ name: "", kind: "total", pct: 0, acct: "" }); draw(); };
    $("csSv").onclick = async () => {
      c.groups.forEach(g => g.ben = g.ben.filter(b => String(b.name).trim())); c.glob = c.glob.filter(x => String(x.name).trim());
      await Store.put("comm", { ...c, id: "cfg" }); await Store.log("update", "comm", "cfg", L("إعداد نسب العمولة", "Commission setup"));
      toast(L("✓ تم حفظ الإعداد", "✓ Saved")); draw();
    };
  };
  draw();
};
