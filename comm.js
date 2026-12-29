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
// مراحل الكشف: إعداد المحاسب ← المراجعة ← اعتماد الرئيس التنفيذي
const CST = () => ({ draft: ["📝", L("إعداد المحاسب", "Prepared")], reviewed: ["✔️", L("تمت المراجعة", "Reviewed")], approved: ["✅", L("معتمد من الرئيس التنفيذي", "Approved by CEO")] });
const cstTag = (st, saved = true) => !saved ? `<span class="tag gray">${L("جديدة — غير محفوظة", "New — not saved")}</span>` : `<span class="tag ${st === "approved" ? "green" : st === "reviewed" ? "blue" : "amber"}">${(CST()[st || "draft"] || CST().draft).join(" ")}</span>`;
const canReview = () => isAdmin() || can("c.review"), canGM = () => isAdmin() || can("c.approve");
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthLabel = ym => { const [y, mo] = String(ym || "").split("-"); const i = +mo - 1; return i >= 0 && i < 12 ? `${L(MONTHS_AR[i], MONTHS_EN[i])} ${y}` : ym; };
const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}`; };
const HOLD = () => [["auto", L("تلقائي حسب المديونية", "Auto by debt")], ["hold", L("حجز", "Hold")], ["pay", L("صرف", "Pay")]];
const GKIND = () => [["total", L("نسبة من إجمالي التحصيلات بدون الضريبة", "% of total net collections")], ["growth", L("نسبة من الزيادة عن متوسط التحصيلات", "% of growth over baseline")]];

// الإعداد الافتراضي من كشف عمولة نوفمبر 2026
const BEN_ROLE = () => [["", "—"], ["rep", L("مندوب", "Sales rep")], ["acct", L("محاسب", "Accountant")], ["worker", L("عامل", "Worker")]];
const ROLE_ORD = { rep: 0, acct: 1, worker: 2 };
const roleOrd = b => ROLE_ORD[b.role] ?? 3;
const roleName = r => r ? (BEN_ROLE().find(x => x[0] === r) || ["", ""])[1] : "";
const roleTag = b => b.role ? ` <span class="tag ${b.role === "rep" ? "green" : b.role === "acct" ? "blue" : "amber"}" style="font-size:10px">${esc(roleName(b.role))}</span>` : "";
const COMM_DEFAULT = () => ({
  mig14: true, id: "cfg", title: "عمولة الأسمدة", vat: 15, limit: 100000, baseline: 1347322.24, baseline_label: "متوسط تحصيلات 2025", base: "coll", bank_acct: "1202101", bank_name: "بنك الراجحي",
  groups: [
    { id: "g6", code: "1", name: "الرياض", rate: 1, ben: [{ name: "منصور", role: "rep", pct: 95, acct: "120410101080" }, { name: "احمد المهدي", role: "acct", pct: 5, acct: "120410101211" }] },
    { id: "g5", code: "2", name: "القصيم", rate: 1, ben: [{ name: "النور", pct: 95, acct: "" }, { name: "ابراهيم", pct: 5, acct: "1204455797" }] },
    { id: "g1", code: "5", name: "وادي الدواسر", rate: 1, ben: [{ name: "عبد الرحمن", pct: 77, acct: "120410106002" }, { name: "احمد علام", pct: 22, acct: "120410105007" }, { name: "جسوم", pct: 1, acct: "120410105003" }] },
    { id: "g3", code: "7", name: "حائل", rate: 1, ben: [{ name: "اسامه السبكي", pct: 90, acct: "1204455527" }, { name: "بلال", pct: 10, acct: "120410101235" }] },
    { id: "g4", code: "10", name: "خميس مشيط", rate: 1, ben: [{ name: "زين", pct: 95, acct: "1204455933" }, { name: "طلعت", pct: 5, acct: "120410101144" }] },
    { id: "g2", code: "16", name: "طبرجل", rate: 1, ben: [{ name: "فيصل بله", pct: 80, acct: "" }, { name: "عبد الهادي", pct: 10, acct: "120410115006" }, { name: "جمال مياه", pct: 10, acct: "120410115008" }] }
  ],
  glob: [
    { name: "منصور", kind: "total", pct: 0.75, acct: "120410101080" },
    { name: "عبد الله عبد العزيز", kind: "total", pct: 0.125, acct: "120420101106" },
    { name: "محمد فهد محمد", kind: "total", pct: 0.0625, acct: "120410101129" },
    { name: "اسامه رباح الشايب", kind: "growth", pct: 1, acct: "120410101336" }
  ]
});
// كل فرع في العمولة له كود من قائمة الفروع الرسمية، والترتيب دائماً بالكود
function commNorm(o) {
  if (!o || !o.groups) return o;
  o.groups.forEach(g => { if (!g.code) g.code = brCodeOf(g.name); const n = brNameOf(g.code); if (n) g.name = n; });
  o.groups.sort((a, b) => brCmp(a.code || "999", b.code || "999"));
  // ترتيب المستفيدين داخل كل فرع: مندوب ثم محاسب ثم عامل ثم بدون صفة
  o.groups.forEach(g => { if (Array.isArray(g.ben)) g.ben = g.ben.map((b, i) => [b, i]).sort((x, y) => roleOrd(x[0]) - roleOrd(y[0]) || x[1] - y[1]).map(x => x[0]); });
  return o;
}
// تحديث 14: منصور مندوب الرياض (أول مستفيد في الرياض بنصيب من عمولة الرياض) + عمولته على الإجمالي، واحمد المهدي المحاسب
function commMig14(o) {
  if (!o || o.mig14 || !o.groups) return o;
  const g = o.groups.find(x => String(x.code) === "1"); o.mig14 = true;
  if (!g || (g.ben || []).some(b => arNorm(b.name).includes("منصور"))) return o;
  (g.ben || []).forEach(b => { if (arNorm(b.name) === "مهدي" || arNorm(b.name) === "المهدي") { b.name = "احمد المهدي"; b.role = b.role || "acct"; } });
  const used = (g.ben || []).reduce((a, b) => a + num(b.pct), 0), gm = (o.glob || []).find(x => arNorm(x.name).includes("منصور"));
  g.ben = [{ name: "منصور", role: "rep", pct: Math.max(0, r2(100 - used)), acct: gm ? gm.acct || "" : "", debt: 0, hold_mode: "auto" }, ...(g.ben || [])];
  return o;
}
const commCfg = () => commNorm(commMig14(JSON.parse(JSON.stringify(Store.get("comm", "cfg") || COMM_DEFAULT()))));
const commRec = id => { const r = Store.get("comm", id); if (!r) return null; const c = JSON.parse(JSON.stringify(r)); if (c.status === "draft") commMig14(c); return commNorm(c); };
const commMonths = () => Store.list("comm").filter(x => x.id !== "cfg" && x.month).sort((a, b) => String(b.month).localeCompare(String(a.month)));
function newMonthRec(ym, from) {
  const c = from || commCfg(), last = commMonths()[0];
  return { id: "M-" + ym, month: ym, status: "draft", title: c.title || "عمولة الأسمدة", vat: num(c.vat), limit: num(c.limit), baseline: num(c.baseline), baseline_label: c.baseline_label || "", base: c.base || "coll", bank_acct: c.bank_acct || "", bank_name: c.bank_name || "",
    groups: (c.groups || []).map(g => ({ id: g.id || uid(), code: g.code || "", name: g.name, rate: num(g.rate), sales: 0, coll: 0, ben: (g.ben || []).map(b => { const prev = last && (commNorm(JSON.parse(JSON.stringify(last))).groups || []).find(x => String(x.code) === String(g.code))?.ben.find(y => y.name === b.name || arNorm(y.name).includes(arNorm(b.name)) || arNorm(b.name).includes(arNorm(y.name))); return { name: b.name, role: b.role || "", pct: num(b.pct), acct: b.acct || "", debt: prev ? num(prev.debt) : 0, hold_mode: "auto" }; }) })),
    glob: (c.glob || []).map(x => ({ name: x.name, kind: x.kind || "total", pct: num(x.pct), acct: x.acct || "", hold_mode: "pay" })), notes: "" };
}
// الحساب الكامل (يرجع نسخة فيها كل القيم المحسوبة)
function commCalc(M) {
  M = commNorm({ ...M, groups: (M.groups || []).map(g => ({ ...g })) });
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
  if (!CM) { const ym = prevMonth(); CM = commRec("M-" + ym) || newMonthRec(ym); }
  commNorm(CM);
  const saved = Store.get("comm", CM.id), locked = (CM.status && CM.status !== "draft") || !edit;
  const inp = (path, v, o = {}) => locked ? `<span class="${o.cls || ""}">${o.txt ?? fmtM(v, 2)}</span>` : `<input class="q ${o.cls || ""}" style="width:${o.w || 120}px" inputmode="decimal" data-v="${path}" value="${esc(v ?? "")}">`;
  m.innerHTML = `<div class="card"><h2>💰 ${esc(CM.title || L("عمولة الأسمدة", "Fertilizer commission"))} — ${esc(monthLabel(CM.month))} ${cstTag(CM.status, !!saved)} ${saved ? `<span class="note">${L("إعداد", "Prepared")}: ${esc(CM.prepared_by || CM.created_by_name || "—")}${CM.reviewed_by ? " • " + L("مراجعة", "Reviewed") + ": " + esc(CM.reviewed_by) : ""}${CM.approved_by ? " • " + L("الرئيس التنفيذي", "CEO") + ": " + esc(CM.approved_by) : ""}</span>` : ""}
      <span class="act">${can("x.export") ? `<button class="btn sm ghost" id="cmTpl">📥 ${L("ملف إدخال البيانات (Excel)", "Data entry file (Excel)")}</button>` : ""}${edit && !locked ? `<button class="btn sm ghost" id="cmImp" title="${L("ملف الإدخال، أو تقارير محاسبي الفروع (يمكن اختيار أكثر من ملف)", "Data file or branch accountant reports (multiple allowed)")}">📤 ${L("استيراد الملف / تقارير الفروع", "Import file / branch reports")}</button><button class="btn sm" id="cmFromRep" title="${L("بناء العمولة من التقارير الشهرية التي سجلتها الفروع في الموقع لهذا الشهر", "Build from the monthly reports entered by branches")}">📋 ${L("من تقارير الفروع الشهرية", "From branch monthly reports")}</button>` : ""}</span></h2>
    <div class="toolbar"><label>${L("الشهر", "Month")} <input type="month" id="cmM" value="${esc(CM.month)}"></label>
      ${!locked ? `<label>${L("الضريبة %", "VAT %")} ${inp("vat", CM.vat, { w: 60 })}</label><label>${L("حد المديونية +90 يوم للحجز", "Debt 90+ hold limit")} ${inp("limit", CM.limit, { w: 110 })}</label><label>${esc(CM.baseline_label || L("متوسط التحصيلات الأساسي", "Baseline"))} ${inp("baseline", CM.baseline, { w: 120 })}</label>` : `<span class="note">${L("الضريبة", "VAT")} ${fmtM(CM.vat)}% • ${L("حد الحجز", "Hold limit")} ${fmtM(CM.limit)} • ${esc(CM.baseline_label || "")} ${fmtM(CM.baseline, 2)}</span>`}
      <span class="sp"></span>${edit && !locked && saved ? "" : ""}${edit && !locked ? `<button class="btn sm ghost" id="cmRe" title="${L("يعيد المستفيدين والنسب من شاشة «النسب والمستفيدون» مع الإبقاء على المبيعات والتحصيلات", "Reload beneficiaries/rates from setup, keep sales")}">🔄 ${L("تحديث النسب من الإعداد", "Reload rates")}</button>` : ""}</div>
    <p class="note">${L("عمولة الفرع = التحصيلات ÷ (1 + الضريبة) × نسبة الفرع. يُحجز نصيب المستفيد تلقائياً إذا زادت مديونيته لأكثر من 90 يوماً عن الحد، ويمكن اختيار «صرف» أو «حجز» يدوياً.", "Branch commission = collections ÷ (1 + VAT) × branch rate. A share is held automatically when 90+ day debt exceeds the limit.")}</p>
    <div id="cmK"></div></div>
    <div class="card"><h2>🏬 ${L("الفروع والمستفيدون", "Branches & beneficiaries")}</h2><div class="tw"><table class="cm-t"><thead><tr><th>${L("البيان", "Description")}</th><th class="n">${L("المبيعات (بدون الضريبة)", "Sales (net of VAT)")}</th><th class="n">${L("التحصيلات", "Collections")}</th><th class="n">${L("التحصيلات بدون الضريبة", "Collections net of VAT")}</th><th class="n">${L("النسبة %", "Rate %")}</th><th class="n">${L("العمولة", "Commission")}</th><th class="n">${L("مديونية +90", "Debt 90+")}</th><th>${L("الصرف", "Payment")}</th><th class="n">${L("العمولة المصروفة", "Paid")}</th></tr></thead><tbody>
      ${CM.groups.map((g, gi) => `<tr class="cm-g"><td><span class="tag">${esc(g.code || "—")}</span> <b>${esc(g.name)}</b>${g.note ? `<div class="note" style="font-size:.78rem">⚠ ${esc(g.note)}</div>` : ""}</td><td class="n">${inp(`groups.${gi}.sales`, g.sales)}</td><td class="n">${inp(`groups.${gi}.coll`, g.coll)}</td><td class="n" data-o="g${gi}.net"></td><td class="n">${inp(`groups.${gi}.rate`, g.rate, { w: 60 })}</td><td class="n"><b data-o="g${gi}.comm"></b></td><td></td><td></td><td class="n" data-o="g${gi}.paid"></td></tr>
        ${g.ben.map((b, bi) => `<tr><td style="padding-inline-start:22px">${esc(b.name)}${roleTag(b)}</td><td></td><td></td><td></td><td class="n">${inp(`groups.${gi}.ben.${bi}.pct`, b.pct, { w: 60 })}</td><td class="n" data-o="g${gi}.b${bi}.amt"></td><td class="n">${inp(`groups.${gi}.ben.${bi}.debt`, b.debt, { w: 110 })}</td>
          <td>${locked ? `<span data-o="g${gi}.b${bi}.st"></span>` : `<select data-v="groups.${gi}.ben.${bi}.hold_mode">${HOLD().map(h => `<option value="${h[0]}" ${(b.hold_mode || "auto") === h[0] ? "selected" : ""}>${esc(h[1])}</option>`).join("")}</select> <span data-o="g${gi}.b${bi}.st"></span>`}</td><td class="n" data-o="g${gi}.b${bi}.paid"></td></tr>`).join("")}
        <tr class="cm-bt"><td style="padding-inline-start:22px">Σ ${L("إجمالي", "Total")} ${esc(g.name)}</td><td></td><td></td><td></td><td></td><td class="n"><b data-o="g${gi}.comm2"></b></td><td></td><td></td><td class="n"><b data-o="g${gi}.paid2"></b></td></tr>
        <tr class="cm-u" data-o="g${gi}.urow"><td style="padding-inline-start:22px" colspan="5">${L("غير موزع (لا يدخل في الإجمالي)", "Unallocated (not in total)")} — ${esc(g.name)}</td><td class="n" data-o="g${gi}.un"></td><td colspan="3"></td></tr>`).join("")}
      <tr class="cm-tot"><td>${L("إجمالي الفروع", "Branches total")}</td><td class="n" data-o="T.sales"></td><td class="n" data-o="T.coll"></td><td class="n" data-o="T.net"></td><td></td><td class="n" data-o="T.branchComm"></td><td></td><td></td><td class="n" data-o="T.bpaid"></td></tr>
      </tbody></table></div></div>
    <div class="card"><h2>👥 ${L("عمولات على إجمالي الفروع", "Commissions on all branches")}</h2><div class="tw"><table class="cm-t"><thead><tr><th>${L("المستفيد", "Beneficiary")}</th><th>${L("الطريقة", "Method")}</th><th class="n">${L("الأساس", "Base")}</th><th class="n">${L("النسبة %", "Rate %")}</th><th class="n">${L("العمولة", "Commission")}</th><th>${L("الصرف", "Payment")}</th><th class="n">${L("المصروف", "Paid")}</th></tr></thead><tbody>
      ${CM.glob.map((x, i) => `<tr><td>${esc(x.name)}</td><td>${esc((GKIND().find(k => k[0] === x.kind) || ["", ""])[1])}</td><td class="n" data-o="x${i}.base"></td><td class="n">${inp(`glob.${i}.pct`, x.pct, { w: 70 })}</td><td class="n"><b data-o="x${i}.amt"></b></td><td>${locked ? `<span data-o="x${i}.st"></span>` : `<select data-v="glob.${i}.hold_mode">${HOLD().filter(h => h[0] !== "auto").map(h => `<option value="${h[0]}" ${(x.hold_mode || "pay") === h[0] ? "selected" : ""}>${esc(h[1])}</option>`).join("")}</select>`}</td><td class="n" data-o="x${i}.paid"></td></tr>`).join("") || `<tr><td colspan="7" class="note">${L("لا يوجد", "None")}</td></tr>`}
      </tbody></table></div>
      ${repsCard(CM)}
      <div class="form mt"><div class="full"><label>${L("ملاحظات", "Notes")}</label>${locked ? `<div>${esc(CM.notes || "—")}</div>` : `<input id="cmN" value="${esc(CM.notes || "")}">`}</div></div>
      <div class="row mt"><span class="sp"></span>
        ${can("x.export") ? `<button class="btn ghost" id="cmPr">🖨️ ${L("طباعة", "Print")}</button><button class="btn ghost" id="cmPdf">📕 PDF</button>${canApv() ? `<button class="btn ghost" id="cmApv" title="${L("أسماء وتوقيعات مربعات الاعتماد وإظهارها", "Approval names & signatures")}">✍️ ${L("الاعتمادات", "Approvals")}</button>` : ""}<button class="btn ghost" id="cmJ">📗 ${L("قيد الصرف (Excel)", "Payment entry (Excel)")}</button><button class="btn ghost" id="cmJ2" title="${L("نفس القيد بصيغة Excel 97-2003 إن لم يقبل المتكامل الصيغة الحديثة", "Same entry as Excel 97-2003")}">📗 ${L("قيد الصرف .xls", "Entry .xls")}</button>` : ""}${can("x.whatsapp") ? `<button class="btn wa" id="cmWa">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}
        ${edit && !locked ? `<button class="btn" id="cmSv">💾 ${L("حفظ", "Save")}</button>` : ""}
        ${canReview() && saved && (CM.status || "draft") === "draft" ? `<button class="btn" id="cmRv">✔️ ${L("تمت المراجعة", "Mark reviewed")}</button>` : ""}
        ${canGM() && saved && CM.status === "reviewed" ? `<button class="btn green" id="cmAp">✅ ${L("اعتماد الرئيس التنفيذي", "CEO approval")}</button>` : ""}
        ${(canReview() || canGM()) && saved && CM.status && CM.status !== "draft" ? `<button class="btn ghost" id="cmUn">↩️ ${L("إرجاع للمحاسب للتعديل", "Return to accountant")}</button>` : ""}
        ${isAdmin() && saved && CM.status !== "approved" ? `<button class="btn red" id="cmDel">🗑️</button>` : ""}
      </div></div>`;
  const get = (o, path) => path.split(".").reduce((a, k) => a == null ? a : a[k], o);
  const set = (o, path, v) => { const ks = path.split("."), last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; };
  const out = (k, v) => { const e = m.querySelector(`[data-o="${k}"]`); if (e) e.innerHTML = v; };
  const refresh = () => {
    const C = commCalc(CM), T = C.T;
    C.groups.forEach((g, gi) => {
      out(`g${gi}.net`, fmtM(g.net, 2)); out(`g${gi}.comm`, fmtM(g.comm, 2)); out(`g${gi}.comm2`, fmtM(g.alloc, 2)); out(`g${gi}.paid2`, fmtM(g.ben.reduce((a, b) => a + b.paid, 0), 2)); out(`g${gi}.paid`, fmtM(g.ben.reduce((a, b) => a + b.paid, 0), 2));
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
    CM = commRec("M-" + ym) || newMonthRec(ym); route(true);
  };
  if ($("cmRe")) $("cmRe").onclick = () => {
    const n = newMonthRec(CM.month);
    n.groups.forEach(g => { const o = CM.groups.find(x => String(x.code) === String(g.code)); if (o) { g.sales = o.sales; g.coll = o.coll; g.ben.forEach(b => { const ob = o.ben.find(y => y.name === b.name); if (ob) { b.debt = ob.debt; b.hold_mode = ob.hold_mode; } }); } });
    Object.assign(CM, { groups: n.groups, glob: n.glob, vat: n.vat, limit: n.limit, baseline: n.baseline, baseline_label: n.baseline_label, base: n.base, bank_acct: n.bank_acct, bank_name: n.bank_name, title: n.title });
    toast(L("✓ تم تحديث النسب والمستفيدين", "✓ Rates reloaded")); route(true);
  };
  const doSave = async (status) => {
    const C = commCalc(CM);
    const rec = { ...JSON.parse(JSON.stringify(CM)), totals: C.T, status: status || CM.status || "draft" };
    if (!saved) Object.assign(rec, { created_by: me.email, created_by_name: me.full_name, created_at: nowIso() });
    if (!status || status === "draft") Object.assign(rec, { prepared_by: me.full_name, prepared_email: me.email, prepared_at: nowIso() });
    if (status === "reviewed") Object.assign(rec, { reviewed_by: me.full_name, reviewed_email: me.email, reviewed_at: nowIso() });
    if (status === "approved") Object.assign(rec, { approved_by: me.full_name, approved_email: me.email, approved_at: nowIso() });
    if (status === "draft") ["reviewed_by", "reviewed_email", "reviewed_at", "approved_by", "approved_email", "approved_at"].forEach(k => delete rec[k]);
    await Store.put("comm", rec); await Store.log(saved ? "update" : "create", "comm", rec.month, `${L("عمولة", "Commission")} ${rec.month} • ${status ? CST()[status][1] : L("حفظ", "saved")}`);
    CM = JSON.parse(JSON.stringify(rec)); toast(L("✓ تم الحفظ", "✓ Saved")); route(true);
  };
  if ($("cmSv")) $("cmSv").onclick = () => doSave();
  if ($("cmRv")) $("cmRv").onclick = async () => { if (!await ask(L(`تأكيد مراجعة عمولة ${monthLabel(CM.month)}؟`, "Confirm review?"))) return; await doSave("reviewed"); };
  if ($("cmAp")) $("cmAp").onclick = async () => { if (!await ask(L(`اعتماد عمولة ${monthLabel(CM.month)} من الرئيس التنفيذي؟`, "CEO approval?"))) return; await doSave("approved"); };
  if ($("cmUn")) $("cmUn").onclick = async () => { if (!await ask(L("إرجاع الكشف للمحاسب للتعديل؟ ستُلغى المراجعة والاعتماد.", "Return to accountant? Review and approval are cleared."))) return; await doSave("draft"); };
  if ($("cmDel")) $("cmDel").onclick = async () => { if (!await ask(L("حذف عمولة هذا الشهر؟", "Delete this month?"))) return; await Store.del("comm", CM.id); await Store.log("delete", "comm", CM.month, ""); CM = null; route(true); };
  const file = () => `Commission_${CM.month}`;
  if ($("cmPr")) $("cmPr").onclick = () => printDoc(withDoc(() => commDocHtml(commCalc(CM))));
  if ($("cmPdf")) $("cmPdf").onclick = () => savePdf(withDoc(() => commDocHtml(commCalc(CM))), file());
  if ($("cmWa")) $("cmWa").onclick = () => { const C = commCalc(CM); sendWhatsApp(withDoc(() => commDocHtml(C)), file(), `${C.title} — ${monthLabel(C.month)}\n${L("إجمالي العمولة", "Total commission")}: ${fmtM(C.T.comm, 2)}\n${L("المصروف", "Paid")}: ${fmtM(C.T.paid, 2)}\n${L("محجوز", "Held")}: ${fmtM(C.T.held, 2)}`, ""); };
  if ($("cmApv")) $("cmApv").onclick = () => apvDlg();
  if ($("cmJ")) $("cmJ").onclick = () => commJournal(commCalc(CM));
  if ($("cmJ2")) $("cmJ2").onclick = () => commJournal(commCalc(CM), "xls");
  if ($("cmFromRep")) $("cmFromRep").onclick = () => mrepToComm(CM.month);
  if ($("cmTpl")) $("cmTpl").onclick = () => commTemplate(CM);
  if ($("cmImp")) $("cmImp").onclick = () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.xlsm"; inp.multiple = true; inp.onchange = () => commImport([...inp.files]); inp.click(); };
};

// تقارير محاسبي الفروع المستوردة (للعرض)
function repsCard(M) {
  const R = (M.groups || []).flatMap(g => (g.reps || []).map(r => ({ code: g.code, br: g.name, ...r })));
  if (!R.length) return "";
  const pc = v => v ? Math.round(num(v) * 100) + "%" : "";
  return `<details class="mt"><summary style="cursor:pointer;font-weight:800;color:var(--navy)">📋 ${L("تقارير محاسبي الفروع المستوردة", "Imported branch accountant reports")} (${R.length})</summary><div class="tw mt">${tableHtml([{ k: "code", t: L("كود", "Code") }, { k: "br", t: L("الفرع", "Branch") }, { k: "name", t: L("المندوب", "Representative") }, { k: "sales", t: L("مبيعات الشهر", "Sales"), n: 1, d: 2 }, { k: "sales_cmp", t: L("مقارن", "Comparison"), n: 1, d: 2 }, { k: "sales_g", t: L("نمو", "Growth"), f: r => pc(r.sales_g || (num(r.sales_cmp) ? (r.sales - r.sales_cmp) / r.sales_cmp : 0)) }, { k: "coll", t: L("تحصيل الشهر", "Collections"), n: 1, d: 2 }, { k: "coll_cmp", t: L("مقارن", "Comparison"), n: 1, d: 2 }, { k: "coll_g", t: L("نمو", "Growth"), f: r => pc(r.coll_g || (num(r.coll_cmp) ? (r.coll - r.coll_cmp) / r.coll_cmp : 0)) }, { k: "coll90", t: L("تحصيلات +90", "Coll. 90+"), n: 1, d: 2 }, { k: "debt90", t: L("مديونية +90", "Debt 90+"), n: 1, d: 2 }, { k: "recon", t: L("المطابقات", "Reconciliations"), f: r => pc(r.recon) }, { k: "notices", t: L("الإشعارات", "Notices"), f: r => pc(r.notices) }, { k: "notes", t: L("ملاحظات", "Notes") }], R)}</div></details>`;
}
/* ---------- نموذج الطباعة ---------- */
function commDocHtml(C) {
  const T = C.T, en = DOCMODE === "en", both = DOCMODE !== "ar" && DOCMODE !== "en";
  const H = (ar, e) => en ? e : both ? `${ar}<small class="cm-en">${e}</small>` : ar;
  const n2 = (v, b) => `<td class="cm-n">${v === "" || v == null ? "" : b ? `<b>${fmtM(v, 2)}</b>` : fmtM(v, 2)}</td>`;
  const held = `<td class="cm-held">${L("محجوز", "Held")}</td>`;
  const pdOf = g => g.ben.reduce((a, b) => a + b.paid, 0);
  const rows = C.groups.map(g => `<tr class="cm-gh"><td><b>${esc(g.code || "")} • ${esc(g.name)}</b></td>${n2(g.sales)}${n2(g.coll)}${n2(g.net)}<td class="cm-c">${fmtM(g.rate, 3)}%</td><td></td><td></td><td></td><td></td></tr>
    ${g.ben.map(b => `<tr><td class="cm-bn">${esc(b.name)}${b.role ? ` <span class="cm-role r-${esc(b.role)}">${esc(roleName(b.role))}</span>` : ""}</td><td></td><td></td><td></td><td></td><td class="cm-c">${fmtM(b.pct, 3)}%</td>${n2(b.amt)}${n2(num(b.debt) || "")}${b.held ? held : n2(b.paid)}</tr>`).join("")}
    ${g.unalloc > 0.004 ? `<tr class="cm-ua"><td class="cm-bn" colspan="6">${L("غير موزع (لا يدخل في الإجمالي)", "Unallocated (not in total)")}</td>${n2(g.unalloc)}<td></td><td></td></tr>` : ""}
    ${g.note ? `<tr class="cm-ua"><td colspan="9">⚠ ${esc(g.note)}</td></tr>` : ""}
    <tr class="cm-bt"><td>Σ ${L("إجمالي", "Total")} ${esc(g.name)}</td><td colspan="5"></td>${n2(g.alloc, 1)}<td></td>${n2(pdOf(g), 1)}</tr>`).join("");
  const grows = C.glob.map(x => `<tr><td class="cm-bn">${esc(x.name)}</td><td>${x.kind === "growth" ? L("من الزيادة عن متوسط التحصيلات", "of growth over baseline") : L("من إجمالي التحصيلات بدون الضريبة", "of total net collections")}</td>${n2(x.baseAmt)}<td class="cm-c">${fmtM(x.pct, 4)}%</td>${n2(x.amt)}${x.held ? held : n2(x.paid)}</tr>`).join("");
  const kpi = (ar, e, v, cls = "") => `<div class="${cls}"><span>${H(ar, e)}</span><b>${fmtM(v, 2)}</b></div>`;
  const st = (CST()[C.status || "draft"] || [])[1] || "";
  const gPaid = C.glob.reduce((a, x) => a + x.paid, 0), bPaid = C.groups.reduce((a, g) => a + pdOf(g), 0);
  const html = docHtml(`${C.title || L("عمولة الأسمدة", "Fertilizer commission")} — ${monthLabel(C.month)}`, `
    <div class="cm-band"><div><b>${en ? "Fertilizer commission statement" : esc(C.title || "عمولة الأسمدة")}</b>${both ? `<span>Fertilizer commission statement</span>` : ""}</div><div class="cm-bm">${H("عن شهر", "Month")}<b>${esc(monthLabel(C.month))}</b><span>${esc(st)} • ${L("الضريبة", "VAT")} ${fmtM(C.vat)}%</span></div></div>
    <div class="cm-kpi">${kpi("إجمالي المبيعات", "Total sales", T.sales)}${kpi("إجمالي التحصيلات", "Total collections", T.coll)}${kpi("التحصيلات بدون الضريبة", "Net collections", T.net)}${kpi("إجمالي العمولة", "Total commission", T.comm, "k-c")}${kpi("المصروف", "Paid", T.paid, "k-p")}${kpi("محجوز", "Held", T.held, "k-h")}</div>
    <div class="cm-h">${H("أولاً: عمولة الفروع", "1. Branch commissions")}</div>
    <table class="cm-d"><thead><tr><th style="width:24%">${H("الفرع / المستفيد", "Branch / beneficiary")}</th><th>${H("المبيعات", "Sales")}</th><th>${H("التحصيلات", "Collections")}</th><th>${H("بدون الضريبة", "Net of VAT")}</th><th>${H("نسبة الفرع", "Branch rate")}</th><th>${H("نصيب المستفيد", "Share")}</th><th>${H("العمولة", "Commission")}</th><th>${H("مديونية +90", "Debt 90+")}</th><th>${H("المصروف", "Paid")}</th></tr></thead><tbody>${rows}
      <tr class="cm-tt"><td>${L("إجمالي عمولة الفروع", "Total branch commissions")}</td>${n2(T.sales, 1)}${n2(T.coll, 1)}${n2(T.net, 1)}<td></td><td></td>${n2(T.branchComm, 1)}<td></td>${n2(bPaid, 1)}</tr></tbody></table>
    ${C.glob.length ? `<div class="cm-h">${H("ثانياً: عمولات على إجمالي الفروع", "2. Commissions on all branches")}</div>
    <table class="cm-d"><thead><tr><th style="width:24%">${H("المستفيد", "Beneficiary")}</th><th>${H("الطريقة", "Method")}</th><th>${H("الأساس", "Base")}</th><th>${H("النسبة", "Rate")}</th><th>${H("العمولة", "Commission")}</th><th>${H("المصروف", "Paid")}</th></tr></thead><tbody>${grows}
      <tr class="cm-tt"><td colspan="4">${L("إجمالي العمولات العامة", "Total general commissions")}</td>${n2(T.globComm, 1)}${n2(gPaid, 1)}</tr></tbody></table>` : ""}
    <div class="cm-fin">
      <table class="cm-d"><tbody>
        <tr><td>${L("عمولة الفروع", "Branch commissions")}</td>${n2(T.branchComm)}<td>${L("العمولات العامة", "General commissions")}</td>${n2(T.globComm)}</tr>
        <tr class="cm-tt"><td>${L("إجمالي العمولة عن الشهر", "Total commission for the month")}</td>${n2(T.comm, 1)}<td>${L("إجمالي المصروف", "Total paid")}</td>${n2(T.paid, 1)}</tr>
        <tr><td>${L("محجوز (لا يصرف)", "Held (not paid)")}</td>${n2(T.held)}<td>${L("غير موزع (لا يدخل في الإجمالي)", "Unallocated (not in total)")}</td>${n2(T.unalloc)}</tr>
        ${num(C.baseline) ? `<tr><td>${esc(C.baseline_label || L("متوسط التحصيلات الأساسي", "Baseline"))}</td>${n2(C.baseline)}<td>${L("الزيادة عن المتوسط", "Growth over baseline")}</td>${n2(T.growth)}</tr>` : ""}
      </tbody></table>
      <div class="cm-sum">${L("تم احتساب عمولة", "Commission calculated")} <b>${fmtM(T.comm, 2)}</b><br>${L("عن تحصيلات بدون الضريبة", "on net collections of")} <b>${fmtM(T.net, 2)}</b><br>${L("المصروف", "Paid")} <b>${fmtM(T.paid, 2)}</b> • ${L("المحجوز", "Held")} <b>${fmtM(T.held, 2)}</b></div>
    </div>
    ${C.notes ? `<div class="cm-sum" style="background:#f6f9f9;text-align:start"><b>${L("ملاحظات", "Notes")}:</b> ${esc(C.notes)}</div>` : ""}
    ${apvBoxes("comm", { acct: { name: C.prepared_by || C.created_by_name, email: C.prepared_email || C.created_by }, rev: { name: C.reviewed_by, email: C.reviewed_email }, ceo: { name: C.approved_by, email: C.approved_email } })}`, { no: C.month, sub: today() });
  return html.replace('<div class="doc"', '<div class="doc cm1" data-fit="1"');
}

/* ---------- قيد الصرف (Excel): مدين لكل مستفيد ودائن البنك ---------- */
function commJournal(C, fmtX = "xlsx") {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  // نفس شكل القيد المقبول في استيراد المتكامل: الحساب (نص) | مدين | دائن | البيان — أرقام برقمين عشريين فقط
  // سطر مدين للمستفيد يقابله سطر دائن للبنك. الملف بجدول نصوص مشتركة (كما يحفظه Excel) واتجاه الورقة من اليسار
  const P = commPayees(C).filter(p => p.paid > 0), bank = String(C.bank_acct || "").trim();
  const desc = p => `${C.title || "عمولة الأسمدة"} عن شهر ${monthLabel(C.month)} - ${p.branch === L("كل الفروع", "All branches") ? "عمولة على إجمالي الفروع" : "فرع " + p.branch} - ${p.name}`.replace(/[\u2066-\u2069\u200e\u200f]/g, "").replace(/\s+/g, " ").trim();
  const rows = []; P.forEach(p => { const v = Math.round(p.paid * 100) / 100, d = desc(p); rows.push([String(p.acct || "").trim(), v, 0, d], [bank, 0, v, d]); });
  const ws = {}, hd = ["الحساب Account code", "مدين Debit", "دائن Credit", "البيان Description"];
  hd.forEach((h, c) => ws[XLSX.utils.encode_cell({ r: 0, c })] = { t: "s", v: h });
  rows.forEach((r, i) => { const R = i + 1; ws[XLSX.utils.encode_cell({ r: R, c: 0 })] = { t: "s", v: r[0], z: "@" }; [1, 2].forEach(c => ws[XLSX.utils.encode_cell({ r: R, c })] = { t: "n", v: r[c], z: "0.00", w: r[c].toFixed(2) }); ws[XLSX.utils.encode_cell({ r: R, c: 3 })] = { t: "s", v: r[3] }; });
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: 3 } });
  ws["!cols"] = [{ wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 70 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  XLSX.writeFile(wb, `Commission_Entry_${C.month}.${fmtX}`, { bookType: fmtX === "xls" ? "biff8" : "xlsx", bookSST: true, compression: true }); Store.log("export", "comm", C.month, "journal " + fmtX);
  const dr = r2(rows.reduce((a, r) => a + r[1], 0)), cr = r2(rows.reduce((a, r) => a + r[2], 0));
  const miss = P.filter(p => !String(p.acct || "").trim()).map(p => p.name), held = commPayees(C).filter(p => p.held && p.amt > 0);
  if (miss.length || !bank) toast(L("⚠ بدون رقم حساب: ", "⚠ Missing account no: ") + [...miss, ...(bank ? [] : [L("البنك", "Bank")])].join("، "), 6000);
  else if (dr !== cr) toast(L("⚠ القيد غير متوازن", "⚠ Entry not balanced"), 6000);
  else toast(L(`✓ تم التصدير — ${rows.length} سطر • مدين = دائن = ${fmt(dr, 2)}`, `✓ Exported — ${rows.length} lines • ${fmt(dr, 2)}`) + (held.length ? L(` — ${held.length} محجوز غير مدرج`, ` — ${held.length} held not included`) : ""), 6000);
}

/* ---------- ملف إدخال البيانات: نفس شكل «التقرير الشهري لمندوبين الفروع» الذي يرسله محاسب الفرع ----------
   ورقة «الإعدادات» + ورقة لكل فرع (كود-اسم) فيها: الفرع / التاريخ / جدول المندوبين بنفس أعمدة تقرير المحاسب.
   الاستيراد يقبل هذا الملف، أو ملف محاسب فرع واحد كما هو (أو عدة ملفات معاً). */
const REP_COLS = () => [
  ["name", "إسم المندوب", [["مندوب"]]], ["sales", "مبيعات الشهر", [["مبيعاتالشهر"]], ["مقارن"]], ["sales_cmp", "مبيعات شهر مقارن", [["مبيعات", "مقارن"]]], ["sales_g", "معدل نمو المبيعات", [["نمو", "مبيعات"]]],
  ["coll", "تحصيل الشهر", [["تحصيلالشهر"]], ["مقارن"]], ["coll_cmp", "تحصيل مقارن", [["تحصيل", "مقارن"]]], ["coll_g", "معدل النمو التحصيل", [["نمو", "تحصيل"]]],
  ["coll90", "تحصيلات أكثر من 90 يوم", [["تحصيلات", "90"], ["تحصيلات", "٩٠"], ["تحصيلاتاكثر"]]], ["debt90", "مديونية أكثر من 90 يوم", [["مديونيه"]]], ["recon", "نسبة إنجاز المطابقات", [["مطابقات"]]], ["notices", "نسبة إنجاز الإشعارات", [["اشعارات"]]], ["notes", "ملاحظات", [["ملاحظ"]]]
];
const lastDay = ym => { const [y, m] = ym.split("-").map(Number); return `${pad(new Date(y, m, 0).getDate(), 2)}/${pad(m, 2)}/${y}`; };
function commTemplate(M) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  M = commNorm(JSON.parse(JSON.stringify(M)));
  const REP_EN = { name: "Rep name", sales: "Month sales", sales_cmp: "Comparison sales", sales_g: "Sales growth", coll: "Month collections", coll_cmp: "Comparison collections", coll_g: "Collections growth", coll90: "Collections 90+ days", debt90: "Debt 90+ days", recon: "Reconciliations %", notices: "Notices %", notes: "Notes" };
  // ورقة عمل واحدة لكل الفروع: الإعدادات في الأعلى ثم جدول واحد (سطر لكل مندوب، وعمودا كود الفرع واسمه)
  const RC = REP_COLS();
  const head = ["كود الفرع\nBranch code", "الفرع\nBranch", ...RC.map(c => `${c[1]}\n${REP_EN[c[0]] || ""}`)];
  const aoa = [
    ["بيانات عمولة الفروع — التقرير الشهري لمندوبين الفروع / Branch commission data — reps monthly report"], [],
    ["الشهر / Month", M.month, "بصيغة YYYY-MM مثل 2026-11 / Format YYYY-MM"],
    ["نسبة الضريبة % / VAT %", num(M.vat), "التحصيلات تُقسم على (1 + الضريبة) / Collections are divided by (1 + VAT)"],
    ["المبيعات في التقارير شاملة الضريبة / Sales include VAT", "لا", "المبيعات بدون الضريبة. اكتب «نعم» فقط إذا كانت شاملة / write yes only if sales include VAT"],
    ["حد المديونية أكثر من 90 يوم للحجز / 90+ day debt hold limit", num(M.limit), "يُحجز نصيب المندوب إذا زادت مديونيته عن الحد / share held above this debt"],
    ["متوسط التحصيلات الأساسي / Collections baseline", num(M.baseline), M.baseline_label || ""],
    [], ["اكتب سطراً لكل مندوب. كود الفرع إلزامي في كل سطر. يمكن إضافة أسطر لأي فرع. / One row per rep; the branch code is required on every row."], head];
  const HR = aoa.length; // رقم سطر العناوين (1-based)
  M.groups.forEach(g => {
    const reps = g.reps && g.reps.length ? g.reps : g.ben.map(b => ({ name: b.name, debt90: num(b.debt) }));
    reps.forEach(r => aoa.push([g.code || "", g.name, ...RC.map(c => c[0] === "name" || c[0] === "notes" ? (r[c[0]] || "") : r[c[0]] == null || c[0].endsWith("_g") ? "" : num(r[c[0]]))]));
    for (let k = 0; k < 2; k++) aoa.push([g.code || "", g.name, ...RC.map(() => "")]);
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  // أعمدة: A كود، B فرع، C مندوب، D مبيعات، E مقارن، F نمو، G تحصيل، H مقارن، I نمو
  for (let r = HR + 1; r <= aoa.length; r++) { ws["F" + r] = { t: "n", f: `IFERROR(IF(N(E${r})=0,0,(N(D${r})-N(E${r}))/N(E${r})),0)`, z: "0%" }; ws["I" + r] = { t: "n", f: `IFERROR(IF(N(H${r})=0,0,(N(G${r})-N(H${r}))/N(H${r})),0)`, z: "0%" }; }
  ws["!cols"] = [{ wch: 11 }, { wch: 16 }, { wch: 32 }, ...RC.slice(1, -1).map(() => ({ wch: 15 })), { wch: 36 }];
  ws["!autofilter"] = { ref: `A${HR}:${XLSX.utils.encode_col(head.length - 1)}${aoa.length}` };
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "بيانات العمولة Data"); wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.writeFile(wb, `Commission_Data_${M.month}.xlsx`, { bookSST: true }); Store.log("export", "comm", M.month, "template");
  toast(L("✓ تم تنزيل الملف — ورقة واحدة لكل الفروع (سطر لكل مندوب). املأه ثم استورده", "✓ Downloaded — one sheet for all branches"), 5000);
}
// ورقة واحدة لكل الفروع → {meta, blocks[]}
function parseAllSheet(rows) {
  const hi = rows.findIndex(r => (r || []).some(x => arNorm(x).startsWith("كودالفرع")) && (r || []).some(x => arNorm(x).includes("مندوب") && String(x).length < 40));
  if (hi < 0) return null;
  const head = rows[hi].map(x => arNorm(x).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660));
  const cCode = head.findIndex(h => h.includes("كودالفرع")), cBr = head.findIndex((h, i) => i !== cCode && /^فرع/.test(h.replace(/[A-Za-z\s\n]/g, "")));
  const idx = {}; const used = [cCode, cBr];
  REP_COLS().forEach(([k, , any, not]) => { idx[k] = head.findIndex((h, i) => !used.includes(i) && !Object.values(idx).includes(i) && any.some(a => a.every(w => h.includes(arNorm(w)))) && !(not || []).some(w => h.includes(arNorm(w)))); });
  const map = new Map();
  for (let r = hi + 1; r < rows.length; r++) {
    const row = rows[r] || [], o = {};
    REP_COLS().forEach(([k]) => { const v = idx[k] >= 0 ? row[idx[k]] : ""; o[k] = k === "name" || k === "notes" ? String(v ?? "").trim() : (v === "" || v == null ? 0 : (typeof v === "number" ? v : num(String(v).replace("%", "")) / (/%/.test(String(v)) ? 100 : 1))); });
    if (!o.name && !o.notes && !["sales", "sales_cmp", "coll", "coll_cmp", "coll90", "debt90"].some(k => num(o[k]))) continue;
    if (/^(الإجمالي|الاجمالي|إجمالي|اجمالي|total)/i.test(o.name)) continue;
    const bn = cBr >= 0 ? String(row[cBr] ?? "").trim() : "";
    const code = codeKey(String(row[cCode] ?? "").trim()) || brCodeOf(bn) || "";
    const key = code || "?" + bn;
    if (!map.has(key)) map.set(key, { name: bn || brNameOf(code), code, month: "", reps: [] });
    map.get(key).reps.push(o);
  }
  return { meta: rows.slice(0, hi), blocks: [...map.values()] };
}
// قراءة ورقة واحدة بشكل تقرير المحاسب → {name, code, month, reps[]}
function parseRepSheet(rows, sheetName) {
  const cell = (r, c) => String((rows[r] || [])[c] ?? "").trim();
  let brName = "", code = "", date = null, hi = -1;
  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length; c++) {
      const v = arNorm(row[c]).replace(/[A-Za-z]/g, "");
      const nextVal = () => { for (let k = c + 1; k < row.length; k++) if (String(row[k] ?? "").trim()) return row[k]; for (let k = c - 1; k >= 0; k--) if (String(row[k] ?? "").trim() && !/[\/:]$/.test(String(row[k]).trim())) return row[k]; return ""; };
      if (!brName && /^فرع\/?:?$/.test(v)) brName = String(nextVal()).trim();
      if (!code && v.replace(/[\/:]/g, "") === "كودالفرع") code = String(nextVal()).trim();
      if (!date && /^تاريخ\/?:?$/.test(v)) date = nextVal();
    }
    if (hi < 0 && row.some(x => arNorm(x).includes("مندوب")) && row.some(x => arNorm(x).includes("مبيعات"))) { hi = r; break; }
  }
  if (hi < 0) return null;
  const head = rows[hi].map(x => arNorm(x).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660));
  const idx = {};
  REP_COLS().forEach(([k, , any, not]) => { idx[k] = head.findIndex((h, i) => !Object.values(idx).includes(i) && any.some(a => a.every(w => h.includes(arNorm(w)))) && !(not || []).some(w => h.includes(arNorm(w)))); });
  const reps = [];
  for (let r = hi + 1; r < rows.length; r++) {
    const row = rows[r] || [], o = {};
    REP_COLS().forEach(([k]) => { const v = idx[k] >= 0 ? row[idx[k]] : ""; o[k] = k === "name" || k === "notes" ? String(v ?? "").trim() : (v === "" || v == null ? 0 : (typeof v === "number" ? v : num(String(v).replace("%", "")) / (/%/.test(String(v)) ? 100 : 1))); });
    if (!o.name && !o.notes && !["sales", "sales_cmp", "coll", "coll_cmp", "coll90", "debt90"].some(k => num(o[k]))) continue;
    if (/^(الإجمالي|الاجمالي|إجمالي|اجمالي|total)/i.test(o.name)) continue;
    reps.push(o);
  }
  if (!code) code = brCodeOf(brName) || String(sheetName || "").match(/^(\d+)-/)?.[1] || brCodeOf(sheetName);
  let month = "";
  if (typeof date === "number") { const d = new Date(Math.round((date - 25569) * 864e5)); month = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1, 2)}`; }
  else if (date instanceof Date) month = `${date.getFullYear()}-${pad(date.getMonth() + 1, 2)}`;
  else { const t = toLatinDigits(date || ""), a = t.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/), b = t.match(/(\d{4})[\/\-.](\d{1,2})/); if (a) month = `${a[3]}-${pad(a[2], 2)}`; else if (b) month = `${b[1]}-${pad(b[2], 2)}`; }
  return { name: brName, code, month, reps };
}
async function commImport(files) {
  try {
    files = [].concat(files || []); if (!files.length) return;
    let meta = null; const blocks = [];
    for (const file of files) {
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: false });
      for (const sn of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: "" });
        if (/الاعدادات|الإعدادات|بيانات الشهر/.test(sn)) { meta = rows; continue; }
        const all = parseAllSheet(rows);
        if (all) { if (all.meta.some(r => String(r[0] || "").trim().startsWith("الشهر"))) meta = all.meta; blocks.push(...all.blocks.filter(b => b.reps.length)); continue; }
        const b = parseRepSheet(rows, sn); if (b && b.reps.length) blocks.push(b);
      }
    }
    if (!blocks.length) throw new Error(L("لم أجد في الملف جدول «إسم المندوب / مبيعات الشهر / تحصيل الشهر»", "No representative table found"));
    commApply(blocks, meta);
  } catch (e) { toast("⚠ " + (e.message || e), 7000); }
}
// تطبيق تقارير المندوبين (من ملف أو من «التقرير الشهري للفروع» في الموقع) على عمولة الشهر
function commApply(blocks, meta, ymForce, srcNote) {
    const mv = k => { const r = (meta || []).find(x => String(x[0]).trim().startsWith(k)); return r ? r[1] : ""; };
    let ym = String(mv("الشهر") || "").trim(); if (/^\d{4}-\d{1,2}$/.test(ym)) ym = ym.slice(0, 5) + pad(ym.slice(5), 2); else ym = blocks.find(b => b.month)?.month || (CM ? CM.month : prevMonth());
    if (ymForce) ym = ymForce;
    const ex = commRec("M-" + ym);
    if (ex && ex.status && ex.status !== "draft") throw new Error(L("عمولة هذا الشهر مراجعة أو معتمدة — أرجعها للمحاسب أولاً", "This month is reviewed/approved — return it first"));
    const M = CM && CM.month === ym ? CM : (ex || newMonthRec(ym));
    if (meta) { if (mv("نسبة الضريبة") !== "") M.vat = num(mv("نسبة الضريبة")); if (mv("حد المديونية") !== "") M.limit = num(mv("حد المديونية")); if (mv("متوسط التحصيلات") !== "") M.baseline = num(mv("متوسط التحصيلات")); }
    const grossSales = !!meta && /نعم|yes/i.test(String(mv("المبيعات في التقارير شاملة"))); // المبيعات في تقارير الفروع بدون الضريبة (تأكيد المدير)
    M.sales_gross = grossSales;
    const vf = 1 + num(M.vat) / 100, done = [], unknown = [];
    blocks.forEach(b => {
      if (!b.code) { unknown.push(b.name || "?"); return; }
      let g = M.groups.find(x => String(x.code) === String(b.code));
      if (!g) { g = { id: uid(), code: b.code, name: brNameOf(b.code) || b.name, rate: 1, sales: 0, coll: 0, ben: [] }; M.groups.push(g); }
      const sum = k => r2(b.reps.reduce((a, r) => a + num(r[k]), 0));
      g.sales_in = sum("sales"); g.sales = grossSales ? r2(g.sales_in / vf) : g.sales_in; g.coll = sum("coll");
      g.reps = b.reps;
      const other = [];
      g.ben.forEach(x => { x.debt = 0; });
      b.reps.forEach(r => { const bn = r.name && g.ben.find(x => arNorm(r.name).includes(arNorm(x.name))); if (bn) bn.debt = r2(num(bn.debt) + num(r.debt90)); else if (num(r.debt90)) other.push(`${r.name || r.notes || "—"}: ${fmtM(r.debt90, 2)}`); });
      g.note = other.length ? L("مديونيات أخرى +90 يوم", "Other 90+ debts") + " — " + other.join(" • ") : "";
      done.push(`${g.code}-${g.name}`);
    });
    commNorm(M); M.id = "M-" + ym; M.month = ym; M.status = "draft"; CM = M;
    if (srcNote) M.src_note = srcNote;
    toast(L(`✓ تم استيراد ${done.length} فرع (${done.join("، ")})`, `✓ Imported ${done.length} branches`) + (unknown.length ? L(` — لم أتعرف على: ${unknown.join("، ")}`, ` — unknown: ${unknown.join(", ")}`) : "") + L(" — راجع ثم اضغط حفظ", " — review then Save"), 8000);
    if (location.hash !== "#comm/calc") go("comm", "calc"); else route(true);
}

/* ============================ سجل العمولات ============================ */
VIEW_FN["comm/list"] = (m) => {
  const R = commMonths();
  m.innerHTML = `<div class="card"><h2>📚 ${L("سجل العمولات الشهرية", "Monthly commission records")} <span class="act">${can("c.edit") ? `<button class="btn sm green" id="clNew">➕ ${L("عمولة شهر جديد", "New month")}</button>` : ""}${exportBar("cml")}</span></h2><div id="clT"></div></div>`;
  const cols = [{ k: "mN", t: L("الشهر", "Month") }, { k: "sales", t: L("المبيعات", "Sales"), n: 1, d: 2, sum: 1 }, { k: "coll", t: L("التحصيلات", "Collections"), n: 1, d: 2, sum: 1 }, { k: "net", t: L("بدون الضريبة", "Net"), n: 1, d: 2, sum: 1 }, { k: "comm", t: L("إجمالي العمولة", "Commission"), n: 1, d: 2, sum: 1 }, { k: "paid", t: L("المصروف", "Paid"), n: 1, d: 2, sum: 1 }, { k: "held", t: L("محجوز", "Held"), n: 1, d: 2, sum: 1 }, { k: "stN", t: L("الحالة", "Status"), f: r => cstTag(r.status) }, { k: "by", t: L("إعداد", "By") }];
  const rows = R.map(r => { const T = commCalc(r).T; return { ...r, mN: monthLabel(r.month), sales: T.sales, coll: T.coll, net: T.net, comm: T.comm, paid: T.paid, held: T.held, stN: (CST()[r.status || "draft"] || [])[1], by: r.created_by_name || "" }; });
  mountTable($("clT"), cols, rows, { total: 1, click: r => { CM = commRec(r.id); go("comm", "calc"); }, empty: L("لا توجد عمولات محفوظة بعد", "No records yet") });
  if ($("clNew")) $("clNew").onclick = () => { CM = null; go("comm", "calc"); };
  wireExport(m, "cml", () => ({ title: L("سجل العمولات الشهرية", "Monthly commissions"), file: "Commission_Records", cols: cols.map(c => ({ ...c, f: null })), rows }));
};

/* ============================ تقرير المبيعات والتحصيلات ============================ */
const CSR = { y: String(new Date().getFullYear()), v: "coll" };
VIEW_FN["comm/sales"] = (m) => {
  const all = commMonths().slice().reverse(), years = [...new Set(all.map(r => r.month.slice(0, 4)))].sort().reverse();
  if (years.length && !years.includes(CSR.y)) CSR.y = years[0];
  const R = all.filter(r => r.month.startsWith(CSR.y)).map(commCalc);
  const brs = [...new Set(R.flatMap(r => r.groups.map(g => String(g.code || g.name))))].sort(brCmp);
  m.innerHTML = `<div class="card"><h2>📈 ${L("المبيعات والتحصيلات والعمولة", "Sales, collections & commission")} <span class="act">${exportBar("cs1")}</span></h2>
    <div class="toolbar"><select id="csY">${(years.length ? years : [CSR.y]).map(y => `<option ${y === CSR.y ? "selected" : ""}>${y}</option>`).join("")}</select>
      <div class="chips" id="csV">${[["sales", L("المبيعات", "Sales")], ["coll", L("التحصيلات", "Collections")], ["comm", L("العمولة", "Commission")]].map(c => `<button class="chip ${CSR.v === c[0] ? "on" : ""}" data-v="${c[0]}">${esc(c[1])}</button>`).join("")}</div></div>
    <div class="chart" style="height:300px"><canvas id="csC"></canvas></div><div id="csT" class="mt"></div></div>
    <div class="card"><h2>👥 ${L("العمولة حسب المستفيد", "Commission by beneficiary")} ${exportBar("cs2")}</h2><div id="csB"></div></div>`;
  const val = (g, v) => v === "sales" ? num(g.sales) : v === "coll" ? num(g.coll) : g.comm;
  const cols = [{ k: "code", t: L("كود", "Code") }, { k: "br", t: L("الفرع", "Branch") }, ...R.map(r => ({ k: r.month, t: monthLabel(r.month), n: 1, d: 0, sum: 1 })), { k: "tot", t: L("الإجمالي", "Total"), n: 1, d: 0, sum: 1 }];
  const rows = brs.map(b => { const o = { code: b, br: brNameOf(b) || b, tot: 0 }; R.forEach(r => { const g = r.groups.find(x => String(x.code || x.name) === b); o[r.month] = g ? val(g, CSR.v) : 0; o.tot += o[r.month]; }); return o; });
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
const brList = () => { const b = branchesSorted(); return b.length ? b.map(x => [String(x.code), x.name]) : BR_DEFAULT; };
const brOpts = code => brList().map(x => `<option value="${esc(x[0])}" ${String(code) === x[0] ? "selected" : ""}>${esc(x[0])} • ${esc(x[1])}</option>`).join("");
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
      <div class="cm-setg">${c.groups.map((g, gi) => `<div class="card"><h2><select class="fld" data-g="${gi}" data-k="code" style="font-weight:800;width:170px">${brOpts(g.code)}</select> <span class="note">${L("نسبة الفرع %", "Rate %")}</span><input class="fld ltr" data-g="${gi}" data-k="rate" value="${esc(g.rate)}" style="width:64px"><button class="btn xs red" data-xg="${gi}">✕</button></h2>
        <div class="tw"><table class="lines" style="width:100%"><thead><tr><th>${L("المستفيد", "Beneficiary")}</th><th>${L("الصفة", "Role")}</th><th>%</th><th>${L("رقم الحساب", "Account")}</th><th></th></tr></thead><tbody>${g.ben.map((b, bi) => `<tr><td><input style="width:100%;min-width:110px" data-g="${gi}" data-b="${bi}" data-k="name" value="${esc(b.name)}"></td><td><select style="width:100px" data-g="${gi}" data-b="${bi}" data-k="role">${BEN_ROLE().map(x => `<option value="${x[0]}" ${(b.role || "") === x[0] ? "selected" : ""}>${esc(x[1])}</option>`).join("")}</select></td><td><input class="ltr" style="width:64px" data-g="${gi}" data-b="${bi}" data-k="pct" value="${esc(b.pct)}"></td><td><input class="ltr" style="width:140px" data-g="${gi}" data-b="${bi}" data-k="acct" value="${esc(b.acct || "")}"></td><td><button class="btn xs red" data-xb="${gi}.${bi}">✕</button></td></tr>`).join("")}</tbody>
        <tfoot><tr class="cm-bt"><td><b>Σ ${L("إجمالي الفرع", "Branch total")}</b></td><td><small>${g.ben.length} ${L("مستفيد", "beneficiaries")}</small></td><td class="ltr"><b>${fmtM(g.ben.reduce((a, b) => a + num(b.pct), 0), 3)}%</b></td><td colspan="2"><small>${g.ben.reduce((a, b) => a + num(b.pct), 0) < 100 ? L("الباقي غير موزع", "rest unallocated") : g.ben.reduce((a, b) => a + num(b.pct), 0) > 100 ? `<span style="color:#b8452c">${L("أكثر من 100%", "over 100%")}</span>` : "✓"}</small></td></tr></tfoot></table></div>
        <div class="row mt"><button class="btn xs ghost" data-ab="${gi}">➕ ${L("مستفيد", "Beneficiary")}</button></div></div>`).join("")}
        <div class="card" style="display:flex;align-items:center;justify-content:center"><button class="btn green" id="csAg">➕ ${L("إضافة فرع", "Add branch")}</button></div></div>
      <div class="card"><h2>👥 ${L("عمولات على إجمالي الفروع", "Commissions on all branches")} <button class="btn sm ghost" id="csAx">➕ ${L("إضافة", "Add")}</button></h2>
        <table class="lines"><thead><tr><th>${L("المستفيد", "Beneficiary")}</th><th>${L("الطريقة", "Method")}</th><th>%</th><th>${L("رقم الحساب", "Account")}</th><th></th></tr></thead><tbody>${c.glob.map((x, i) => `<tr><td><input data-x="${i}" data-k="name" value="${esc(x.name)}"></td><td><select data-x="${i}" data-k="kind">${GKIND().map(k => `<option value="${k[0]}" ${x.kind === k[0] ? "selected" : ""}>${esc(k[1])}</option>`).join("")}</select></td><td><input class="ltr" style="width:80px" data-x="${i}" data-k="pct" value="${esc(x.pct)}"></td><td><input class="ltr" style="width:130px" data-x="${i}" data-k="acct" value="${esc(x.acct || "")}"></td><td><button class="btn xs red" data-xx="${i}">✕</button></td></tr>`).join("")}</tbody></table></div>`;
    const NUMK = ["vat", "limit", "baseline", "rate", "pct"];
    const val = (k, v) => NUMK.includes(k) ? num(v) : v;
    $$("[data-c]", m).forEach(x => x.onchange = () => c[x.dataset.c] = val(x.dataset.c, x.value));
    $$("[data-g]", m).forEach(x => x.onchange = () => { const g = c.groups[+x.dataset.g]; if (x.dataset.k === "code") { if (c.groups.some(y => y !== g && String(y.code) === x.value)) { toast(L("الفرع موجود بالفعل", "Branch already added")); draw(); return; } g.code = x.value; g.name = brNameOf(x.value); commNorm(c); draw(); return; } if (x.dataset.b != null) g.ben[+x.dataset.b][x.dataset.k] = val(x.dataset.k, x.value); else g[x.dataset.k] = val(x.dataset.k, x.value); if (x.dataset.k === "role") { commNorm(c); draw(); } else if (x.dataset.k === "pct") draw(); });
    $$("[data-x]", m).forEach(x => x.onchange = () => c.glob[+x.dataset.x][x.dataset.k] = val(x.dataset.k, x.value));
    $$("[data-xg]", m).forEach(x => x.onclick = async () => { if (await ask(L("حذف الفرع من العمولة؟", "Remove branch?"))) { c.groups.splice(+x.dataset.xg, 1); draw(); } });
    $$("[data-xb]", m).forEach(x => x.onclick = () => { const [gi, bi] = x.dataset.xb.split(".").map(Number); c.groups[gi].ben.splice(bi, 1); draw(); });
    $$("[data-ab]", m).forEach(x => x.onclick = () => { c.groups[+x.dataset.ab].ben.push({ name: "", role: "", pct: 0, acct: "" }); draw(); });
    $$("[data-xx]", m).forEach(x => x.onclick = () => { c.glob.splice(+x.dataset.xx, 1); draw(); });
    $("csAg").onclick = () => { const used = new Set(c.groups.map(g => String(g.code))), nx = brList().find(x => !used.has(x[0])) || ["", ""]; c.groups.push({ id: uid(), code: nx[0], name: nx[1], rate: 1, ben: [] }); commNorm(c); draw(); };
    $("csAx").onclick = () => { c.glob.push({ name: "", kind: "total", pct: 0, acct: "" }); draw(); };
    $("csSv").onclick = async () => {
      c.groups.forEach(g => g.ben = g.ben.filter(b => String(b.name).trim())); c.glob = c.glob.filter(x => String(x.name).trim());
      await Store.put("comm", { ...c, id: "cfg" }); await Store.log("update", "comm", "cfg", L("إعداد نسب العمولة", "Commission setup"));
      toast(L("✓ تم حفظ الإعداد", "✓ Saved")); draw();
    };
  };
  draw();
};
