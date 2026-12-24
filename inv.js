/* =====================================================================
   قوائم ومحاضر الجرد — مخزن 11 (المنتج التام) ومخزن 12 (الخامات ومواد التعبئة)
   نفس آلية محاضر جرد مستودعات مصنع الإيروسول: لكل صنف عدة أسطر (رقم الباتش + تاريخ الصلاحية + الكمية بالوحدات بأكواد المتكامل)
   سجل inv: id "cfg" للإعدادات، وكل جرد: {id=no, no, store, date, kind, status draft|counted|approved, rows, units[], lines[{item,name,ucode,uname,sys,extra,rows:[{batch,exp,q:{code:qty},note}]}]}
   ===================================================================== */
const INV_UNITS0 = [["11", "كرتون", "Carton"], ["14", "درزن", "Dozen"], ["7", "ربطة", "Bundle"], ["25", "حبة", "Piece"], ["28", "رول", "Roll"], ["15", "سطل", "Bucket"], ["31", "طن", "Tonne"], ["20", "كيلو", "Kg"], ["35", "جرام", "Gram"], ["23", "لتر", "Litre"]];
const INV_ST0 = { "11": ["25", "15", "11", "31", "20", "23"], "12": ["11", "14", "7", "25", "28", "15", "31", "20", "35", "23"] };
const INV_KIND = [["year", "جرد سنوي فعلي (نهاية السنة المالية)", "Annual physical count (year end)"], ["period", "جرد دوري", "Periodic count"], ["spot", "جرد مفاجئ", "Surprise count"]];
const INV_STEPS0 = [
  "تم إيقاف حركة الصرف والاستلام بالمستودع طوال فترة الجرد، وتُستبعد أي بضاعة لم تُسجَّل في النظام أو صُرفت ولم تُسلَّم بعد مع إثباتها في خانة الملاحظات.",
  "يُدوَّن الرصيد الفعلي لكل صنف رقماً في عمود وحدة القياس التي يُعدّ بها فعلياً (كرتون – حبة – سطل – طن – كيلو – لتر …)، ويُترك باقي الأعمدة فارغاً.",
  "يُسجَّل رقم الباتش (التشغيلة) وتاريخ الصلاحية (سنة/شهر/يوم) لكل كمية، وإذا تعددت باتشات الصنف تُستخدم الأسطر الإضافية أسفله لكل باتش على حدة.",
  "تُكتب الكميات بخط واضح، ولا يجوز الكشط أو المحو، وأي تعديل يكون بشطب الرقم بخط واحد وكتابة الصحيح بجواره مع توقيع رئيس اللجنة.",
  "الأصناف غير الموجودة فعلياً يُكتب أمامها (صفر)، والأصناف التالفة أو منتهية الصلاحية أو الراكدة يُشار إليها في خانة الملاحظات.",
  "الأصناف الموجودة فعلياً وغير المدرجة بالكشف تُضاف في الأسطر الإضافية في نهاية كشف المستودع.",
  "يوقّع جميع أعضاء اللجنة وأمين المستودع على كل صفحة من صفحات المحضر."
];
const INV_NAME = { "11": ["مستودع المنتج التام — المخصبات الزراعية", "Finished goods store — fertilizers"], "12": ["مستودع الخامات ومواد التعبئة — المخصبات الزراعية", "Raw & packing materials store — fertilizers"] };
const invQ = v => (+round(num(v), 3)).toLocaleString("en-US", { maximumFractionDigits: 3 });
const canInv = () => isAdmin() || can("i.count");
const canInvAp = () => isAdmin() || can("i.approve");
function invCfg() {
  const c = Store.get("inv", "cfg") || {};
  return { units: c.units && c.units.length ? c.units : INV_UNITS0.map(u => ({ code: u[0], name: u[1], en: u[2] })), st: { ...INV_ST0, ...(c.st || {}) }, rows: c.rows || 2, extra: c.extra ?? 10, per_page: c.per_page || 16,
    keeper: c.keeper || {}, chair: c.chair || "", m1: c.m1 || "", m2: c.m2 || "", steps: c.steps && c.steps.length ? c.steps : INV_STEPS0, store_name: { ...(c.store_name || {}) } };
}
const invStoreName = (st, cfg) => (cfg || invCfg()).store_name[st] || L(...(INV_NAME[st] || ["مستودع " + st, "Store " + st]));
const invAll = () => Store.list("inv").filter(r => r.id !== "cfg").sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.no).localeCompare(String(a.no)));
const invU = (cfg, code) => cfg.units.find(u => String(u.code) === String(code)) || { code, name: code, en: code };
// وحدة الصنف الأساسية في الموقع ← وحدة المتكامل (اسم + كود)
function invBaseUnit(it, cfg) {
  const u = String(it.unit || "").toUpperCase();
  const nm = /LIT|لتر/.test(u) ? "لتر" : /طن/.test(u) ? "طن" : /PCS|حبة/.test(u) ? "حبة" : /سطل/.test(u) ? "سطل" : /كرتون/.test(u) ? "كرتون" : /رول/.test(u) ? "رول" : /K\.?G|كيلو|كجم/.test(u) ? "كيلو" : String(it.unit || "");
  const x = cfg.units.find(v => v.name === nm);
  return { ucode: x ? x.code : "", uname: nm };
}
// تحويل كمية معدودة بوحدة ما إلى وحدة الصنف الأساسية (null إذا لا يوجد معامل معروف)
function invToBase(ln, ucode, q, cfg) {
  if (!q) return 0;
  const un = invU(cfg, ucode).name, b = ln.uname, p = ln.kind === "fg" ? Store.get("products", ln.item) : null;
  if (un === b) return q;
  if (p) {
    const pk = num(p.pack_kg), pl = packLitersOf(p);
    if (b === "لتر") { if (/حبة|سطل|كرتون/.test(un)) return pl ? q * pl : null; if (un === "كيلو") return litersOf(p, q); if (un === "طن") return litersOf(p, q * 1000); return null; }
    if (/حبة|سطل|كرتون/.test(un)) return pk ? q * pk : null;
    if (un === "لتر") return kgFromLiters(p, q);
  }
  const F = { "كيلو": { "طن": 1000, "جرام": 0.001 }, "طن": { "كيلو": 0.001, "جرام": 1e-6 }, "حبة": { "درزن": 12 } };
  return F[b] && F[b][un] != null ? q * F[b][un] : null;
}
// الرصيد الدفتري بوحدة الصنف الأساسية
function invSys(ln) {
  const st = ln.kind === "fg" ? S().store_fg : S().store_raw;
  const bal = num(balances(st).get(ln.item)?.bal);
  if (ln.kind === "fg" && ln.uname === "لتر") { const p = Store.get("products", ln.item); return p ? round(litersOf(p, bal), 3) : bal; }
  return round(bal, 3);
}
function invItems(store, cfg) {
  if (String(store) === String(S().store_fg || "11")) return productsSorted().filter(p => p.active !== false && String(p.store || S().store_fg) === String(store)).map(p => ({ kind: "fg", item: p.code, name: p.name, add_code: p.add_code || addCodeOf(p.code), unit: p.unit, pack: p.pack, grp: p.grp }));
  return Store.list("materials").filter(m => m.active !== false && String(m.store || S().store_raw) === String(store)).sort((a, b) => String(a.typ).localeCompare(String(b.typ)) || String(a.code).localeCompare(String(b.code))).map(m => ({ kind: "raw", item: m.code, name: m.name, add_code: addCodeOf(m.code), unit: m.unit, typ: m.typ }));
}
async function invCreate(o) {
  const cfg = invCfg(), yr = String(o.date || today()).slice(0, 4);
  const n = await Store.next(`inv-${o.store}-${yr}`), no = `INV-${o.store}-${yr}-${String(n).padStart(2, "0")}`;
  const lines = invItems(o.store, cfg).map(it => { const b = invBaseUnit(it, cfg), ln = { ...it, ...b, rows: [] }; ln.sys = invSys(ln); return ln; });
  const r = { id: no, no, seq: n, store: String(o.store), date: o.date || today(), kind: o.kind || "year", fy: o.fy || yr, status: "draft", rows: cfg.rows, units: (cfg.st[o.store] || INV_ST0[o.store] || INV_ST0["12"]).slice(),
    keeper: o.keeper ?? (cfg.keeper[o.store] || ""), chair: o.chair ?? cfg.chair, m1: o.m1 ?? cfg.m1, m2: o.m2 ?? cfg.m2, notes: o.notes || "", lines, created_by: me.email, created_by_name: me.full_name, at: nowIso(), history: [{ st: "draft", at: nowIso(), by: me.full_name }] };
  await Store.put("inv", r); Store.log("create", "inv", no, `${lines.length} items`); return r;
}
// إجمالي المعدود بالوحدة الأساسية لكل صنف + الفرق
function invCalc(r, cfg) {
  cfg = cfg || invCfg();
  return r.lines.map(ln => {
    let tot = 0, bad = false, any = false; const byU = {};
    (ln.rows || []).forEach(x => Object.entries(x.q || {}).forEach(([c, v]) => { if (v === "" || v == null) return; any = true; v = num(v); byU[c] = (byU[c] || 0) + v; const b = invToBase(ln, c, v, cfg); if (b == null) bad = true; else tot += b; }));
    const counted = any ? round(tot, 3) : null, sys = num(ln.sys);
    return { ...ln, byU, counted, nconv: bad, diff: counted == null ? null : round(counted - sys, 3), batches: (ln.rows || []).filter(x => x.batch).length };
  });
}
const invStLbl = s => ({ draft: [L("قائمة جرد — لم تُستورد النتائج", "List — not counted"), "gray"], counted: [L("تم الجرد — بانتظار الاعتماد", "Counted — pending approval"), "amber"], approved: [L("محضر معتمد", "Approved"), "green"] }[s] || [s, "gray"]);

/* ---------- الشاشة ---------- */
let INV_SEL = null;
VIEW_FN["reports/inv"] = (m) => {
  const cfg = invCfg(), all = invAll();
  if (INV_SEL && Store.get("inv", INV_SEL)) return invView(m, Store.get("inv", INV_SEL));
  INV_SEL = null;
  m.innerHTML = `<div class="card"><h2>📋 ${L("قوائم ومحاضر الجرد — المخصبات الزراعية", "Stock count lists & minutes — fertilizers")}
      <span class="act">${canInv() ? `<button class="btn sm" id="ivNew">➕ ${L("إنشاء قائمة جرد", "New count list")}</button><button class="btn sm ghost" id="ivImp">📥 ${L("استيراد ملف جرد مكتمل", "Import filled count file")}</button><button class="btn sm ghost" id="ivCfg">⚙️ ${L("إعدادات الجرد", "Count settings")}</button>` : ""}</span></h2>
    <p class="note">${L("كل مخزن له قائمة منفصلة (11 المنتج التام • 12 الخامات ومواد التعبئة). لكل صنف أسطر لرقم الباتش وتاريخ الصلاحية والكمية في عمود الوحدة بكود المتكامل. صدّر القائمة Excel أو PDF للجنة، ثم استورد ملف Excel بعد تكملته لإظهار الفروقات وطباعة المحضر.", "Each store has its own list (11 finished goods • 12 raw & packing). Each item has rows for batch, expiry and quantity under the ERP unit column. Export to Excel/PDF for the committee, then import the filled Excel to see variances and print the minutes.")}</p>
    <div class="kpis">${["11", "12"].map(st => { const l = all.filter(r => r.store === st); return `<div class="kpi ${st === "11" ? "k1" : "k3"}"><div class="l">${L("مخزن", "Store")} ${st} • ${esc(invStoreName(st, cfg))}</div><div class="v">${l.length} <small>${L("جرد", "counts")}</small></div><div class="l">${l[0] ? `${L("آخر", "Last")}: ${esc(l[0].no)} • ${esc(l[0].date)}` : "—"}</div></div>`; }).join("")}</div>
    <div id="ivList" class="mt"></div></div>`;
  mountTable($("ivList"), [{ k: "no", t: L("رقم الجرد", "Count no"), f: r => `<b>${esc(r.no)}</b>` }, { k: "store", t: L("المخزن", "Store"), c: 1 }, { k: "date", t: L("تاريخ الجرد", "Date") },
    { k: "kind", t: L("نوع الجرد", "Type"), f: r => esc(L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1))) }, { k: "n", t: L("الأصناف", "Items"), n: 1, d: 0, f: r => r.lines.length },
    { k: "status", t: L("الحالة", "Status"), f: r => { const s = invStLbl(r.status); return `<span class="tag ${s[1]}">${esc(s[0])}</span>`; } }, { k: "by", t: L("بواسطة", "By"), f: r => esc(r.created_by_name || "") }], all,
    { click: r => { INV_SEL = r.id; route(true); }, empty: L("لا توجد قوائم جرد بعد — اضغط «إنشاء قائمة جرد»", "No count lists yet") });
  if (!canInv()) return;
  $("ivNew").onclick = () => invNewDlg();
  $("ivCfg").onclick = () => invCfgDlg();
  $("ivImp").onclick = async () => { const f = await pickFile(".xlsx,.xls"); if (f) invImport(f); };
};
function invNewDlg() {
  const cfg = invCfg();
  const b = openDlg(L("إنشاء قائمة جرد جديدة", "New stock count list"), `<div class="form f2">
    <div><label>${L("المخزن", "Store")}</label><select id="inS"><option value="11">11 • ${esc(invStoreName("11", cfg))}</option><option value="12">12 • ${esc(invStoreName("12", cfg))}</option></select></div>
    <div><label>${L("تاريخ الجرد (كما في)", "Count date (as at)")}</label><input id="inD" type="date" value="${today().slice(0, 4)}-12-31"></div>
    <div><label>${L("نوع الجرد", "Type")}</label><select id="inK">${INV_KIND.map(k => `<option value="${k[0]}">${esc(L(k[1], k[2]))}</option>`).join("")}</select></div>
    <div><label>${L("السنة المالية", "Fiscal year")}</label><input id="inY" value="${today().slice(0, 4)}" class="ltr"></div>
    <div><label>${L("أمين المستودع", "Store keeper")}</label><input id="inKp" value="${esc(cfg.keeper["11"] || "")}"></div>
    <div><label>${L("رئيس لجنة الجرد", "Committee chair")}</label><input id="inC" value="${esc(cfg.chair)}"></div>
    <div><label>${L("عضو اللجنة", "Member")}</label><input id="inM1" value="${esc(cfg.m1)}"></div><div><label>${L("عضو اللجنة", "Member")}</label><input id="inM2" value="${esc(cfg.m2)}"></div>
    </div><div class="sum mt" id="inInfo"></div><div class="toolbar mt"><button class="btn" id="inGo">✓ ${L("إنشاء القائمة", "Create")}</button></div>`);
  const info = () => { const st = $("inS").value; $("inKp").value = cfg.keeper[st] || $("inKp").value; $("inInfo").textContent = `${invItems(st, cfg).length} ${L("صنف", "items")} • ${cfg.rows} ${L("سطر باتش لكل صنف", "batch rows per item")} • ${L("الوحدات", "Units")}: ${(cfg.st[st] || []).map(c => invU(cfg, c).name).join("، ")}`; };
  $("inS").onchange = info; info();
  $("inGo").onclick = async () => {
    const r = await invCreate({ store: $("inS").value, date: $("inD").value || today(), kind: $("inK").value, fy: $("inY").value.trim(), keeper: $("inKp").value.trim(), chair: $("inC").value.trim(), m1: $("inM1").value.trim(), m2: $("inM2").value.trim() });
    closeDlg(); toast(L("✓ تم إنشاء ", "✓ Created ") + r.no); INV_SEL = r.id; route(true);
  };
}
function invCfgDlg() {
  const cfg = invCfg();
  const b = openDlg(L("إعدادات قوائم الجرد", "Stock count settings"), `
    <h3>${L("وحدات القياس وأكوادها في المتكامل", "Units and their ERP codes")}</h3>
    <table class="tbl"><thead><tr><th>${L("كود الوحدة", "Unit code")}</th><th>${L("الاسم", "Name")}</th><th>English</th><th>${L("مخزن 11", "Store 11")}</th><th>${L("مخزن 12", "Store 12")}</th><th></th></tr></thead><tbody id="icU">${cfg.units.map(u => invCfgRow(u, cfg)).join("")}</tbody></table>
    <button class="btn xs ghost mt" id="icAdd">➕ ${L("إضافة وحدة", "Add unit")}</button>
    <div class="form f3 mt">
      <div><label>${L("أسطر الباتش لكل صنف", "Batch rows per item")}</label><input id="icR" type="number" min="1" max="8" value="${cfg.rows}"></div>
      <div><label>${L("أسطر الأصناف الإضافية بنهاية الكشف", "Extra rows at the end")}</label><input id="icX" type="number" min="0" max="50" value="${cfg.extra}"></div>
      <div><label>${L("أصناف في صفحة PDF", "Items per PDF page")}</label><input id="icP" type="number" min="6" max="30" value="${cfg.per_page}"></div>
      <div><label>${L("اسم مخزن 11", "Store 11 name")}</label><input id="icN11" value="${esc(invStoreName("11", cfg))}"></div>
      <div><label>${L("اسم مخزن 12", "Store 12 name")}</label><input id="icN12" value="${esc(invStoreName("12", cfg))}"></div><div></div>
      <div><label>${L("أمين مستودع 11", "Keeper 11")}</label><input id="icK11" value="${esc(cfg.keeper["11"] || "")}"></div>
      <div><label>${L("أمين مستودع 12", "Keeper 12")}</label><input id="icK12" value="${esc(cfg.keeper["12"] || "")}"></div>
      <div><label>${L("رئيس لجنة الجرد", "Committee chair")}</label><input id="icC" value="${esc(cfg.chair)}"></div>
      <div><label>${L("عضو اللجنة", "Member")}</label><input id="icM1" value="${esc(cfg.m1)}"></div><div><label>${L("عضو اللجنة", "Member")}</label><input id="icM2" value="${esc(cfg.m2)}"></div>
    </div>
    <label class="mt">${L("إجراءات وتعليمات الجرد (سطر لكل بند)", "Count instructions (one per line)")}</label><textarea id="icS" rows="8">${esc(cfg.steps.join("\n"))}</textarea>
    <div class="toolbar mt"><button class="btn" id="icSave">💾 ${L("حفظ", "Save")}</button></div>`, "wide");
  $("icAdd").onclick = () => $("icU").insertAdjacentHTML("beforeend", invCfgRow({ code: "", name: "", en: "" }, cfg));
  b.onclick = e => { const x = e.target.closest("[data-rmu]"); if (x) x.closest("tr").remove(); };
  $("icSave").onclick = async () => {
    const units = [], st = { "11": [], "12": [] };
    $$("#icU tr").forEach(tr => { const g = k => tr.querySelector(`[data-k="${k}"]`); const u = { code: g("code").value.trim(), name: g("name").value.trim(), en: g("en").value.trim() }; if (!u.name) return; units.push(u); if (g("s11").checked) st["11"].push(u.code); if (g("s12").checked) st["12"].push(u.code); });
    await Store.put("inv", { id: "cfg", units, st, rows: Math.max(1, +$("icR").value || 2), extra: Math.max(0, +$("icX").value || 0), per_page: Math.max(6, +$("icP").value || 16), keeper: { "11": $("icK11").value.trim(), "12": $("icK12").value.trim() },
      chair: $("icC").value.trim(), m1: $("icM1").value.trim(), m2: $("icM2").value.trim(), steps: $("icS").value.split("\n").map(s => s.trim()).filter(Boolean), store_name: { "11": $("icN11").value.trim(), "12": $("icN12").value.trim() } });
    closeDlg(); toast(L("✓ تم الحفظ", "✓ Saved")); route(true);
  };
}
const invCfgRow = (u, cfg) => `<tr><td><input data-k="code" class="ltr" style="width:70px" value="${esc(u.code)}"></td><td><input data-k="name" value="${esc(u.name)}"></td><td><input data-k="en" class="ltr" value="${esc(u.en || "")}"></td>
  <td class="c"><input type="checkbox" data-k="s11" ${(cfg.st["11"] || []).includes(u.code) ? "checked" : ""}></td><td class="c"><input type="checkbox" data-k="s12" ${(cfg.st["12"] || []).includes(u.code) ? "checked" : ""}></td><td><button class="btn xs red" data-rmu="1">✕</button></td></tr>`;

function invView(m, r) {
  const cfg = invCfg(), calc = invCalc(r, cfg), s = invStLbl(r.status), counted = r.status !== "draft";
  const nBat = calc.reduce((a, x) => a + x.batches, 0), nDiff = calc.filter(x => x.diff != null && Math.abs(x.diff) > 0.0005).length, nMiss = calc.filter(x => x.counted == null).length, nConv = calc.filter(x => x.nconv).length;
  m.innerHTML = `<div class="card"><h2><button class="btn xs ghost" id="ivBack">→ ${L("القوائم", "Lists")}</button> 📋 ${esc(r.no)} • ${L("مخزن", "Store")} ${esc(r.store)} — ${esc(invStoreName(r.store, cfg))} <span class="tag ${s[1]}">${esc(s[0])}</span>
    <span class="act">${can("x.export") ? `<button class="btn sm ghost" id="ivX">📗 ${L("قائمة الجرد Excel", "Count sheet Excel")}</button><button class="btn sm ghost" id="ivP">📕 ${L("قائمة الجرد PDF", "Count sheet PDF")}</button>${counted ? `<button class="btn sm ghost" id="ivRX">📗 ${L("نتيجة الجرد Excel", "Result Excel")}</button><button class="btn sm ghost" id="ivRP">📕 ${L("محضر الجرد PDF", "Minutes PDF")}</button>` : ""}` : ""}
      ${canInv() && r.status !== "approved" ? `<button class="btn sm" id="ivI">📥 ${L("استيراد الملف بعد التكملة", "Import filled file")}</button><button class="btn sm ghost" id="ivSys">🔄 ${L("تحديث الرصيد الدفتري", "Refresh book balance")}</button>` : ""}
      ${canInvAp() && r.status === "counted" ? `<button class="btn sm green" id="ivA">✓ ${L("اعتماد المحضر", "Approve minutes")}</button>` : ""}
      ${canInv() && r.status === "draft" ? `<button class="btn sm red ghost" id="ivD">🗑</button>` : ""}</span></h2>
    <div class="kpis"><div class="kpi k4"><div class="l">${L("تاريخ الجرد", "Date")}</div><div class="v" style="font-size:18px">${esc(r.date)}</div><div class="l">${esc(L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1)))}</div></div>
      <div class="kpi k1"><div class="l">${L("الأصناف", "Items")}</div><div class="v">${r.lines.length}</div></div><div class="kpi k2"><div class="l">${L("أسطر الباتشات المسجلة", "Batch rows")}</div><div class="v">${nBat}</div></div>
      <div class="kpi k5"><div class="l">${L("أصناف بها فرق", "Items with variance")}</div><div class="v">${counted ? nDiff : "—"}</div></div><div class="kpi k3"><div class="l">${L("لم تُجرد", "Not counted")}</div><div class="v">${counted ? nMiss : "—"}</div></div></div>
    ${nConv ? `<div class="sum warn">⚠ ${nConv} ${L("صنف مُدخل بوحدة لا يوجد لها معامل تحويل للوحدة الأساسية — راجع عمود الملاحظات", "items counted in a unit with no conversion factor")}</div>` : ""}
    <div class="sum">${L("أمين المستودع", "Keeper")}: <b>${esc(r.keeper || "—")}</b> • ${L("رئيس اللجنة", "Chair")}: <b>${esc(r.chair || "—")}</b> • ${L("الأعضاء", "Members")}: ${esc([r.m1, r.m2].filter(Boolean).join("، ") || "—")}${r.imported_at ? ` • ${L("آخر استيراد", "Last import")}: ${dt(r.imported_at)} ${esc(r.imported_by || "")}` : ""}</div>
    <div class="toolbar"><input id="ivQ" class="grow" placeholder="${L("بحث بالكود أو الاسم أو الباتش", "Search code, name or batch")}"><select id="ivF"><option value="">${L("كل الأصناف", "All")}</option><option value="d">${L("بها فرق", "With variance")}</option><option value="n">${L("لم تُجرد", "Not counted")}</option><option value="x">${L("أصناف إضافية", "Extra items")}</option></select></div>
    <div id="ivT"></div></div>`;
  const ucols = r.units.map(c => invU(cfg, c));
  const draw = () => {
    const q = norm($("ivQ").value), f = $("ivF").value;
    const rows = calc.filter(x => (!q || norm(x.item + x.name + (x.rows || []).map(y => y.batch).join(" ")).includes(q)) && (!f || (f === "d" ? x.diff != null && Math.abs(x.diff) > 0.0005 : f === "n" ? x.counted == null : x.extra)));
    mountTable($("ivT"), [{ k: "item", t: L("كود الصنف", "Item"), f: x => `<code>${esc(x.item)}</code>${x.extra ? ` <span class="tag amber">${L("إضافي", "extra")}</span>` : ""}` }, { k: "name", t: L("اسم الصنف", "Name"), f: x => `<span dir="ltr">${esc(x.name)}</span>` },
      { k: "u", t: L("الوحدة / الكود", "Unit / code"), f: x => `${esc(x.uname)} <small class="muted">${esc(x.ucode)}</small>` },
      { k: "b", t: L("الباتشات والصلاحية", "Batches & expiry"), f: x => (x.rows || []).filter(y => y.batch || y.exp || Object.keys(y.q || {}).length).map(y => `<div style="white-space:nowrap"><b dir="ltr">${esc(y.batch || "—")}</b> ${y.exp ? `• ${esc(y.exp)}` : ""} • ${Object.entries(y.q || {}).map(([c, v]) => `${invQ(v)} ${esc(invU(cfg, c).name)}`).join(" + ")}</div>`).join("") || "—" },
      { k: "sys", t: L("الرصيد الدفتري", "Book"), n: 1, d: 2 }, { k: "counted", t: L("الفعلي", "Counted"), n: 1, d: 2, f: x => x.counted == null ? "—" : fmt(x.counted, 2) + (x.nconv ? " ⚠" : "") },
      { k: "diff", t: L("الفرق", "Variance"), n: 1, d: 2, f: x => x.diff == null ? "—" : `<b style="color:${x.diff < -0.0005 ? "var(--red)" : x.diff > 0.0005 ? "var(--green,#1a7f4b)" : "inherit"}">${fmt(x.diff, 2)}</b>` }], rows,
      { rowCls: x => x.diff != null && Math.abs(x.diff) > 0.0005 ? "bad" : "" });
  };
  $("ivQ").oninput = debounce(draw, 150); $("ivF").onchange = draw; draw();
  $("ivBack").onclick = () => { INV_SEL = null; route(true); };
  const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
  on("ivX", () => invXlsx(r, false)); on("ivRX", () => invXlsx(r, true));
  on("ivP", () => invPdf(r, false)); on("ivRP", () => invPdf(r, true));
  on("ivI", async () => { const f = await pickFile(".xlsx,.xls"); if (f) invImport(f, r); });
  on("ivSys", async () => { r.lines.forEach(ln => ln.sys = invSys(ln)); r.sys_at = nowIso(); await Store.put("inv", r); toast(L("✓ تم تحديث الرصيد الدفتري", "✓ Book balance refreshed")); route(true); });
  on("ivA", async () => { if (!await ask(L("اعتماد محضر الجرد؟ لن يمكن تعديله بعد ذلك.", "Approve the minutes? It will be locked."))) return; r.status = "approved"; r.approved_by = me.full_name; r.approved_email = me.email; r.approved_at = nowIso(); (r.history = r.history || []).push({ st: "approved", at: nowIso(), by: me.full_name }); await Store.put("inv", r); Store.log("approve", "inv", r.no, ""); route(true); });
  on("ivD", async () => { if (!await ask(L("حذف قائمة الجرد؟", "Delete this list?"))) return; await Store.del("inv", r.id); Store.log("delete", "inv", r.no, ""); INV_SEL = null; route(true); });
}

/* ---------- Excel (منسق) ---------- */
// مكتبة SheetJS مع التنسيق (xlsx-js-style) تُحمّل عند الحاجة فقط ولا تستبدل المكتبة الأساسية
async function xlsxStyled() {
  if (window.XLSXS) return window.XLSXS;
  const prev = window.XLSX;
  await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }).catch(() => null);
  window.XLSXS = window.XLSX && window.XLSX !== prev ? window.XLSX : null; window.XLSX = prev;
  return window.XLSXS || prev;
}
const INV_HEAD = ["م\n#", "كود المخزن\nStore", "كود الصنف\nItem code", "اسم الصنف\nItem name", "الوحدة الأساسية\nBase unit", "كود الوحدة\nUnit code", "رقم الباتش\nBatch no", "تاريخ الصلاحية\nExpiry date"];
async function invXlsx(r, result) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const X = await xlsxStyled(), cfg = invCfg(), calc = invCalc(r, cfg), us = r.units.map(c => invU(cfg, c)), s = S();
  const head = [...INV_HEAD, ...us.map(u => `${u.name}\n${u.en || ""}`), ...(result ? ["الفعلي بالوحدة الأساسية\nCounted (base)", "الرصيد الدفتري\nBook balance", "الفرق\nVariance"] : []), "ملاحظات\nNotes"];
  const NC = head.length, kind = L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1));
  const sn = invStoreName(r.store, cfg), co = L(s.company, s.company_en);
  const intro = `إنه في يوم ............ الموافق ${r.date}م، وبناءً على قرار تشكيل لجان الجرد ${r.kind === "year" ? "السنوي" : ""} لمخزون ${co} عن السنة المالية ${r.fy || String(r.date).slice(0, 4)}، اجتمعت لجنة الجرد بحضور أمين المستودع، وذلك لإجراء الجرد الفعلي لأصناف المخزون الموجودة في المستودع (${r.store}) — ${sn}، وحصرها وعدّها بوحدات العدّ المعتمدة وتسجيل أرقام الباتشات وتواريخ الصلاحية، تمهيداً لمطابقتها مع الأرصدة الدفترية المسجلة بالنظام وإثبات الفروقات إن وُجدت. وقد بدأت اللجنة أعمالها في تمام الساعة ............ وفقاً للبيانات والإجراءات التالية:`;
  const aoa = [[co], [result ? "محضر جرد المخزون الفعلي — النتيجة / Physical stock count minutes — result" : "محضر جرد المخزون الفعلي / Physical stock count minutes"],
    [`المستودع (${r.store}) — ${sn} — كما في ${r.date}م — ${kind} — السنة المالية ${r.fy || ""}`], [intro], [],
    ["رقم الجرد / Count no", "", r.no, "", "كود المخزن / Store code", String(r.store), "اسم المستودع / Store name", "", sn],
    ["تاريخ الجرد / Count date", "", r.date, "", "نوع الجرد / Type", kind, "إجمالي عدد الأصناف / Items", "", r.lines.length],
    ["أمين المستودع / Keeper", "", r.keeper || "", "", "رئيس اللجنة / Chair", r.chair || "", "وقت البدء / الانتهاء", "", "............ / ............"],
    ["إجراءات وتعليمات الجرد / Instructions:\n" + cfg.steps.map((x, i) => `${i + 1}. ${x}`).join("\n")], [],
    [`المستودع (${r.store}) — ${sn}   |   عدد الأصناف: ${r.lines.length}   |   أمين المستودع: ${r.keeper || "........................"}`],
    [...INV_HEAD.map(() => ""), ...us.map(u => String(u.code)), ...(result ? ["", "", ""] : []), ""], head];
  const H = aoa.length - 1, blocks = []; let n = 0;
  const addLine = (ln, cl) => {
    const rs = Math.max(r.rows || 2, (ln.rows || []).length), start = aoa.length; n++;
    for (let i = 0; i < rs; i++) {
      const x = (ln.rows || [])[i] || {};
      aoa.push([i === 0 ? n : "", String(r.store), String(ln.item), ln.name, ln.uname, String(ln.ucode || ""), x.batch || "", x.exp || "", ...us.map(u => x.q && x.q[u.code] != null && x.q[u.code] !== "" ? num(x.q[u.code]) : ""),
        ...(result ? (i === 0 ? [cl.counted == null ? "" : cl.counted, num(cl.sys), cl.diff == null ? "" : cl.diff] : ["", "", ""]) : []), x.note || ""]);
    }
    blocks.push([start, aoa.length - 1]);
  };
  calc.forEach(cl => addLine(cl, cl));
  const xs = aoa.length; aoa.push(["أصناف موجودة فعلياً وغير مدرجة بالكشف / Items found but not listed"]);
  for (let i = 0; i < (cfg.extra || 0); i++) aoa.push([++n, String(r.store), "", "", "", "", "", "", ...us.map(() => ""), ...(result ? ["", "", ""] : []), ""]);
  aoa.push([], ["رئيس لجنة الجرد / Chair", "", "", "عضو اللجنة / Member", "", "عضو اللجنة / Member", "", "", "أمين المستودع / Keeper"], [r.chair || "", "", "", r.m1 || "", "", r.m2 || "", "", "", r.keeper || ""], ["التوقيع: ..................", "", "", "التوقيع: ..................", "", "التوقيع: ..................", "", "", "التوقيع: .................."]);
  const ws = X.utils.aoa_to_sheet(aoa);
  // نصوص الأكواد كنص
  for (let R = H + 1; R < aoa.length; R++) [1, 2, 5].forEach(c => { const a = X.utils.encode_cell({ r: R, c }); if (ws[a] && ws[a].v !== "") ws[a] = { t: "s", v: String(ws[a].v) }; });
  const last = NC - 1, mg = (r0, c0, r1, c1) => (ws["!merges"] = ws["!merges"] || []).push({ s: { r: r0, c: c0 }, e: { r: r1, c: c1 } });
  [0, 1, 2, 3, 8, 10, xs].forEach(R => mg(R, 0, R, last));
  [5, 6, 7].forEach(R => { mg(R, 0, R, 1); mg(R, 2, R, 3); mg(R, 6, R, 7); mg(R, 8, R, last); });
  const sg = aoa.length - 3; [sg, sg + 1, sg + 2].forEach(R => { mg(R, 0, R, 2); mg(R, 3, R, 4); mg(R, 5, R, 7); mg(R, 8, R, last); });
  const NAVY = "1F3A5F", LT = "E8EEF6", bd = (w = "thin", c = "9AA8B8") => ({ style: w, color: { rgb: c } });
  const B = { top: bd(), bottom: bd(), left: bd(), right: bd() }, F = "Tajawal";
  const st = (R, C, o) => { const a = X.utils.encode_cell({ r: R, c: C }); ws[a] = ws[a] || { t: "s", v: "" }; ws[a].s = o; };
  for (let C = 0; C <= last; C++) {
    st(0, C, { font: { name: F, sz: 12, bold: true, color: { rgb: "1C5596" } }, alignment: { horizontal: "center" } });
    st(1, C, { font: { name: F, sz: 18, bold: true, color: { rgb: NAVY } }, alignment: { horizontal: "center", vertical: "center" } });
    st(2, C, { font: { name: F, sz: 12, bold: true }, alignment: { horizontal: "center" }, border: { bottom: bd("medium", NAVY) } });
    st(3, C, { font: { name: F, sz: 10 }, alignment: { wrapText: true, vertical: "top", horizontal: "right", readingOrder: 2 }, border: { top: bd("medium", NAVY), bottom: bd("medium", NAVY), left: bd("medium", NAVY), right: bd("medium", NAVY) } });
    [5, 6, 7].forEach(R => st(R, C, { font: { name: F, sz: 10, bold: [0, 1, 4, 6, 7].includes(C) }, fill: [0, 1, 4, 6, 7].includes(C) ? { fgColor: { rgb: LT } } : undefined, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: B }));
    st(8, C, { font: { name: F, sz: 10 }, alignment: { wrapText: true, vertical: "top", horizontal: "right", readingOrder: 2 }, border: { top: bd("medium", NAVY), bottom: bd("medium", NAVY), left: bd("medium", NAVY), right: bd("medium", NAVY) } });
    st(10, C, { font: { name: F, sz: 12, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: NAVY } }, alignment: { horizontal: "right", vertical: "center", readingOrder: 2 } });
    st(H - 1, C, { font: { name: F, sz: 9, color: { rgb: "56707F" } }, fill: { fgColor: { rgb: LT } }, alignment: { horizontal: "center" }, border: B });
    st(H, C, { font: { name: F, sz: 10, bold: true, color: { rgb: NAVY } }, fill: { fgColor: { rgb: "D5E0EE" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: B });
    st(xs, C, { font: { name: F, sz: 11, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "B5651D" } }, alignment: { horizontal: "right", readingOrder: 2 } });
    [sg, sg + 1, sg + 2].forEach((R, k) => st(R, C, { font: { name: F, sz: 10, bold: k === 0 }, fill: k === 0 ? { fgColor: { rgb: LT } } : undefined, alignment: { horizontal: "center", vertical: "center" }, border: B }));
  }
  const qtyC0 = INV_HEAD.length, qtyC1 = qtyC0 + us.length - 1;
  const body = (R, end) => { for (let C = 0; C <= last; C++) st(R, C, { font: { name: F, sz: 10, bold: C === 0 }, alignment: { horizontal: C === 3 ? "left" : "center", vertical: "center", wrapText: C === last }, numFmt: C >= qtyC0 && C <= qtyC1 + (result ? 3 : 0) ? "#,##0.###" : undefined,
    fill: (C >= qtyC0 && C <= qtyC1) || C === 6 || C === 7 ? { fgColor: { rgb: "FFFDF2" } } : undefined, border: { top: bd("hair", "B8C4D0"), left: bd(), right: bd(), bottom: end ? bd("medium", NAVY) : bd("hair", "B8C4D0") } }); };
  blocks.forEach(([a, b]) => { for (let R = a; R <= b; R++) body(R, R === b); });
  for (let R = xs + 1; R <= xs + (cfg.extra || 0); R++) body(R, false);
  ws["!cols"] = [{ wch: 5 }, { wch: 8 }, { wch: 16 }, { wch: 40 }, { wch: 9 }, { wch: 8 }, { wch: 14 }, { wch: 13 }, ...us.map(() => ({ wch: 8 })), ...(result ? [{ wch: 13 }, { wch: 13 }, { wch: 11 }] : []), { wch: 28 }];
  ws["!rows"] = []; ws["!rows"][1] = { hpt: 30 }; ws["!rows"][3] = { hpt: 62 }; ws["!rows"][8] = { hpt: 15 * (cfg.steps.length + 1) }; ws["!rows"][H] = { hpt: 32 }; [5, 6, 7].forEach(R => ws["!rows"][R] = { hpt: 22 });
  const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  X.utils.book_append_sheet(wb, ws, `${r.store}-${result ? "نتيجة" : "جرد"}`.slice(0, 31));
  X.writeFile(wb, `${result ? "Count_Result" : "Count_Sheet"}_${r.no}.xlsx`); Store.log("export", "inv", r.no, result ? "result xlsx" : "sheet xlsx");
}

/* ---------- الاستيراد بعد التكملة ---------- */
async function invImport(file, target) {
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]], rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" });
    const hi = rows.findIndex(x => x.some(c => norm(c).startsWith(norm("كود الصنف"))) && x.some(c => norm(c).startsWith(norm("رقم الباتش"))));
    if (hi < 0) return toast(L("الملف ليس قائمة جرد من الموقع (لم يُعثر على عمودي «كود الصنف» و«رقم الباتش»)", "Not a count sheet from the site"), 6000);
    const head = rows[hi].map(c => String(c).split("\n")[0].trim()), codes = (rows[hi - 1] || []).map(c => String(c).trim());
    const ci = k => head.findIndex(h => norm(h) === norm(k));
    const cItem = ci("كود الصنف"), cName = ci("اسم الصنف"), cBat = ci("رقم الباتش"), cExp = ci("تاريخ الصلاحية"), cNote = ci("ملاحظات"), cSt = ci("كود المخزن");
    const cfg = invCfg();
    // أعمدة الوحدات: بالكود في السطر أعلى العناوين، أو بالاسم
    const uCols = head.map((h, i) => { const byC = codes[i] && cfg.units.find(u => String(u.code) === codes[i]); const byN = cfg.units.find(u => u.name === h); return (byC || byN) && i > cExp ? [i, (byC || byN).code] : null; }).filter(Boolean);
    // رقم الجرد من رأس الملف
    let no = ""; rows.slice(0, hi).forEach(x => x.forEach(c => { const m = String(c).match(/INV-\d+-\d{4}-\d+/); if (m && !no) no = m[0]; }));
    const r = target || Store.get("inv", no);
    if (!r) return toast(L("لم يُعثر على قائمة الجرد ", "Count list not found ") + (no || ""), 6000);
    if (r.status === "approved") return toast(L("المحضر معتمد ولا يمكن تعديله", "Approved — locked"), 5000);
    if (target && no && no !== r.no && !await ask(L(`الملف خاص بالجرد ${no} وليس ${r.no}. متابعة الاستيراد؟`, `File is for ${no}, not ${r.no}. Continue?`))) return;
    const fx = d => d instanceof Date ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : String(d ?? "").trim();
    const map = new Map(r.lines.map(ln => [String(ln.item), { ...ln, rows: [] }])), extra = []; let nRows = 0, stops = 0;
    for (let i = hi + 1; i < rows.length; i++) {
      const x = rows[i], it = String(x[cItem] ?? "").trim();
      if (String(x[0]).includes("رئيس لجنة")) break;
      if (!it) continue;
      const q = {}; uCols.forEach(([c, code]) => { const v = x[c]; if (v !== "" && v != null) q[code] = num(v); });
      const y = { batch: String(x[cBat] ?? "").trim(), exp: fx(x[cExp]), q, note: cNote >= 0 ? String(x[cNote] ?? "").trim() : "" };
      if (!y.batch && !y.exp && !Object.keys(q).length && !y.note) continue;
      let ln = map.get(it);
      if (!ln) {
        const p = Store.get("products", it), mt = Store.get("materials", it), base = { kind: p ? "fg" : "raw", item: it, name: (p || mt || {}).name || String(x[cName] || ""), unit: (p || mt || {}).unit || "", extra: true, rows: [] };
        ln = { ...base, ...invBaseUnit(base, cfg) }; if (!ln.uname && Object.keys(q).length) { const u0 = invU(cfg, Object.keys(q)[0]); ln.uname = u0.name; ln.ucode = u0.code; }
        ln.sys = p || mt ? invSys(ln) : 0; map.set(it, ln); extra.push(it);
      }
      ln.rows.push(y); nRows++;
    }
    r.lines = [...map.values()]; r.status = "counted"; r.imported_at = nowIso(); r.imported_by = me.full_name; (r.history = r.history || []).push({ st: "counted", at: nowIso(), by: me.full_name, note: file.name });
    await Store.put("inv", r); Store.log("import", "inv", r.no, `${nRows} rows, extra ${extra.length}`);
    toast(L(`✓ تم استيراد ${nRows} سطر${extra.length ? ` • ${extra.length} صنف إضافي` : ""}`, `✓ Imported ${nRows} rows${extra.length ? ` • ${extra.length} extra items` : ""}`), 5000);
    INV_SEL = r.id; go("reports", "inv"); route(true);
  } catch (e) { console.error(e); toast(L("تعذر قراءة الملف: ", "Cannot read file: ") + e.message, 6000); }
}

/* ---------- PDF / طباعة: صفحة A4 لكل مجموعة أصناف مع التوقيعات أسفل كل صفحة ---------- */
function invPages(r, result) {
  const cfg = invCfg(), calc = invCalc(r, cfg), us = r.units.map(c => invU(cfg, c)), s = S(), sn = invStoreName(r.store, cfg);
  const per = cfg.per_page || 16, items = calc.slice(), pages = [];
  for (let i = 0; i < Math.max(1, items.length); i += per) pages.push(items.slice(i, i + per));
  if (cfg.extra) pages.push(null); // صفحة الأصناف الإضافية
  const kind = L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1)), N = pages.length;
  const sig = `<table class="iv-sig"><tr>${[[L("رئيس لجنة الجرد", "Committee chair"), r.chair], [L("عضو اللجنة", "Member"), r.m1], [L("عضو اللجنة", "Member"), r.m2], [L("أمين المستودع", "Store keeper"), r.keeper]].map(x => `<th>${esc(x[0])}</th>`).join("")}</tr><tr>${[r.chair, r.m1, r.m2, r.keeper].map(x => `<td><div>${esc(x || "")}</div><small>${L("التوقيع", "Signature")}</small></td>`).join("")}</tr></table>`;
  const head = `<thead><tr><th rowspan="2">${L("م", "#")}</th><th rowspan="2">${L("كود الصنف", "Item code")}</th><th rowspan="2">${L("اسم الصنف", "Item name")}</th><th rowspan="2">${L("الوحدة", "Unit")}</th><th rowspan="2">${L("رقم الباتش", "Batch")}</th><th rowspan="2">${L("الصلاحية", "Expiry")}</th>${us.map(u => `<th class="uc">${esc(u.code)}</th>`).join("")}${result ? `<th rowspan="2">${L("الفعلي", "Counted")}</th><th rowspan="2">${L("الدفتري", "Book")}</th><th rowspan="2">${L("الفرق", "Var.")}</th>` : ""}<th rowspan="2">${L("ملاحظات", "Notes")}</th></tr><tr>${us.map(u => `<th>${esc(L(u.name, u.en || u.name))}</th>`).join("")}</tr></thead>`;
  let n = 0;
  return pages.map((pg, pi) => {
    let body = "";
    if (pg) pg.forEach(cl => {
      const rs = Math.max(r.rows || 2, (cl.rows || []).length); n++;
      for (let i = 0; i < rs; i++) {
        const x = (cl.rows || [])[i] || {};
        body += `<tr class="${i === rs - 1 ? "end" : ""}">${i === 0 ? `<td rowspan="${rs}" class="c"><b>${n}</b></td><td rowspan="${rs}" class="cd">${esc(cl.item)}</td><td rowspan="${rs}" class="nm">${esc(cl.name)}</td><td rowspan="${rs}" class="c">${esc(cl.uname)}<br><small>${esc(cl.ucode)}</small></td>` : ""}
          <td class="cd">${esc(x.batch || "")}</td><td class="c">${esc(x.exp || "")}</td>${us.map(u => `<td class="q">${x.q && x.q[u.code] != null && x.q[u.code] !== "" ? invQ(x.q[u.code]) : ""}</td>`).join("")}
          ${result ? (i === 0 ? `<td rowspan="${rs}" class="q"><b>${cl.counted == null ? "—" : fmt(cl.counted, 2)}</b></td><td rowspan="${rs}" class="q">${fmt(cl.sys, 2)}</td><td rowspan="${rs}" class="q ${cl.diff < -0.0005 ? "neg" : cl.diff > 0.0005 ? "pos" : ""}">${cl.diff == null ? "—" : fmt(cl.diff, 2)}</td>` : "") : ""}<td class="nt">${esc(x.note || "")}</td></tr>`;
      }
    });
    else for (let i = 0; i < cfg.extra; i++) body += `<tr class="end"><td class="c"><b>${++n}</b></td><td></td><td></td><td></td><td></td><td></td>${us.map(() => "<td></td>").join("")}${result ? "<td></td><td></td><td></td>" : ""}<td></td></tr>`;
    const first = pi === 0;
    const intro = first ? `<div class="iv-intro">${esc(`إنه في يوم ............ الموافق ${r.date}م، اجتمعت لجنة الجرد بحضور أمين المستودع لإجراء الجرد الفعلي لأصناف المستودع (${r.store}) — ${sn}، وحصرها وعدّها بوحدات العدّ المعتمدة وتسجيل أرقام الباتشات وتواريخ الصلاحية، تمهيداً لمطابقتها مع الأرصدة الدفترية بالنظام وإثبات الفروقات إن وُجدت.`)}</div>
      <table class="iv-info"><tr><th>${L("رقم الجرد", "Count no")}</th><td>${esc(r.no)}</td><th>${L("كود المخزن", "Store code")}</th><td>${esc(r.store)}</td><th>${L("نوع الجرد", "Type")}</th><td>${esc(kind)}</td></tr>
      <tr><th>${L("تاريخ الجرد", "Date")}</th><td>${esc(r.date)}</td><th>${L("إجمالي الأصناف", "Items")}</th><td>${r.lines.length}</td><th>${L("وقت البدء / الانتهاء", "Start / end")}</th><td>........ / ........</td></tr></table>
      <ol class="iv-steps">${cfg.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : "";
    return withDoc(() => docHtml(result ? L("محضر جرد المخزون الفعلي — النتيجة", "Physical stock count — result") : L("محضر جرد المخزون الفعلي", "Physical stock count minutes"),
      `<div class="iv">${intro}<div class="iv-band">${L("المستودع", "Store")} (${esc(r.store)}) — ${esc(sn)} <span>${pg ? "" : L("أصناف موجودة فعلياً وغير مدرجة بالكشف", "Items found but not listed")}</span></div>
      <div class="iv-meta">${L("عدد الأصناف", "Items")}: <b>${r.lines.length}</b> | ${L("أمين المستودع", "Keeper")}: ${esc(r.keeper || "........................")}</div>
      <table class="iv-t">${head}<tbody>${body}</tbody></table>${sig}</div>`, { no: r.no, sub: `${L("تاريخ الجرد", "Date")}: ${r.date} • ${L("صفحة", "Page")} ${pi + 1} ${L("من", "of")} ${N}` }).replace('<div class="doc"', `<div class="doc ivdoc${us.length + (result ? 3 : 0) > 8 ? " wide" : ""}" data-fit="1"`));
  });
}
async function invPdf(r, result) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const pages = invPages(r, result), cfg = invCfg(), land = r.units.length + (result ? 3 : 0) > 8;
  toast(L(`جارِ تجهيز PDF (${pages.length} صفحة)…`, `Preparing PDF (${pages.length} pages)…`), 8000);
  try {
    const PW = land ? 297 : 210, PH = land ? 210 : 297, M = 8;
    const blank = document.createElement("canvas"); blank.width = 10; blank.height = 10;
    const pdf = await html2pdf().set({ margin: 0, jsPDF: { unit: "mm", format: "a4", orientation: land ? "landscape" : "portrait", compress: true } }).from(blank, "canvas").toPdf().get("pdf");
    pdf.deletePage(1);
    for (let i = 0; i < pages.length; i++) {
      const cv = await docCanvas(pages[i], land);
      const w = PW - 2 * M, h = Math.min(PH - 2 * M, w * cv.height / cv.width), ww = h * cv.width / cv.height;
      pdf.addPage("a4", land ? "landscape" : "portrait");
      pdf.addImage(cv.toDataURL("image/jpeg", 0.95), "JPEG", M + (w - ww) / 2, M, ww, h);
    }
    download(pdf.output("blob"), `${result ? "Count_Minutes" : "Count_Sheet"}_${r.no}.pdf`); Store.log("export", "inv", r.no, "PDF");
  } catch (e) { console.error(e); toast(L("تعذر إنشاء PDF: ", "PDF failed: ") + e.message, 6000); }
}
