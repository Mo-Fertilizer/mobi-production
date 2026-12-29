/* =====================================================================
   📋 التقرير الشهري لمندوبي الفروع (نفس نموذج «التقرير الشهري لمندوب فرع …» الذي يرسله محاسب الفرع)
   - مستخدم الفرع (صلاحية b.mrep + br:<كود الفرع>) يسجل تقرير فرعه لكل شهر في الموقع أو يستورده من Excel ثم يرسله للإدارة
   - الإدارة / محاسب العمولة يرى كل الفروع، يصدّر ويستورد، ويُنشئ عمولة الشهر من التقارير المرسلة مباشرة
   جدول brep: id = "<كود الفرع>-<YYYY-MM>" {branch, branch_name, month, date, status draft|sent, reps[], notes, history[]}
   الحماية على السحابة: sql/05_branch_monthly_report.sql
   ===================================================================== */
const MR = { ym: "", br: "", draft: null };
const MREP_EN = { name: "Rep name", sales: "Month sales", sales_cmp: "Comparison sales", sales_g: "Sales growth", coll: "Month collections", coll_cmp: "Comparison collections", coll_g: "Collections growth", coll90: "Collections 90+ days", debt90: "Debt 90+ days", recon: "Reconciliations done %", notices: "Notices done %", notes: "Notes" };
const MREP_NUM = ["sales", "sales_cmp", "coll", "coll_cmp", "coll90", "debt90"], MREP_PCT = ["recon", "notices"];
const canMrepAll = () => isAdmin() || can("v.comm") || can("b.manage") || can("b.all");
const canMrepEdit = code => isAdmin() || can("c.edit") || can("b.manage") || ((can("b.mrep") || can("b.request")) && (me.perms || []).includes("br:" + code));
const mrepGrowth = (cur, cmp) => num(cmp) ? (num(cur) - num(cmp)) / num(cmp) : 0;
const mrepId = (code, ym) => `${code}-${ym}`;
const mrepStTag = r => !r || !r.status ? `<span class="tag gray">${L("لم يُسجل", "Not entered")}</span>` : r.status === "sent" ? `<span class="tag green">📨 ${L("مرسل للإدارة", "Sent")}</span>` : `<span class="tag amber">📝 ${L("مسودة", "Draft")}${r.returned ? " • " + L("مُعاد للتعديل", "returned") : ""}</span>`;
// فروع التقرير: فروع العمولة (للإدارة) أو فروع المستخدم
function mrepBranches() {
  if (canMrepAll()) {
    const set = new Map();
    (commCfg().groups || []).forEach(g => g.code && set.set(String(g.code), g.name));
    Store.list("brep").forEach(r => set.has(String(r.branch)) || set.set(String(r.branch), r.branch_name || brNameOf(r.branch)));
    return [...set.entries()].map(([code, name]) => ({ code, name: brNameOf(code) || name })).sort((a, b) => brCmp(a.code, b.code));
  }
  return myBranches().map(b => ({ code: String(b.code), name: b.name }));
}
function mrepNew(code, ym) {
  const prev = Store.list("brep").filter(r => String(r.branch) === String(code) && r.month < ym).sort((a, b) => b.month.localeCompare(a.month))[0];
  const g = (commCfg().groups || []).find(x => String(x.code) === String(code));
  let names = prev ? prev.reps.map(r => r.name).filter(Boolean) : [];
  if (!names.length && g) { const reps = (g.ben || []).filter(b => b.role === "rep"); names = (reps.length ? reps : (g.ben || []).slice(0, 1)).map(b => b.name); }
  if (!names.length) names = [""];
  const [y, m] = ym.split("-").map(Number);
  return { id: mrepId(code, ym), branch: String(code), branch_name: brNameOf(code), month: ym, date: `${y}-${pad(m, 2)}-${pad(new Date(y, m, 0).getDate(), 2)}`, status: "", reps: names.map(name => ({ name })), notes: "" };
}
const mrepGet = (code, ym) => { const r = Store.get("brep", mrepId(code, ym)); return r ? JSON.parse(JSON.stringify(r)) : mrepNew(code, ym); };
const mrepTot = r => { const t = {}; MREP_NUM.forEach(k => t[k] = r2((r.reps || []).reduce((a, x) => a + num(x[k]), 0))); t.sales_g = mrepGrowth(t.sales, t.sales_cmp); t.coll_g = mrepGrowth(t.coll, t.coll_cmp); return t; };
const mrepDateTxt = d => { const m = String(d || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d || ""); };

/* ============================ الشاشة ============================ */
VIEW_FN["branch/mrep"] = (m) => {
  if (!MR.ym) MR.ym = prevMonth();
  const brs = mrepBranches(), all = canMrepAll();
  if (!all && brs.length === 1) MR.br = brs[0].code;
  if (MR.br && !brs.some(b => b.code === MR.br)) MR.br = "";
  if (MR.br) return mrepEditor(m, MR.br);
  // نظرة عامة: كل الفروع للشهر
  const recs = brs.map(b => ({ b, r: Store.get("brep", mrepId(b.code, MR.ym)) }));
  const sent = recs.filter(x => x.r && x.r.status === "sent").length;
  m.innerHTML = `<div class="card"><h2>📋 ${L("التقرير الشهري لمندوبي الفروع", "Branch reps monthly report")} — ${esc(monthLabel(MR.ym))}
      <span class="act">${can("x.export") ? `<button class="btn sm ghost" id="mrXa">📗 ${L("تصدير كل الفروع Excel", "Export all (Excel)")}</button><button class="btn sm ghost" id="mrPa">📕 ${L("كل الفروع PDF", "All (PDF)")}</button>` : ""}<button class="btn sm ghost" id="mrIm">📤 ${L("استيراد تقارير Excel", "Import Excel reports")}</button>${can("c.edit") || isAdmin() ? `<button class="btn sm green" id="mrCm">💰 ${L("إنشاء عمولة الشهر من التقارير", "Build month commission")}</button>` : ""}</span></h2>
    <div class="toolbar"><label>${L("الشهر", "Month")} <input type="month" id="mrM" value="${esc(MR.ym)}"></label><span class="sp"></span><span class="note">${L("مرسل", "Sent")}: <b>${sent}</b> / ${recs.length}</span></div>
    <div class="tw"><table><thead><tr><th>${L("كود", "Code")}</th><th>${L("الفرع", "Branch")}</th><th>${L("الحالة", "Status")}</th><th class="n">${L("المندوبون", "Reps")}</th><th class="n">${L("مبيعات الشهر", "Sales")}</th><th class="n">${L("تحصيل الشهر", "Collections")}</th><th class="n">${L("مديونية +90 يوم", "Debt 90+")}</th><th>${L("أرسله", "Sent by")}</th><th></th></tr></thead><tbody>
    ${recs.map(({ b, r }) => { const t = r ? mrepTot(r) : {}; return `<tr class="click" data-br="${esc(b.code)}"><td><code>${esc(b.code)}</code></td><td><b>${esc(b.name)}</b></td><td>${mrepStTag(r)}</td><td class="n">${r ? r.reps.filter(x => x.name).length : ""}</td><td class="n">${r ? fmtM(t.sales, 2) : ""}</td><td class="n">${r ? fmtM(t.coll, 2) : ""}</td><td class="n">${r ? fmtM(t.debt90, 2) : ""}</td><td>${r && r.sent_by ? esc(r.sent_by) + `<br><small class="note">${esc(dt(r.sent_at))}</small>` : ""}</td><td><button class="btn xs ghost">${r ? "✏️" : "➕"}</button></td></tr>`; }).join("")}
    </tbody></table></div>
    <p class="note">${L("كل فرع يسجل تقرير مندوبيه الشهري (نفس نموذج المحاسب) ثم يرسله. زر «إنشاء عمولة الشهر» ينقل المبيعات والتحصيلات والمديونيات من التقارير المرسلة إلى احتساب العمولة.", "Each branch enters and sends its monthly reps report; the commission is then built from the sent reports.")}</p></div>`;
  $("mrM").onchange = () => { MR.ym = $("mrM").value || MR.ym; MR.draft = null; route(true); };
  $$("tr[data-br]", m).forEach(tr => tr.onclick = () => { MR.br = tr.dataset.br; MR.draft = null; route(true); });
  if ($("mrXa")) $("mrXa").onclick = () => mrepXlsx(recs.map(x => x.r || mrepNew(x.b.code, MR.ym)), `Branch_Monthly_Reports_${MR.ym}.xlsx`);
  if ($("mrPa")) $("mrPa").onclick = () => { const L1 = recs.filter(x => x.r).map(x => x.r); if (!L1.length) return toast(L("لا توجد تقارير مسجلة لهذا الشهر", "No reports this month")); savePdf(withDoc(() => L1.map(mrepDocHtml).join('<div style="page-break-after:always"></div>')), `Branch_Monthly_Reports_${MR.ym}`, true); };
  $("mrIm").onclick = async () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.xlsm"; inp.multiple = true; inp.onchange = () => mrepImport([...inp.files]); inp.click(); };
  if ($("mrCm")) $("mrCm").onclick = () => mrepToComm(MR.ym);
};
VIEW_FN["comm/mrep"] = m => VIEW_FN["branch/mrep"](m);

function mrepEditor(m, code) {
  VIEW_LIVE = false;
  if (!MR.draft || MR.draft.id !== mrepId(code, MR.ym)) MR.draft = mrepGet(code, MR.ym);
  const R = MR.draft, saved = Store.get("brep", R.id), mayEdit = canMrepEdit(code), mgr = isAdmin() || can("c.edit") || can("b.manage");
  const locked = !mayEdit || (R.status === "sent" && !mgr);
  const RC = REP_COLS(), all = canMrepAll() || mrepBranches().length > 1;
  const cellIn = (i, k, v) => { if (k.endsWith("_g")) return `<b data-g="${i}.${k}"></b>`; if (locked) return k === "name" || k === "notes" ? esc(v || "") : MREP_PCT.includes(k) ? (v != null && v !== "" ? fmt(num(v) * 100, 2) + "%" : "") : fmtM(v, 2);
    if (k === "name") return `<input data-k="${i}.${k}" value="${esc(v || "")}" style="width:150px">`;
    if (k === "notes") return `<input data-k="${i}.${k}" value="${esc(v || "")}" style="width:200px">`;
    const sv = v == null || v === "" ? "" : MREP_PCT.includes(k) ? r2(num(v) * 100) : v;
    return `<input class="q" inputmode="decimal" data-k="${i}.${k}" value="${esc(sv)}" style="width:${MREP_PCT.includes(k) ? 70 : 110}px">${MREP_PCT.includes(k) ? "%" : ""}`; };
  m.innerHTML = `<div class="card"><h2>📋 ${L("التقرير الشهري لمندوب فرع", "Monthly rep report — branch")} ${esc(R.branch_name || brNameOf(code))} — ${esc(monthLabel(MR.ym))} ${mrepStTag(saved)}
      <span class="act">${all ? `<button class="btn sm ghost" id="mrBk">↩️ ${L("كل الفروع", "All branches")}</button>` : ""}${can("x.export") ? `<button class="btn sm ghost" id="mrX">📗 Excel</button><button class="btn sm ghost" id="mrP">📕 PDF</button><button class="btn sm ghost" id="mrPr">🖨️</button>` : ""}${!locked ? `<button class="btn sm ghost" id="mrI">📤 ${L("استيراد Excel", "Import Excel")}</button>` : ""}</span></h2>
    <div class="toolbar"><label>${L("الشهر", "Month")} <input type="month" id="mrM" value="${esc(MR.ym)}"></label>
      <label>${L("الفرع", "Branch")} <b>${esc(code)} • ${esc(R.branch_name || brNameOf(code))}</b></label>
      <label>${L("التاريخ", "Date")} ${locked ? `<b>${esc(mrepDateTxt(R.date))}</b>` : `<input type="date" id="mrD" value="${esc(R.date || "")}">`}</label></div>
    ${R.returned && R.status !== "sent" ? `<div class="sum warn">↩️ ${L("أعادته الإدارة للتعديل", "Returned by management")}${R.return_note ? ": " + esc(R.return_note) : ""}</div>` : ""}
    <div class="tw"><table class="lines"><thead><tr><th>#</th>${RC.map(c => `<th>${esc(c[1])}<br><small class="note">${esc(MREP_EN[c[0]] || "")}</small></th>`).join("")}${locked ? "" : "<th></th>"}</tr></thead>
      <tbody>${R.reps.map((x, i) => `<tr><td>${i + 1}</td>${RC.map(c => `<td class="${c[0] === "name" || c[0] === "notes" ? "" : "n"}">${cellIn(i, c[0], x[c[0]])}</td>`).join("")}${locked ? "" : `<td><button class="btn xs red" data-del="${i}">✕</button></td>`}</tr>`).join("")}
      <tr class="t"><td></td>${RC.map(c => `<td class="n"><b data-t="${c[0]}">${c[0] === "name" ? L("الإجمالي", "Total") : ""}</b></td>`).join("")}${locked ? "" : "<td></td>"}</tr></tbody></table></div>
    ${locked ? "" : `<div class="row mt"><button class="btn sm ghost" id="mrAdd">➕ ${L("إضافة مندوب", "Add rep")}</button></div>`}
    <div class="form mt"><div class="full"><label>${L("ملاحظات عامة", "General notes")}</label>${locked ? `<div>${esc(R.notes || "—")}</div>` : `<input id="mrN" value="${esc(R.notes || "")}">`}</div></div>
    <div class="row mt"><span class="sp"></span>
      ${!locked ? `<button class="btn" id="mrSv">💾 ${L("حفظ مسودة", "Save draft")}</button><button class="btn green" id="mrSe">📨 ${L("حفظ وإرسال للإدارة", "Save & send")}</button>` : ""}
      ${mgr && saved && saved.status === "sent" ? `<button class="btn ghost" id="mrRt">↩️ ${L("إعادة للفرع للتعديل", "Return to branch")}</button>` : ""}
      ${(isAdmin() || can("b.manage")) && saved ? `<button class="btn red" id="mrDl">🗑️</button>` : ""}</div>
    ${saved && saved.sent_by ? `<p class="note">${L("أرسله", "Sent by")}: ${esc(saved.sent_by)} • ${esc(dt(saved.sent_at))}</p>` : ""}</div>`;
  const grab = () => { if (locked) return; $$("[data-k]", m).forEach(el => { const [i, k] = el.dataset.k.split("."); const row = R.reps[+i]; if (!row) return; row[k] = k === "name" || k === "notes" ? el.value.trim() : el.value.trim() === "" ? "" : MREP_PCT.includes(k) ? num(el.value) / 100 : num(el.value); }); if ($("mrD")) R.date = $("mrD").value; if ($("mrN")) R.notes = $("mrN").value.trim(); };
  const calc = () => { grab(); R.reps.forEach((x, i) => { const a = $$(`[data-g="${i}.sales_g"]`, m)[0], b = $$(`[data-g="${i}.coll_g"]`, m)[0]; if (a) a.textContent = Math.round(mrepGrowth(x.sales, x.sales_cmp) * 100) + "%"; if (b) b.textContent = Math.round(mrepGrowth(x.coll, x.coll_cmp) * 100) + "%"; });
    const t = mrepTot(R); $$("[data-t]", m).forEach(el => { const k = el.dataset.t; if (MREP_NUM.includes(k)) el.textContent = fmtM(t[k], 2); else if (k.endsWith("_g")) el.textContent = Math.round(t[k] * 100) + "%"; }); };
  $$("[data-k]", m).forEach(el => el.oninput = calc); calc();
  $("mrM").onchange = () => { MR.ym = $("mrM").value || MR.ym; MR.draft = null; route(true); };
  if ($("mrBk")) $("mrBk").onclick = () => { MR.br = ""; MR.draft = null; route(true); };
  if ($("mrAdd")) $("mrAdd").onclick = () => { grab(); R.reps.push({ name: "" }); route(true); };
  $$("[data-del]", m).forEach(b => b.onclick = () => { grab(); R.reps.splice(+b.dataset.del, 1); if (!R.reps.length) R.reps.push({ name: "" }); route(true); });
  const save = async send => {
    grab(); R.reps = R.reps.filter(x => x.name || x.notes || MREP_NUM.some(k => num(x[k])));
    if (!R.reps.length) return toast(L("أدخل مندوباً واحداً على الأقل", "Enter at least one rep"));
    if (send && !await ask(L(`إرسال تقرير ${R.branch_name} عن ${monthLabel(R.month)} للإدارة؟`, "Send to management?"))) return;
    const rec = { ...R, branch_name: R.branch_name || brNameOf(code), history: [...(R.history || []), { at: nowIso(), by: me.full_name, act: send ? "sent" : "draft" }] };
    if (!saved) Object.assign(rec, { created_by: me.full_name, created_at: nowIso() });
    rec.status = send ? "sent" : (saved && saved.status === "sent" && mgr ? "sent" : "draft");
    if (send) Object.assign(rec, { sent_by: me.full_name, sent_email: me.email, sent_at: nowIso(), returned: false });
    await Store.put("brep", rec); Store.log(send ? "send" : "update", "brep", rec.id, monthLabel(rec.month)); MR.draft = null;
    toast(send ? L("✓ تم الإرسال للإدارة", "✓ Sent") : L("✓ تم الحفظ", "✓ Saved")); route(true);
  };
  if ($("mrSv")) $("mrSv").onclick = () => save(false);
  if ($("mrSe")) $("mrSe").onclick = () => save(true);
  if ($("mrRt")) $("mrRt").onclick = async () => { const note = prompt(L("سبب الإعادة (اختياري)", "Reason (optional)"), "") ?? null; if (note === null) return; const rec = { ...saved, status: "draft", returned: true, return_note: note, history: [...(saved.history || []), { at: nowIso(), by: me.full_name, act: "returned", note }] }; await Store.put("brep", rec); MR.draft = null; toast(L("✓ أُعيد للفرع", "✓ Returned")); route(true); };
  if ($("mrDl")) $("mrDl").onclick = async () => { if (!await ask(L("حذف التقرير؟", "Delete report?"))) return; await Store.del("brep", R.id); Store.log("delete", "brep", R.id, ""); MR.draft = null; route(true); };
  if ($("mrX")) $("mrX").onclick = () => { grab(); mrepXlsx([R], `Branch_Report_${code}_${MR.ym}.xlsx`); };
  if ($("mrP")) $("mrP").onclick = () => { grab(); savePdf(withDoc(() => mrepDocHtml(R)), `Branch_Report_${code}_${MR.ym}`, true); };
  if ($("mrPr")) $("mrPr").onclick = () => { grab(); printDoc(withDoc(() => mrepDocHtml(R))); };
  if ($("mrI")) $("mrI").onclick = () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.xlsm"; inp.multiple = true; inp.onchange = () => mrepImport([...inp.files], code); inp.click(); };
}

/* ============================ Excel ============================ */
async function mrepXlsx(recs, fname) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const X = await xlsxStyled(), RC = REP_COLS(), NC = RC.length, s = S();
  const G = { head: "76933C", band: "EBF1DE", line: "C4D79B", title: "4F6228" };
  const bd = { style: "thin", color: { rgb: G.line } }, B = { top: bd, bottom: bd, left: bd, right: bd };
  const used = new Set();
  const sheets = recs.map(r => {
    const bn = r.branch_name || brNameOf(r.branch);
    const aoa = [[`${s.company} / ${s.company_en}`], [`التقرير الشهري لمندوب فرع ${bn} / Branch sales rep monthly report — ${bn}`], [],
      ["الفرع / Branch", bn, "", "كود الفرع / Branch code", String(r.branch)],
      ["التاريخ / Date", mrepDateTxt(r.date), "", "الشهر / Month", `${MONTHS_AR[+r.month.slice(5) - 1]} ${r.month.slice(0, 4)} / ${MONTHS_EN[+r.month.slice(5) - 1]} ${r.month.slice(0, 4)}`], [],
      RC.map(c => `${c[1]}\n${MREP_EN[c[0]] || ""}`)];
    const H = aoa.length - 1;
    const reps = r.reps && r.reps.length ? r.reps : [{ name: "" }];
    reps.forEach(x => aoa.push(RC.map(c => c[0] === "name" || c[0] === "notes" ? (x[c[0]] || "") : c[0].endsWith("_g") ? mrepGrowth(x[c[0] === "sales_g" ? "sales" : "coll"], x[c[0] === "sales_g" ? "sales_cmp" : "coll_cmp"]) : x[c[0]] === "" || x[c[0]] == null ? "" : num(x[c[0]]))));
    for (let k = reps.length; k < Math.max(3, reps.length + 1); k++) aoa.push(RC.map(() => ""));
    const R0 = H + 1, R1 = aoa.length - 1, T = mrepTot(r);
    aoa.push(RC.map(c => c[0] === "name" ? "الإجمالي / Total" : MREP_NUM.includes(c[0]) ? T[c[0]] : c[0].endsWith("_g") ? T[c[0]] : ""));
    const TR = aoa.length - 1;
    if (r.notes) aoa.push([], [`ملاحظات عامة / General notes: ${r.notes}`]);
    const ws = X.utils.aoa_to_sheet(aoa);
    const col = k => X.utils.encode_col(RC.findIndex(c => c[0] === k));
    for (let R = 0; R < aoa.length; R++) for (let c = 0; c < NC; c++) {
      const a = X.utils.encode_cell({ r: R, c }); let cell = ws[a];
      const k = RC[c][0];
      if (R < H) { if (cell) cell.s = { font: { bold: R < 2 || c === 0 || c === 3, sz: R === 0 ? 15 : R === 1 ? 13 : 11, color: { rgb: R < 2 ? G.title : "333333" } }, alignment: { horizontal: R < 2 ? "center" : "right", vertical: "center" } }; continue; }
      if (R > TR) { if (cell) cell.s = { font: { color: { rgb: "333333" } }, alignment: { wrapText: true, vertical: "top", horizontal: "right" } }; continue; }
      if (!cell) cell = ws[a] = { t: "s", v: "" };
      if (R === H) { cell.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: G.head } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: B }; continue; }
      const tot = R === TR, band = !tot && (R - R0) % 2 === 1;
      cell.s = { border: B, font: { bold: tot || k === "name" }, alignment: { vertical: "center", horizontal: k === "notes" ? "right" : "center", wrapText: k === "notes" }, ...(tot || band ? { fill: { fgColor: { rgb: G.band } } } : {}) };
      if (MREP_NUM.includes(k)) cell.z = "#,##0.00";
      if (MREP_PCT.includes(k)) cell.z = "0.00%";
      if (k.endsWith("_g") && R <= R1) { const [cu, cm] = k === "sales_g" ? ["sales", "sales_cmp"] : ["coll", "coll_cmp"]; ws[a] = { t: "n", v: num(cell.v), f: `IFERROR(IF(N(${col(cm)}${R + 1})=0,0,(N(${col(cu)}${R + 1})-N(${col(cm)}${R + 1}))/N(${col(cm)}${R + 1})),0)`, z: "0%", s: cell.s }; }
      else if (k.endsWith("_g") && tot) { const [cu, cm] = k === "sales_g" ? ["sales", "sales_cmp"] : ["coll", "coll_cmp"]; ws[a] = { t: "n", v: num(cell.v), f: `IFERROR(IF(N(${col(cm)}${R + 1})=0,0,(N(${col(cu)}${R + 1})-N(${col(cm)}${R + 1}))/N(${col(cm)}${R + 1})),0)`, z: "0%", s: cell.s }; }
      else if (tot && MREP_NUM.includes(k)) ws[a] = { t: "n", v: num(cell.v), f: `SUM(${col(k)}${R0 + 1}:${col(k)}${R1 + 1})`, z: "#,##0.00", s: cell.s };
    }
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: NC - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: NC - 1 } }, ...(r.notes ? [{ s: { r: TR + 2, c: 0 }, e: { r: TR + 2, c: NC - 1 } }] : [])];
    ws["!cols"] = RC.map(c => ({ wch: c[0] === "name" ? 24 : c[0] === "notes" ? 38 : 15 }));
    ws["!rows"] = aoa.map((x, i) => i === H ? { hpt: 36 } : i > H && i < TR ? { hpt: 22 } : null);
    let nm = `${r.branch}-${bn}`.replace(/[\\\/?*\[\]:]/g, " ").slice(0, 31); while (used.has(nm)) nm = nm.slice(0, 28) + "_" + used.size; used.add(nm);
    return { ws, name: nm, titles: [H, H] };
  });
  await xlsxBook(X, sheets, fname); Store.log("export", "brep", MR.ym, "xlsx");
}
async function mrepImport(files, onlyCode) {
  try {
    const blocks = [];
    for (const file of files) {
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: false });
      for (const sn of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: "" });
        const all = parseAllSheet(rows); if (all) { blocks.push(...all.blocks.filter(b => b.reps.length)); continue; }
        const b = parseRepSheet(rows, sn); if (b && b.reps.length) blocks.push(b);
      }
    }
    if (!blocks.length) throw new Error(L("لم أجد في الملف جدول «إسم المندوب / مبيعات الشهر / تحصيل الشهر»", "No representative table found"));
    const done = [], skip = [];
    for (const b of blocks) {
      const code = String(b.code || onlyCode || ""); const ym = b.month || MR.ym;
      if (!code || (onlyCode && code !== String(onlyCode)) || !canMrepEdit(code)) { skip.push(b.name || code || "?"); continue; }
      const ex = Store.get("brep", mrepId(code, ym));
      if (ex && ex.status === "sent" && !(isAdmin() || can("c.edit") || can("b.manage"))) { skip.push(`${brNameOf(code)} (${L("مرسل", "sent")})`); continue; }
      const R = ex ? JSON.parse(JSON.stringify(ex)) : mrepNew(code, ym);
      R.reps = b.reps.map(x => { const o = {}; REP_COLS().forEach(([k]) => { if (!k.endsWith("_g")) o[k] = x[k]; }); return o; });
      R.status = ex && ex.status === "sent" ? "sent" : "draft";
      R.history = [...(R.history || []), { at: nowIso(), by: me.full_name, act: "import" }];
      if (!ex) Object.assign(R, { created_by: me.full_name, created_at: nowIso() });
      await Store.put("brep", R); done.push(`${code}-${brNameOf(code)} ${ym}`); MR.ym = ym;
    }
    MR.draft = null;
    toast((done.length ? L(`✓ تم استيراد ${done.length} تقرير (${done.join("، ")}) — راجع ثم أرسل`, `✓ Imported ${done.length}`) : "") + (skip.length ? L(` — تم تخطي: ${skip.join("، ")}`, ` — skipped: ${skip.join(", ")}`) : ""), 8000);
    route(true);
  } catch (e) { toast("⚠ " + (e.message || e), 7000); }
}
// إنشاء / تحديث عمولة الشهر من التقارير المرسلة
async function mrepToComm(ym) {
  const recs = Store.list("brep").filter(r => r.month === ym);
  const sent = recs.filter(r => r.status === "sent"), drafts = recs.filter(r => r.status !== "sent");
  if (!sent.length) return toast(L(`لا توجد تقارير مرسلة من الفروع عن ${monthLabel(ym)}`, "No sent branch reports for this month"), 6000);
  const miss = (commCfg().groups || []).filter(g => !sent.some(r => String(r.branch) === String(g.code))).map(g => g.name);
  if ((miss.length || drafts.length) && !await ask(L(`تقارير مرسلة: ${sent.length}` + (miss.length ? `\nلم يرسل بعد: ${miss.join("، ")}` : "") + "\n\nإنشاء العمولة من التقارير المرسلة فقط؟", `Sent: ${sent.length}. Missing: ${miss.join(", ")}. Continue?`))) return;
  try {
    CM = commRec("M-" + ym) || (CM && CM.month === ym ? CM : null);
    commApply(sent.map(r => ({ code: String(r.branch), name: r.branch_name, month: ym, reps: r.reps })), null, ym, L(`من تقارير الفروع (${sent.length})`, `From branch reports (${sent.length})`));
  } catch (e) { toast("⚠ " + (e.message || e), 7000); }
}

/* ============================ PDF ============================ */
function mrepDocHtml(r) {
  const RC = REP_COLS(), T = mrepTot(r), bn = r.branch_name || brNameOf(r.branch);
  const v = (x, k) => k === "name" || k === "notes" ? esc(x[k] || "") : k.endsWith("_g") ? Math.round(mrepGrowth(x[k === "sales_g" ? "sales" : "coll"], x[k === "sales_g" ? "sales_cmp" : "coll_cmp"]) * 100) + "%" : MREP_PCT.includes(k) ? (x[k] === "" || x[k] == null ? "" : fmt(num(x[k]) * 100, 2) + "%") : fmtM(x[k], 2);
  const body = `<div class="mr-hd"><div><span>${esc(BI(L("الفرع", "Branch")))}:</span><b>${esc(bn)}</b></div><div><span>${esc(BI(L("التاريخ", "Date")))}:</span><b>${esc(mrepDateTxt(r.date))}</b></div><div><span>${esc(BI(L("الشهر", "Month")))}:</span><b>${esc(BI(monthLabel(r.month)))}</b></div></div>
    <table class="mr-t"><thead><tr>${RC.map(c => `<th>${esc(c[1])}<small>${esc(MREP_EN[c[0]] || "")}</small></th>`).join("")}</tr></thead>
    <tbody>${(r.reps || []).map((x, i) => `<tr class="${i % 2 ? "bnd" : ""}">${RC.map(c => `<td class="${c[0] === "name" ? "nm" : c[0] === "notes" ? "nt" : "n"}">${v(x, c[0])}</td>`).join("")}</tr>`).join("")}
    <tr class="tt">${RC.map(c => `<td class="${c[0] === "name" ? "nm" : "n"}">${c[0] === "name" ? esc(BI(L("الإجمالي", "Total"))) : MREP_NUM.includes(c[0]) ? fmtM(T[c[0]], 2) : c[0].endsWith("_g") ? Math.round(T[c[0]] * 100) + "%" : ""}</td>`).join("")}</tr></tbody></table>
    ${r.notes ? `<div class="mr-nt"><b>${esc(BI(L("ملاحظات عامة", "General notes")))}:</b> ${esc(r.notes)}</div>` : ""}
    <div class="apv apv-2"><div class="apv-b"><div class="apv-t">${esc(BI(L("محاسب الفرع", "Branch accountant")))}</div><div class="apv-l"><span>${esc(BI(L("الاسم", "Name")))}:</span><b>${esc(r.sent_by || r.created_by || "")}</b></div><div class="apv-s"><span>${esc(BI(L("التوقيع", "Signature")))}:</span><i></i></div></div><div class="apv-b"><div class="apv-t">${esc(BI(L("مدير الفرع", "Branch manager")))}</div><div class="apv-l"><span>${esc(BI(L("الاسم", "Name")))}:</span><b></b></div><div class="apv-s"><span>${esc(BI(L("التوقيع", "Signature")))}:</span><i></i></div></div></div>`;
  return docHtml(`${L("التقرير الشهري لمندوب فرع", "Branch sales rep monthly report —")} ${bn}`, body, { no: `${r.branch}-${r.month}`, sub: r.status === "sent" ? L("مرسل للإدارة", "Sent") : L("مسودة", "Draft") }).replace('<div class="doc"', '<div class="doc mr1"');
}
