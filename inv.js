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
// وحدات الجرد الافتراضية للأصناف من المتكامل (صور أحمد 2026-12-29): كود الوحدة، و«عبوة 25 كجم» و«زجاجة» تُعدّ في عمود الحبة
const INV_CUNIT0 = {"111SOPJ": "31", "111URB": "31", "1130050": "31", "1131050": "25|عبوة 25 كجم", "113112819": "31", "11311281950": "31", "113112919": "31", "113121217": "31", "11312306": "31", "113132314": "31", "113143810": "31", "11314406": "31", "113151515": "31", "11315388": "31", "11316406": "31", "11318185": "31", "113181851": "31", "11318185125": "25|عبوة 25 كجم", "113201010": "31", "11320101050": "31", "113202015": "31", "11320201525": "31", "1132050": "25|عبوة 25 كجم", "11323230": "31", "113301010": "31", "121HUMICP": "20", "121MGS": "20", "121MPJ": "31", "121PAB": "31", "121SOPPJ": "31", "121UP": "31", "121UPS": "31", "12211076L": "25", "1230050L": "23", "1230050S": "15", "1230050ULTRA": "23", "1230060S": "23", "12305234S": "15", "12305234S20": "15", "12305234SEQ": "23", "1230850": "23", "1230850L": "15", "1230850L24": "23", "1230850L28": "15", "1230850LEQ": "23", "1230850MG17L": "15", "12310610LEQ": "23", "1231077L15": "25|زجاجة", "1231176L": "23", "1231176L15": "23", "123120016L": "23", "12312610S": "23", "123150025CAO": "15", "1231588L15": "23", "123200510L": "23", "123252518S": "15", "123252518S20": "15", "123252518SEQ": "23", "1232528L": "23", "1232528L24": "15", "1232528LEQ": "23", "1235753L": "15", "1235753L24": "15", "1235753L25": "15", "1235753LEQ": "23", "123755L15": "23", "123HL": "15", "1330050": "31", "13300951": "25|عبوة 25 كجم", "13305234": "31", "1331001054": "31", "1331050": "25|عبوة 25 كجم", "1331051": "25|عبوة 25 كجم", "133121236": "31", "133130342": "31", "133130343": "31", "13315133": "31", "133151530": "31", "13315233": "25|عبوة 25 كجم", "133153015": "31", "13317440": "31", "133202020": "31", "1334005": "31", "13340051": "25|عبوة 25 كجم", "133550153": "31", "133AM": "31", "111COLOR/GR": "31", "111DAPJ": "31", "111FB": "31", "111RO": "31", "1120050": "25", "112105025": "25", "112112819": "25", "112121217": "25", "112123006": "25", "11212300625": "25", "112143810": "25", "11214406": "25", "112151515": "25", "11215151525": "25", "112153808": "25", "112164006": "25", "11218185": "25", "1121818525": "25", "112201010": "25", "112202015": "25", "11220201525": "25", "1122050": "25", "1122323": "25", "1122323025": "25", "112SP": "25", "112SPJ": "25", "121AMA": "31", "121ANTIF": "31", "121AS": "31", "121BA": "31", "121BASIC DYE": "31", "121BLUE": "31", "121BWATER": "31", "121CA": "31", "121CE": "31", "121CNG": "31", "121CUS": "31", "121CUSM": "31", "121DE": "31", "121FE": "31", "121FES": "31", "121GREEN": "31", "121MAP": "31", "121ME": "31", "121MNS": "31", "121MNSM": "31", "121PH": "31", "121PNJ": "31", "121PNK": "31", "121SEP": "31", "121ZE": "31", "121ZNM": "31", "121ZNS": "31", "122 SHOPING": "11", "1220050S": "25", "1220060S": "25", "12205234S": "25", "12205234SEQ": "25", "1220850L": "25", "1220850LEQ": "25", "12210610LEQ": "25", "12212610S": "25", "12217440S": "25", "1221L": "25", "122200510L": "25", "122252518S": "25", "122252518SEQ": "25", "1222528L": "25", "1222528LEQ": "25", "1225753L": "25", "1225753LEQ": "25", "122HAP": "25", "122HUMIC": "25", "122L15": "25", "122LINER": "25", "122PALLET": "25", "122STROLLN": "28", "131ANTICAKE": "31", "1320050": "25", "13205234": "25", "1321050": "25", "1321051": "25", "132105510": "25", "13212610": "25", "132130342": "25", "132130343": "25", "13215132": "25", "13215133": "25", "132151530": "25", "13215233": "25", "132153015": "25", "13217440": "25", "132202015": "25", "132202020N": "25", "132281414": "25", "132301010": "25", "1324005": "25", "13240051": "25", "1325L": "25", "142": "15"};
// فروع المخصبات: الرياض (المصنع) بها مخزن 11 و 12، والباقي مخزن 11 (إنتاج تام) فقط
const INV_BR0 = [["1", ["11", "12"]], ["2", ["11"]], ["5", ["11"]], ["7", ["11"]], ["10", ["11"]], ["16", ["11"]]];
// أمناء المستودعات (من قائمة انحرافات الجرد) — قابلة للتعديل من الإعدادات
const INV_KEEP0 = { "1-11": "عقيل خان", "1-12": "عقيل خان", "2-11": "ابراهيم الشيمي", "5-11": "احمد علام", "7-11": "أسامة السبكي", "10-11": "عمرو النعناعي", "16-11": "عبدالهادي" };
const invKeeper = (cfg, br, st) => { const k = `${br}-${st}`, m = cfg.keeper || {}; return m[k] ?? (String(br) === invFactoryBr() && m[st] ? m[st] : INV_KEEP0[k] || ""); };
const invFactoryBr = () => String(S().branch_code || "1");
const invBrName = code => brNameOf(code) || code;
const INV_NAME = { "11": ["مستودع المنتج التام — المخصبات الزراعية", "Finished goods store — fertilizers"], "12": ["مستودع الخامات ومواد التعبئة — المخصبات الزراعية", "Raw & packing materials store — fertilizers"] };
const invQ = v => (+round(num(v), 3)).toLocaleString("en-US", { maximumFractionDigits: 3 });
const canInv = () => isAdmin() || can("i.count");
const canInvAp = () => isAdmin() || can("i.approve");
function invCfg() {
  const c = Store.get("inv", "cfg") || {};
  return { units: c.units && c.units.length ? c.units : INV_UNITS0.map(u => ({ code: u[0], name: u[1], en: u[2] })), st: { ...INV_ST0, ...(c.st || {}) }, rows: c.rows || 3, branches: c.branches && c.branches.length ? c.branches : INV_BR0.map(b => ({ code: b[0], stores: b[1] })), extra: c.extra ?? 10, per_page: c.per_page || 16,
    keeper: c.keeper || {}, chair: c.chair || "", m1: c.m1 || "", m2: c.m2 || "", steps: c.steps && c.steps.length ? c.steps : INV_STEPS0, cunit: { ...INV_CUNIT0, ...(c.cunit || {}) }, store_name: { ...(c.store_name || {}) } };
}
const invStoreName = (st, cfg, br) => { const base = (cfg || invCfg()).store_name[st] || L(...(INV_NAME[st] || ["مستودع " + st, "Store " + st])); return br && String(br) !== invFactoryBr() ? base.replace(/\s*—\s*المخصبات الزراعية$/, "") + ` — ${L("فرع", "Branch")} ${invBrName(br)}` : base; };
const invBrTitle = r => `${L("فرع", "Branch")} ${invBrName(r.branch || invFactoryBr())} — ${L("رقم", "No.")} (${r.branch || invFactoryBr()})`;
const invAll = () => Store.list("inv").filter(r => r.id !== "cfg" && !String(r.id).startsWith("var-")).sort((a, b) => brCmp(a.branch || "1", b.branch || "1") || String(a.store).localeCompare(String(b.store)) || String(b.at || "").localeCompare(String(a.at || "")));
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
// ترتيب الأصناف مثل المتكامل: ترتيب ظهورها في آخر ملف أرصدة مستورد من المتكامل، وإلا بالكود؛ وفي مخزن 12 أصناف «حبة» في النهاية
function invSortLines(lines, store) {
  const ord = new Map(Store.list("erp_bal").filter(e => String(e.store) === String(store) && e.ord != null).map(e => [String(e.item), num(e.ord)]));
  const pc = ln => String(store) !== String(S().store_fg || "11") && ln.uname === "حبة" ? 1 : 0;
  return lines.map((ln, i) => [ln, i]).sort(([a, i], [b, j]) => (a.extra ? 1 : 0) - (b.extra ? 1 : 0) || pc(a) - pc(b) || (ord.get(String(a.item)) ?? 1e9) - (ord.get(String(b.item)) ?? 1e9) || String(a.item).localeCompare(String(b.item), "en", { numeric: false }) || i - j).map(x => x[0]);
}
const invSec = ln => { if (ln.kind === "fg") { const p = Store.get("products", ln.item); return String((p && p.grp) || ln.grp || "").toUpperCase(); } const t = ln.typ || (Store.get("materials", ln.item) || {}).typ; return t === "pack" ? "PACKING" : t === "raw" ? "RAW MATERIAL" : String(t || "").toUpperCase(); };
// وحدة الجرد الافتراضية للصنف (من ملف الوحدات الافتراضية في المتكامل) — يُعدّ بها الصنف ويُميَّز عمودها في القائمة
const invCU = (ln, cfg) => { cfg = cfg || invCfg(); const c = cfg.cunit[String(ln.item)]; if (!c) return null; const [code, lbl] = String(c).split("|"); const u = invU(cfg, code); return lbl ? { ...u, name: lbl, en: lbl === "زجاجة" ? "Bottle" : /عبوة/.test(lbl) ? "25 kg bag" : u.en } : u; };
const invUnitLine = (ln, cfg) => { const cu = invCU(ln, cfg); return `الوحدة: ${ln.uname || "—"}${ln.ucode ? ` (${ln.ucode})` : ""} • ${invSec(ln) || "—"}${cu ? ` • الجرد بـ: ${cu.name} (${cu.code})` : ""}`; };
// استيراد الوحدات الافتراضية: ملف فيه كود الصنف ووحدته (اسم الوحدة أو كودها)
async function invCunitImport() {
  const f = await pickFile(".xlsx,.xls,.csv,.txt"); if (!f) return;
  try {
    const rows = await readErpTable(f), cfg = invCfg(), map = {}, bad = new Set();
    const known = new Set([...Store.list("products").map(p => String(p.code)), ...Store.list("materials").map(m => String(m.code))]);
    const uOf = v => { const t = String(v ?? "").trim(); if (!t) return null; const n = arNorm(t); return cfg.units.find(u => String(u.code) === t || arNorm(u.name) === n || String(u.en || "").toLowerCase() === t.toLowerCase()) || null; };
    rows.forEach(r => { const cells = r.map(x => String(x ?? "").trim()); const ci = cells.findIndex(x => known.has(x)); if (ci < 0) return; let u = null; for (let k = 0; k < cells.length && !u; k++) if (k !== ci) u = uOf(cells[k]); if (u) map[cells[ci]] = String(u.code); else bad.add(cells[ci]); });
    const n = Object.keys(map).length; if (!n) throw new Error(L("لم أجد أكواد أصناف معروفة مع وحداتها في الملف", "No known item codes with units found"));
    const rec = { ...(Store.get("inv", "cfg") || {}), id: "cfg", cunit: { ...cfg.cunit, ...map } };
    await Store.put("inv", rec); Store.log("update", "inv", "cfg", `count units ${n}`);
    toast(L(`✓ تم حفظ وحدة الجرد لـ ${n} صنف`, `✓ Count unit saved for ${n} items`) + (bad.size ? L(` — ${bad.size} صنف بوحدة غير معروفة`, ` — ${bad.size} unknown units`) : ""), 7000); closeDlg(); route(true);
  } catch (e) { toast("⚠ " + (e.message || e), 7000); }
}
function invItems(store, cfg) {
  if (String(store) === String(S().store_fg || "11")) return productsSorted().filter(p => p.active !== false && String(p.store || S().store_fg) === String(store)).map(p => ({ kind: "fg", item: p.code, name: p.name, add_code: p.add_code || addCodeOf(p.code), unit: p.unit, pack: p.pack, grp: p.grp }));
  return Store.list("materials").filter(m => m.active !== false && String(m.store || S().store_raw) === String(store)).sort((a, b) => String(a.typ).localeCompare(String(b.typ)) || String(a.code).localeCompare(String(b.code))).map(m => ({ kind: "raw", item: m.code, name: m.name, add_code: addCodeOf(m.code), unit: m.unit, typ: m.typ }));
}
async function invCreate(o) {
  const cfg = invCfg(), yr = String(o.fy || o.date || today()).slice(0, 4), br = String(o.branch || invFactoryBr());
  // الرقم التالي = أكبر رقم موجود + 1 (بعد حذف قوائم خاطئة يُعاد استخدام أرقامها للقوائم الصحيحة)
  const pre = `INV-${br}-${o.store}-${yr}-`; let n = Store.list("inv").filter(x => String(x.id).startsWith(pre)).reduce((a, x) => Math.max(a, +String(x.id).slice(pre.length) || 0), 0) + 1;
  while (Store.get("inv", pre + String(n).padStart(2, "0"))) n++;
  const no = pre + String(n).padStart(2, "0");
  // الرصيد الدفتري متاح في الموقع لمخازن المصنع (فرع الرياض) فقط
  const book = br === invFactoryBr();
  const lines = invSortLines(invItems(o.store, cfg).map(it => { const b = invBaseUnit(it, cfg), ln = { ...it, ...b, rows: [] }; ln.sys = book ? invSys(ln) : null; return ln; }), o.store);
  const r = { id: no, no, seq: n, branch: br, branch_name: invBrName(br), store: String(o.store), date: o.date || "", kind: o.kind || "year", fy: o.fy || yr, status: "draft", rows: cfg.rows, book, units: (cfg.st[o.store] || INV_ST0[o.store] || INV_ST0["12"]).slice(),
    keeper: o.keeper ?? invKeeper(cfg, br, o.store), chair: o.chair ?? cfg.chair, m1: o.m1 ?? cfg.m1, m2: o.m2 ?? cfg.m2, notes: o.notes || "", lines, created_by: me.email, created_by_name: me.full_name, at: nowIso(), history: [{ st: "draft", at: nowIso(), by: me.full_name }] };
  await Store.put("inv", r); Store.log("create", "inv", no, `${lines.length} items`); return r;
}
// إجمالي المعدود بالوحدة الأساسية لكل صنف + الفرق
function invCalc(r, cfg) {
  cfg = cfg || invCfg();
  return invSortLines(r.lines, r.store).map(ln => {
    let tot = 0, bad = false, any = false; const byU = {};
    (ln.rows || []).forEach(x => Object.entries(x.q || {}).forEach(([c, v]) => { if (v === "" || v == null) return; any = true; v = num(v); byU[c] = (byU[c] || 0) + v; const b = invToBase(ln, c, v, cfg); if (b == null) bad = true; else tot += b; }));
    const counted = any ? round(tot, 3) : null, sys = ln.sys == null || ln.sys === "" ? null : num(ln.sys);
    return { ...ln, sys, byU, counted, nconv: bad, diff: counted == null || sys == null ? null : round(counted - sys, 3), batches: (ln.rows || []).filter(x => x.batch).length };
  });
}
const invStLbl = s => ({ draft: [L("قائمة جرد — لم تُستورد النتائج", "List — not counted"), "gray"], counted: [L("تم الجرد — بانتظار الاعتماد", "Counted — pending approval"), "amber"], approved: [L("محضر معتمد", "Approved"), "green"] }[s] || [s, "gray"]);

/* ---------- الشاشة ---------- */
let INV_SEL = null, INV_FB = "";
let INV_CHK = new Set();
VIEW_FN["reports/inv"] = (m) => {
  const cfg = invCfg(), all = invAll();
  if (INV_SEL === "__var") return invVarView(m);
  if (INV_SEL && Store.get("inv", INV_SEL)) return invView(m, Store.get("inv", INV_SEL));
  INV_SEL = null;
  const brs = cfg.branches;
  m.innerHTML = `<div class="card"><h2>📋 ${L("قوائم ومحاضر الجرد — المخصبات الزراعية", "Stock count lists & minutes — fertilizers")}
      <span class="act">${canInv() ? `<button class="btn sm" id="ivNew">➕ ${L("إنشاء قوائم جرد", "New count lists")}</button><button class="btn sm ghost" id="ivImp">📥 ${L("استيراد ملف جرد مكتمل", "Import filled count file")}</button><button class="btn sm ghost" id="ivCfg">⚙️ ${L("إعدادات الجرد", "Count settings")}</button>` : ""}
      ${can("x.export") ? `<button class="btn sm ghost" id="ivAX">📗 ${L("تصدير كل القوائم Excel", "Export all Excel")}</button><button class="btn sm ghost" id="ivAP">📕 ${L("تصدير كل القوائم PDF", "Export all PDF")}</button><button class="btn sm" id="ivVar">📊 ${L("قائمة انحرافات الجرد", "Count variance report")}</button>` : ""}</span></h2>
    <p class="note">${L("تُنشأ القوائم لفرع محدد أو لكل فروع المخصبات مرة واحدة: الرياض (المصنع) مخزن 11 و 12، وباقي الفروع مخزن 11 (إنتاج تام) فقط. لكل صنف 3 أسطر لرقم الباتش وتاريخ الصلاحية والكمية في عمود الوحدة بكود المتكامل. صدّر القائمة Excel أو PDF للجنة، ثم استورد ملف Excel بعد تكملته.", "Create lists for one branch or all fertilizer branches at once: Riyadh (factory) stores 11 & 12, other branches store 11 only. Export to Excel/PDF for the committee, then import the filled Excel.")}</p>
    <div class="kpis">${brs.map((b, i) => { const l = all.filter(r => (r.branch || invFactoryBr()) === b.code); return `<div class="kpi k${(i % 5) + 1}" data-fb="${esc(b.code)}" style="cursor:pointer;${INV_FB === b.code ? "outline:2px solid var(--turq,#18a2a2)" : ""}"><div class="l">${esc(b.code)} • ${esc(invBrName(b.code))}</div><div class="v">${l.length} <small>${L("قائمة", "lists")}</small></div><div class="l">${L("مخزن", "Store")} ${esc(b.stores.join(" + "))}</div></div>`; }).join("")}</div>
    <div class="toolbar mt">${canInv() || can("x.export") ? `<label class="chk"><input type="checkbox" id="ivAll"> ${L("تحديد الكل", "Select all")}</label><span class="note" id="ivN"></span>${can("x.export") ? `<button class="btn sm ghost sel" id="ivSX" disabled>📗 ${L("Excel للمحدد", "Excel selected")}</button><button class="btn sm ghost sel" id="ivSP" disabled>📕 ${L("PDF للمحدد", "PDF selected")}</button>` : ""}${canInv() ? `<button class="btn sm red sel" id="ivDelS" disabled>🗑️ ${L("حذف المحدد", "Delete selected")}</button>` : ""}` : ""}<select id="ivFB"><option value="">${L("كل الفروع", "All branches")}</option>${brs.map(b => `<option value="${esc(b.code)}" ${INV_FB === b.code ? "selected" : ""}>${esc(b.code)} • ${esc(invBrName(b.code))}</option>`).join("")}</select></div>
    <div id="ivList"></div></div>`;
  const vis = all.filter(r => !INV_FB || (r.branch || invFactoryBr()) === INV_FB), delOk = r => canInv() && (r.status === "draft" || isAdmin());
  const selOn = canInv() || can("x.export");
  INV_CHK = new Set([...INV_CHK].filter(id => vis.some(r => r.id === id)));
  mountTable($("ivList"), [...(selOn ? [{ k: "sel", t: "✓", c: 1, f: r => `<input type="checkbox" class="ivChk" data-id="${esc(r.id)}" ${INV_CHK.has(r.id) ? "checked" : ""}>` }] : []), { k: "no", t: L("رقم الجرد", "Count no"), f: r => `<b>${esc(r.no)}</b>` }, { k: "branch", t: L("الفرع", "Branch"), f: r => `${esc(r.branch || invFactoryBr())} • ${esc(invBrName(r.branch || invFactoryBr()))}` }, { k: "store", t: L("المخزن", "Store"), c: 1 }, { k: "date", t: L("تاريخ الجرد", "Date"), f: r => esc(r.date || L("— تكتبه اللجنة", "— by committee")) },
    { k: "kind", t: L("نوع الجرد", "Type"), f: r => esc(L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1))) }, { k: "n", t: L("الأصناف", "Items"), n: 1, d: 0, f: r => r.lines.length },
    { k: "status", t: L("الحالة", "Status"), f: r => { const s = invStLbl(r.status); return `<span class="tag ${s[1]}">${esc(s[0])}</span>`; } }, { k: "by", t: L("بواسطة", "By"), f: r => esc(r.created_by_name || "") }], vis,
    { click: r => { INV_SEL = r.id; route(true); }, empty: L("لا توجد قوائم جرد بعد — اضغط «إنشاء قوائم جرد»", "No count lists yet") });
  $("ivFB").onchange = () => { INV_FB = $("ivFB").value; route(true); };
  $$("[data-fb]", m).forEach(k => k.onclick = () => { INV_FB = INV_FB === k.dataset.fb ? "" : k.dataset.fb; route(true); });
  const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
  on("ivAX", () => invExportAll("xlsx")); on("ivAP", () => invExportAll("pdf")); on("ivVar", () => { INV_SEL = "__var"; route(true); });
  // تحديد أكثر من قائمة: تصدير/طباعة المحدد فقط أو حذفه مرة واحدة (الحذف للقوائم التي لم تُستورد نتائجها؛ المدير يحذف أي قائمة)
  if (selOn) {
    const paint = () => { $("ivN").textContent = INV_CHK.size ? L(`المحدد: ${INV_CHK.size}`, `Selected: ${INV_CHK.size}`) : ""; $$(".sel", m).forEach(b => b.disabled = !INV_CHK.size); $("ivAll").checked = vis.length > 0 && vis.every(r => INV_CHK.has(r.id)); };
    $$(".ivChk", m).forEach(c => c.onchange = () => { c.checked ? INV_CHK.add(c.dataset.id) : INV_CHK.delete(c.dataset.id); paint(); });
    $("ivAll").onchange = () => { vis.forEach(r => $("ivAll").checked ? INV_CHK.add(r.id) : INV_CHK.delete(r.id)); $$(".ivChk", m).forEach(c => c.checked = INV_CHK.has(c.dataset.id)); paint(); };
    on("ivSX", () => invExportAll("xlsx", [...INV_CHK])); on("ivSP", () => invExportAll("pdf", [...INV_CHK]));
    paint();
  }
  if (!canInv()) return;
  $("ivDelS").onclick = async () => {
    const sel = [...INV_CHK].map(id => Store.get("inv", id)).filter(Boolean), ids = sel.filter(delOk).map(r => r.id), skip = sel.filter(r => !delOk(r)).map(r => r.no), nos = ids.map(id => (Store.get("inv", id) || {}).no).filter(Boolean);
    if (!ids.length) return toast(L("القوائم المحددة مستورد نتائجها — لا تُحذف إلا من المدير", "Selected lists have results — only an admin can delete them"), 6000);
    if (!await ask(L(`حذف ${ids.length} قائمة جرد؟\n${nos.join("، ")}${skip.length ? `\n\nلن تُحذف (مستورد نتائجها): ${skip.join("، ")}` : ""}\n\nلا يمكن التراجع عن الحذف.`, `Delete ${ids.length} count lists?`))) return;
    await Store.delMany("inv", ids); Store.log("delete", "inv", nos.join(", ").slice(0, 200), `${ids.length}`); INV_CHK = new Set();
    toast(L(`✓ تم حذف ${ids.length} قائمة`, `✓ Deleted ${ids.length} lists`)); route(true);
  };
  $("ivNew").onclick = () => invNewDlg();
  $("ivCfg").onclick = () => invCfgDlg();
  $("ivImp").onclick = async () => { const f = await pickFile(".xlsx,.xls"); if (f) invImport(f); };
};
function invNewDlg() {
  const cfg = invCfg();
  const b = openDlg(L("إنشاء قوائم جرد", "New stock count lists"), `<div class="form f2">
    <div class="full"><label>${L("الفرع", "Branch")}</label><select id="inB"><option value="*">${L("كل فروع المخصبات", "All fertilizer branches")} (${cfg.branches.map(x => invBrName(x.code)).join("، ")})</option>${cfg.branches.map(x => `<option value="${esc(x.code)}">${esc(x.code)} • ${esc(invBrName(x.code))} — ${L("مخزن", "store")} ${esc(x.stores.join(" + "))}</option>`).join("")}</select></div>
    <div><label>${L("المخزن", "Store")}</label><select id="inS"></select></div>
    <div><label>${L("نوع الجرد", "Type")}</label><select id="inK">${INV_KIND.map(k => `<option value="${k[0]}">${esc(L(k[1], k[2]))}</option>`).join("")}</select></div>
    <div><label>${L("السنة المالية", "Fiscal year")}</label><input id="inY" value="${today().slice(0, 4)}" class="ltr"></div>
    <div><label>${L("تاريخ الجرد", "Count date")} <small class="muted">${L("(اتركه فارغاً لتكتبه اللجنة)", "(leave blank for the committee)")}</small></label><input id="inD" type="date" value=""></div>
    <div><label>${L("أمين المستودع", "Store keeper")}</label><input id="inKp" value=""></div>
    <div><label>${L("رئيس لجنة الجرد", "Committee chair")}</label><input id="inC" value="${esc(cfg.chair)}"></div>
    <div><label>${L("عضو اللجنة", "Member")}</label><input id="inM1" value="${esc(cfg.m1)}"></div><div><label>${L("عضو اللجنة", "Member")}</label><input id="inM2" value="${esc(cfg.m2)}"></div>
    </div><div class="sum mt" id="inInfo"></div><div class="toolbar mt"><button class="btn" id="inGo">✓ ${L("إنشاء القوائم", "Create")}</button></div>`);
  const plan = () => { const bv = $("inB").value, sv = $("inS").value; const brs = bv === "*" ? cfg.branches : cfg.branches.filter(x => x.code === bv); const out = []; brs.forEach(x => x.stores.forEach(st => { if (sv === "*" || sv === st) out.push([x.code, st]); })); return out; };
  const fillS = () => { const bv = $("inB").value, sts = bv === "*" ? [...new Set(cfg.branches.flatMap(x => x.stores))] : (cfg.branches.find(x => x.code === bv) || { stores: ["11"] }).stores;
    $("inS").innerHTML = (sts.length > 1 ? `<option value="*">${L("كل مخازن الفرع", "All stores")} (${sts.join(" + ")})</option>` : "") + sts.map(st => `<option value="${st}">${st} • ${esc(invStoreName(st, cfg))}</option>`).join(""); };
  const info = () => { const pl = plan(), one = pl.length === 1; $("inKp").disabled = !one; if (one) $("inKp").value = invKeeper(cfg, pl[0][0], pl[0][1]); else $("inKp").value = L("حسب الإعدادات لكل فرع", "per branch settings");
    $("inInfo").innerHTML = `${L("سيتم إنشاء", "Will create")} <b>${pl.length}</b> ${L("قائمة", "lists")}: ${pl.map(x => `${esc(invBrName(x[0]))} (${x[1]}) — ${invItems(x[1], cfg).length} ${L("صنف", "items")}`).join(" • ")}<br>${cfg.rows} ${L("أسطر لكل صنف", "rows per item")} • ${L("الرصيد الدفتري للمقارنة متاح لمخازن المصنع (فرع", "Book balance for comparison: factory stores only (branch")} ${esc(invBrName(invFactoryBr()))}) ${L("فقط", "")}`; };
  $("inB").onchange = () => { fillS(); info(); }; $("inS").onchange = info; fillS(); info();
  $("inGo").onclick = async () => {
    const pl = plan(); if (!pl.length) return toast(L("لا توجد مخازن", "No stores"));
    const made = [];
    for (const [br, st] of pl) made.push(await invCreate({ branch: br, store: st, date: $("inD").value || "", kind: $("inK").value, fy: $("inY").value.trim(), keeper: pl.length === 1 ? $("inKp").value.trim() : undefined, chair: $("inC").value.trim(), m1: $("inM1").value.trim(), m2: $("inM2").value.trim() }));
    closeDlg(); toast(L(`✓ تم إنشاء ${made.length} قائمة`, `✓ Created ${made.length} lists`), 4000); if (made.length === 1) INV_SEL = made[0].id; else INV_FB = pl.length && new Set(pl.map(x => x[0])).size === 1 ? pl[0][0] : ""; route(true);
  };
}
function invCfgDlg() {
  const cfg = invCfg();
  const b = openDlg(L("إعدادات قوائم الجرد", "Stock count settings"), `
    <h3>${L("وحدات القياس وأكوادها في المتكامل", "Units and their ERP codes")}</h3>
    <table class="tbl"><thead><tr><th>${L("كود الوحدة", "Unit code")}</th><th>${L("الاسم", "Name")}</th><th>English</th><th>${L("مخزن 11", "Store 11")}</th><th>${L("مخزن 12", "Store 12")}</th><th></th></tr></thead><tbody id="icU">${cfg.units.map(u => invCfgRow(u, cfg)).join("")}</tbody></table>
    <button class="btn xs ghost mt" id="icAdd">➕ ${L("إضافة وحدة", "Add unit")}</button>
    <h3 class="mt">${L("فروع المخصبات ومخازنها", "Fertilizer branches & stores")}</h3>
    <table class="tbl"><thead><tr><th>${L("الفرع", "Branch")}</th><th>${L("مخزن 11", "Store 11")}</th><th>${L("أمين مستودع 11", "Keeper 11")}</th><th>${L("مخزن 12", "Store 12")}</th><th>${L("أمين مستودع 12", "Keeper 12")}</th></tr></thead><tbody id="icB">${branchesSorted().concat(BR_DEFAULT.filter(x => !Store.get("branches", x[0])).map(x => ({ code: x[0], name: x[1] }))).map(b => { const x = cfg.branches.find(y => y.code === String(b.code)); return `<tr data-b="${esc(b.code)}"><td>${esc(b.code)} • ${esc(b.name)}</td><td class="c"><input type="checkbox" data-s="11" ${x && x.stores.includes("11") ? "checked" : ""}></td><td><input data-kp="11" value="${esc(invKeeper(cfg, b.code, "11"))}"></td><td class="c"><input type="checkbox" data-s="12" ${x && x.stores.includes("12") ? "checked" : ""}></td><td><input data-kp="12" value="${esc(invKeeper(cfg, b.code, "12"))}"></td></tr>`; }).join("")}</tbody></table>
    <div class="form f3 mt">
      <div><label>${L("أسطر الباتش لكل صنف", "Batch rows per item")}</label><input id="icR" type="number" min="1" max="8" value="${cfg.rows}"></div>
      <div><label>${L("أسطر الأصناف الإضافية بنهاية الكشف", "Extra rows at the end")}</label><input id="icX" type="number" min="0" max="50" value="${cfg.extra}"></div>
      <div><label>${L("أصناف في صفحة PDF", "Items per PDF page")}</label><input id="icP" type="number" min="6" max="30" value="${cfg.per_page}"></div>
      <div><label>${L("اسم مخزن 11", "Store 11 name")}</label><input id="icN11" value="${esc(invStoreName("11", cfg))}"></div>
      <div><label>${L("اسم مخزن 12", "Store 12 name")}</label><input id="icN12" value="${esc(invStoreName("12", cfg))}"></div><div></div>
      <div><label>${L("رئيس لجنة الجرد", "Committee chair")}</label><input id="icC" value="${esc(cfg.chair)}"></div>
      <div><label>${L("عضو اللجنة", "Member")}</label><input id="icM1" value="${esc(cfg.m1)}"></div><div><label>${L("عضو اللجنة", "Member")}</label><input id="icM2" value="${esc(cfg.m2)}"></div>
    </div>
    <label class="mt">${L("إجراءات وتعليمات الجرد (سطر لكل بند)", "Count instructions (one per line)")}</label><textarea id="icS" rows="8">${esc(cfg.steps.join("\n"))}</textarea>
    <h3 class="mt">${L("وحدة الجرد الافتراضية لكل صنف", "Default count unit per item")}</h3>
    <p class="note">${L("ارفع ملف الوحدات الافتراضية للأصناف من المتكامل (كود الصنف + الوحدة باسمها أو كودها). تظهر وحدة الجرد أسفل اسم الصنف ويُميَّز عمودها باللون الأصفر في قوائم الجرد.", "Upload the ERP default units file (item code + unit name or code). The count unit shows under the item name and its column is highlighted.")} ${L("المسجل حالياً", "Saved")}: <b>${Object.keys(cfg.cunit).length}</b> ${L("صنف", "items")}</p>
    <div class="row"><button class="btn sm ghost" id="icCU">📤 ${L("استيراد الوحدات الافتراضية", "Import default units")}</button></div>
    <div class="toolbar mt"><button class="btn" id="icSave">💾 ${L("حفظ", "Save")}</button></div>`, "wide");
  $("icCU").onclick = () => invCunitImport();
  $("icAdd").onclick = () => $("icU").insertAdjacentHTML("beforeend", invCfgRow({ code: "", name: "", en: "" }, cfg));
  b.onclick = e => { const x = e.target.closest("[data-rmu]"); if (x) x.closest("tr").remove(); };
  $("icSave").onclick = async () => {
    const units = [], st = { "11": [], "12": [] };
    $$("#icU tr").forEach(tr => { const g = k => tr.querySelector(`[data-k="${k}"]`); const u = { code: g("code").value.trim(), name: g("name").value.trim(), en: g("en").value.trim() }; if (!u.name) return; units.push(u); if (g("s11").checked) st["11"].push(u.code); if (g("s12").checked) st["12"].push(u.code); });
    await Store.put("inv", { id: "cfg", cunit: invCfg().cunit, units, st, rows: Math.max(1, +$("icR").value || 3), branches: $$("#icB tr").map(tr => ({ code: tr.dataset.b, stores: ["11", "12"].filter(k => tr.querySelector(`[data-s="${k}"]`).checked) })).filter(x => x.stores.length).sort((a, b) => brCmp(a.code, b.code)), extra: Math.max(0, +$("icX").value || 0), per_page: Math.max(6, +$("icP").value || 16), keeper: Object.fromEntries($$("#icB tr").flatMap(tr => ["11", "12"].map(k => [`${tr.dataset.b}-${k}`, tr.querySelector(`[data-kp="${k}"]`).value.trim()]))),
      chair: $("icC").value.trim(), m1: $("icM1").value.trim(), m2: $("icM2").value.trim(), steps: $("icS").value.split("\n").map(s => s.trim()).filter(Boolean), store_name: { "11": $("icN11").value.trim(), "12": $("icN12").value.trim() } });
    closeDlg(); toast(L("✓ تم الحفظ", "✓ Saved")); route(true);
  };
}
const invCfgRow = (u, cfg) => `<tr><td><input data-k="code" class="ltr" style="width:70px" value="${esc(u.code)}"></td><td><input data-k="name" value="${esc(u.name)}"></td><td><input data-k="en" class="ltr" value="${esc(u.en || "")}"></td>
  <td class="c"><input type="checkbox" data-k="s11" ${(cfg.st["11"] || []).includes(u.code) ? "checked" : ""}></td><td class="c"><input type="checkbox" data-k="s12" ${(cfg.st["12"] || []).includes(u.code) ? "checked" : ""}></td><td><button class="btn xs red" data-rmu="1">✕</button></td></tr>`;

function invView(m, r) {
  const cfg = invCfg(), calc = invCalc(r, cfg), s = invStLbl(r.status), counted = r.status !== "draft";
  const nBat = calc.reduce((a, x) => a + x.batches, 0), nDiff = calc.filter(x => x.diff != null && Math.abs(x.diff) > 0.0005).length, nMiss = calc.filter(x => x.counted == null).length, nConv = calc.filter(x => x.nconv).length;
  m.innerHTML = `<div class="card"><h2><button class="btn xs ghost" id="ivBack">→ ${L("القوائم", "Lists")}</button> 📋 ${esc(r.no)} • ${esc(invBrTitle(r))} • ${L("مخزن", "Store")} ${esc(r.store)} — ${esc(invStoreName(r.store, cfg, r.branch))} <span class="tag ${s[1]}">${esc(s[0])}</span>
    <span class="act">${can("x.export") ? `<button class="btn sm ghost" id="ivX">📗 ${L("قائمة الجرد Excel", "Count sheet Excel")}</button><button class="btn sm ghost" id="ivP">📕 ${L("قائمة الجرد PDF", "Count sheet PDF")}</button>${counted ? `<button class="btn sm ghost" id="ivRX">📗 ${L("نتيجة الجرد Excel", "Result Excel")}</button><button class="btn sm ghost" id="ivRP">📕 ${L("محضر الجرد PDF", "Minutes PDF")}</button>` : ""}` : ""}
      ${canInv() && r.status !== "approved" ? `<button class="btn sm" id="ivI">📥 ${L("استيراد الملف بعد التكملة", "Import filled file")}</button><button class="btn sm ghost" id="ivSys">🔄 ${L("تحديث الرصيد الدفتري", "Refresh book balance")}</button>` : ""}
      ${canInvAp() && r.status === "counted" ? `<button class="btn sm green" id="ivA">✓ ${L("اعتماد المحضر", "Approve minutes")}</button>` : ""}
      ${canInv() && r.status === "draft" ? `<button class="btn sm red ghost" id="ivD">🗑</button>` : ""}</span></h2>
    <div class="kpis"><div class="kpi k4"><div class="l">${L("تاريخ الجرد", "Date")}</div><div class="v" style="font-size:18px">${esc(r.date || "—")}</div><div class="l">${esc(L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1)))}</div></div>
      <div class="kpi k1"><div class="l">${L("الأصناف", "Items")}</div><div class="v">${r.lines.length}</div></div><div class="kpi k2"><div class="l">${L("أسطر الباتشات المسجلة", "Batch rows")}</div><div class="v">${nBat}</div></div>
      <div class="kpi k5"><div class="l">${L("أصناف بها فرق", "Items with variance")}</div><div class="v">${counted ? nDiff : "—"}</div></div><div class="kpi k3"><div class="l">${L("لم تُجرد", "Not counted")}</div><div class="v">${counted ? nMiss : "—"}</div></div></div>
    ${r.book === false ? `<div class="sum">ℹ️ ${L("لا يوجد رصيد دفتري لهذا الفرع في الموقع (الأرصدة المسجلة لمخازن المصنع فقط)، فيظهر الفعلي المعدود بدون فروقات. مبالغ الانحراف تُدخل يدوياً في «قائمة انحرافات الجرد».", "No book balance for this branch; variance amounts are entered manually in the variance report.")}</div>` : r.book_src ? `<div class="sum">📥 ${L("الرصيد الدفتري مستورد من المتكامل", "Book balance imported from ERP")} • ${dt(r.book_at)} • ${esc(r.book_file || "")}</div>` : ""}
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
      { k: "sys", t: L("الرصيد الدفتري", "Book"), n: 1, d: 2, f: x => x.sys == null ? "—" : fmt(x.sys, 2) }, { k: "counted", t: L("الفعلي", "Counted"), n: 1, d: 2, f: x => x.counted == null ? "—" : fmt(x.counted, 2) + (x.nconv ? " ⚠" : "") },
      { k: "diff", t: L("الفرق", "Variance"), n: 1, d: 2, f: x => x.diff == null ? "—" : `<b style="color:${x.diff < -0.0005 ? "var(--red)" : x.diff > 0.0005 ? "var(--green,#1a7f4b)" : "inherit"}">${fmt(x.diff, 2)}</b>` }], rows,
      { rowCls: x => x.diff != null && Math.abs(x.diff) > 0.0005 ? "bad" : "" });
  };
  $("ivQ").oninput = debounce(draw, 150); $("ivF").onchange = draw; draw();
  $("ivBack").onclick = () => { INV_SEL = null; route(true); };
  const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
  on("ivX", () => invXlsx(r, false)); on("ivRX", () => invXlsx(r, true));
  on("ivP", () => invPdf(r, false)); on("ivRP", () => invPdf(r, true));
  on("ivI", async () => { const f = await pickFile(".xlsx,.xls"); if (f) invImport(f, r); });
  on("ivSys", async () => { if (r.book === false) return toast(L("لا يوجد رصيد دفتري لهذا الفرع في الموقع", "No book balance for this branch"), 4000); r.lines.forEach(ln => ln.sys = invSys(ln)); r.sys_at = nowIso(); await Store.put("inv", r); toast(L("✓ تم تحديث الرصيد الدفتري", "✓ Book balance refreshed")); route(true); });
  on("ivA", async () => { if (!await ask(L("اعتماد محضر الجرد؟ لن يمكن تعديله بعد ذلك.", "Approve the minutes? It will be locked."))) return; r.status = "approved"; r.approved_by = me.full_name; r.approved_email = me.email; r.approved_at = nowIso(); (r.history = r.history || []).push({ st: "approved", at: nowIso(), by: me.full_name }); await Store.put("inv", r); Store.log("approve", "inv", r.no, ""); route(true); });
  on("ivD", async () => { if (!await ask(L("حذف قائمة الجرد؟", "Delete this list?"))) return; await Store.del("inv", r.id); Store.log("delete", "inv", r.no, ""); INV_SEL = null; route(true); });
}

/* ---------- Excel (منسق) ---------- */
const INV_HEAD = ["م\n#", "كود الصنف\nItem code", "اسم الصنف\nItem name", "رقم الباتش\nBatch no", "تاريخ الصلاحية\nExpiry date"];
const INV_DOTS_D = "......... / ......... / .........";
const INV_G = { dark: "1E5B3A", mid: "2E7D4F", light: "DCEFE2", faint: "EEF7F1", line: "9DBFA9", hair: "C9DDD0" };
async function invXlsx(r, result) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const X = await xlsxStyled();
  await invWriteBook(X, [invSheet(X, r, result)], `${result ? "Count_Result" : "Count_Sheet"}_${r.no}.xlsx`); Store.log("export", "inv", r.no, result ? "result xlsx" : "sheet xlsx");
}
const invWriteBook = (X, sheets, fname) => xlsxBook(X, sheets, fname);
function invSheet(X, r, result) {
  const cfg = invCfg(), calc = invCalc(r, cfg), us = r.units.map(c => invU(cfg, c)), s = S();
  const head = [...INV_HEAD, ...us.map(u => `${u.name}\n${u.en || ""}`), ...(result ? ["الفعلي (أساسية)\nCounted", "الرصيد الدفتري\nBook", "الفرق\nVariance"] : []), "ملاحظات\nNotes"];
  const NC = head.length, last = NC - 1, kind = L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1));
  const sn = invStoreName(r.store, cfg, r.branch), co = L(s.company, s.company_en), br = r.branch || invFactoryBr(), brT = invBrTitle(r);
  const dateTxt = r.date || INV_DOTS_D;
  const intro = `إنه في يوم ............ الموافق ${r.date || "...... / ...... / ......"}م، وبناءً على قرار تشكيل لجان الجرد ${r.kind === "year" ? "السنوي " : ""}لمخزون ${co} عن السنة المالية ${r.fy || ""}، اجتمعت لجنة الجرد ب${brT} وبحضور أمين المستودع، وذلك لإجراء الجرد الفعلي لأصناف المخزون الموجودة في المستودع (${r.store}) — ${sn}، وحصرها وعدّها بوحدات العدّ المعتمدة وتسجيل أرقام الباتشات وتواريخ الصلاحية، تمهيداً لمطابقتها مع الأرصدة الدفترية المسجلة بالنظام وإثبات الفروقات إن وُجدت. وقد بدأت اللجنة أعمالها في تمام الساعة ............ وفقاً للبيانات والإجراءات التالية:`;
  // أعمدة شبكة البيانات: (عنوان | قيمة) × 3
  const g = [[0, 1], [2, 2], [3, 4], [5, 6], [7, Math.min(7 + 1, last - 2)], [Math.min(7 + 2, last - 1), last]];
  const info = [
    [["رقم الجرد\nCount no", r.no], ["الفرع\nBranch", `${br} • ${invBrName(br)}`], ["المستودع\nStore", `(${r.store}) ${sn}`]],
    [["تاريخ الجرد\nCount date", dateTxt], ["نوع الجرد\nType", kind], ["السنة المالية\nFiscal year", String(r.fy || "")]],
    [["أمين المستودع\nStore keeper", r.keeper || "................................"], ["رئيس لجنة الجرد\nChair", r.chair || "................................"], ["إجمالي عدد الأصناف\nItems", String(r.lines.length)]],
    [["وقت البدء\nStart time", "......... : ........."], ["وقت الانتهاء\nEnd time", "......... : ........."], ["عدد صفحات المحضر\nPages", "........."]]];
  const blank = () => Array(NC).fill("");
  const aoa = [[co], [result ? "محضر جرد المخزون الفعلي — النتيجة / Physical stock count minutes — result" : "محضر جرد المخزون الفعلي / Physical stock count minutes"],
    [`${brT} — المستودع (${r.store}) ${sn} — كما في ${r.date || "...... / ...... / ......"}م — ${kind} — السنة المالية ${r.fy || ""}`], [intro], []];
  const I0 = aoa.length;
  info.forEach(row => { const a = blank(); row.forEach(([lb, v], k) => { a[g[k * 2][0]] = lb; a[g[k * 2 + 1][0]] = v; }); aoa.push(a); });
  const IS = aoa.length; aoa.push(["إجراءات وتعليمات الجرد / Instructions:\n" + cfg.steps.map((x, i) => `${i + 1}. ${x}`).join("\n")], []);
  const BAND = aoa.length; aoa.push([`${brT}   |   المستودع (${r.store}) — ${sn}   |   عدد الأصناف: ${r.lines.length}   |   أمين المستودع: ${r.keeper || "........................"}`]);
  aoa.push([...INV_HEAD.map(() => ""), ...us.map(u => String(u.code)), ...(result ? ["", "", ""] : []), ""], head);
  const H = aoa.length - 1, blocks = []; let n = 0;
  calc.forEach(cl => {
    const rs = Math.max(r.rows || 3, (cl.rows || []).length), start = aoa.length; n++;
    for (let i = 0; i < rs; i++) {
      const x = (cl.rows || [])[i] || {};
      aoa.push([i === 0 ? n : "", i === 0 ? String(cl.item) : "", i === 0 ? cl.name : i === 1 ? invUnitLine(cl, cfg) : "", x.batch || "", x.exp || "", ...us.map(u => x.q && x.q[u.code] != null && x.q[u.code] !== "" ? num(x.q[u.code]) : ""),
        ...(result ? (i === 0 ? [cl.counted == null ? "" : cl.counted, cl.sys == null ? "—" : num(cl.sys), cl.diff == null ? "" : cl.diff] : ["", "", ""]) : []), x.note || ""]);
    }
    blocks.push([start, aoa.length - 1, n]);
  });
  const xs = aoa.length; aoa.push(["أصناف موجودة فعلياً وغير مدرجة بالكشف / Items found but not listed"]);
  for (let i = 0; i < (cfg.extra || 0); i++) aoa.push([++n, "", "", "", "", ...us.map(() => ""), ...(result ? ["", "", ""] : []), ""]);
  aoa.push([]); const sg = aoa.length;
  const sq = [[0, 2], [3, 5], [6, Math.max(6, Math.floor((6 + last) / 2))], [Math.max(7, Math.floor((6 + last) / 2) + 1), last]];
  const sgRow = v => { const a = blank(); sq.forEach((q, k) => a[q[0]] = v[k]); return a; };
  aoa.push(sgRow(["رئيس لجنة الجرد / Chair", "عضو اللجنة / Member", "عضو اللجنة / Member", "أمين المستودع / Store keeper"]), sgRow([r.chair, r.m1, r.m2, r.keeper].map(x => `الاسم / Name: ${x || "...................................."}`)), sgRow(Array(4).fill("التوقيع / Signature: ...................................")));
  const ws = X.utils.aoa_to_sheet(aoa);
  for (let R = H + 1; R < aoa.length; R++) [1].forEach(c => { const a = X.utils.encode_cell({ r: R, c }); if (ws[a] && ws[a].v !== "") ws[a] = { t: "s", v: String(ws[a].v) }; });
  const mg = (r0, c0, r1, c1) => { if (r1 > r0 || c1 > c0) (ws["!merges"] = ws["!merges"] || []).push({ s: { r: r0, c: c0 }, e: { r: r1, c: c1 } }); };
  [0, 1, 2, 3, IS, BAND, xs].forEach(R => mg(R, 0, R, last));
  for (let k = 0; k < 4; k++) g.forEach(([a, b]) => mg(I0 + k, a, I0 + k, b));
  [sg, sg + 1, sg + 2].forEach(R => sq.forEach(([a, b]) => mg(R, a, R, b)));
  blocks.forEach(([a, b]) => { [0, 1].forEach(c => mg(a, c, b, c)); if (b > a + 1) mg(a + 1, 2, b, 2); if (result) [0, 1, 2].forEach(k => mg(a, INV_HEAD.length + us.length + k, b, INV_HEAD.length + us.length + k)); });
  const G = INV_G, bd = (w = "thin", c = G.line) => ({ style: w, color: { rgb: c } }), B = { top: bd(), bottom: bd(), left: bd(), right: bd() }, F = "Tajawal", BOX = { top: bd("medium", G.dark), bottom: bd("medium", G.dark), left: bd("medium", G.dark), right: bd("medium", G.dark) };
  const st = (R, C, o) => { const a = X.utils.encode_cell({ r: R, c: C }); ws[a] = ws[a] || { t: "s", v: "" }; ws[a].s = o; };
  const lblC = new Set([g[0][0], g[0][1], g[2][0], g[2][1], g[4][0], g[4][1]].flatMap((c, i, A) => i % 2 ? [] : Array.from({ length: A[i + 1] - c + 1 }, (_, k) => c + k)));
  for (let C = 0; C <= last; C++) {
    st(0, C, { font: { name: F, sz: 12, bold: true, color: { rgb: G.mid } }, alignment: { horizontal: "center" } });
    st(1, C, { font: { name: F, sz: 18, bold: true, color: { rgb: G.dark } }, alignment: { horizontal: "center", vertical: "center" } });
    st(2, C, { font: { name: F, sz: 12, bold: true, color: { rgb: G.dark } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: { bottom: bd("medium", G.dark) } });
    st(3, C, { font: { name: F, sz: 10 }, alignment: { wrapText: true, vertical: "top", horizontal: "right", readingOrder: 2 }, border: BOX });
    for (let k = 0; k < 4; k++) st(I0 + k, C, { font: { name: F, sz: lblC.has(C) ? 9.5 : 11, bold: true, color: { rgb: lblC.has(C) ? G.dark : "111111" } }, fill: lblC.has(C) ? { fgColor: { rgb: G.light } } : undefined, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: B });
    st(IS, C, { font: { name: F, sz: 10 }, alignment: { wrapText: true, vertical: "top", horizontal: "right", readingOrder: 2 }, border: BOX });
    st(BAND, C, { font: { name: F, sz: 12, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: G.dark } }, alignment: { horizontal: "right", vertical: "center", readingOrder: 2 } });
    st(H - 1, C, { font: { name: F, sz: 9, color: { rgb: "5E7466" } }, fill: { fgColor: { rgb: G.faint } }, alignment: { horizontal: "center" }, border: B });
    st(H, C, { font: { name: F, sz: 10, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: G.mid } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: { top: bd("thin", "FFFFFF"), bottom: bd("thin", "FFFFFF"), left: bd("thin", "FFFFFF"), right: bd("thin", "FFFFFF") } });
    st(xs, C, { font: { name: F, sz: 11, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "9A6B1F" } }, alignment: { horizontal: "right", readingOrder: 2 } });
    [sg, sg + 1, sg + 2].forEach((R, k) => st(R, C, { font: { name: F, sz: 10, bold: k < 2, color: { rgb: k === 0 ? G.dark : "111111" } }, fill: k === 0 ? { fgColor: { rgb: G.light } } : undefined, alignment: { horizontal: "center", vertical: "center" }, border: B }));
  }
  const q0 = INV_HEAD.length, q1 = q0 + us.length - 1 + (result ? 3 : 0);
  const body = (R, end, alt) => { for (let C = 0; C <= last; C++) st(R, C, { font: { name: F, sz: C === 2 ? 9 : 10, bold: C <= 1 }, alignment: { horizontal: C === 2 ? "left" : "center", vertical: "center", wrapText: C === 2 || C === last }, numFmt: C >= q0 && C <= q1 ? "#,##0.###" : undefined,
    fill: alt ? { fgColor: { rgb: G.faint } } : undefined, border: { top: bd("hair", G.hair), left: bd("thin", G.line), right: bd("thin", G.line), bottom: end ? bd("medium", G.mid) : bd("hair", G.hair) } }); };
  blocks.forEach(([a, b, k]) => { for (let R = a; R <= b; R++) body(R, R === b, k % 2 === 0); if (b > a) st(a + 1, 2, { font: { name: F, sz: 8.5, color: { rgb: "4E6B58" } }, alignment: { horizontal: "left", vertical: "top", wrapText: true }, fill: k % 2 === 0 ? { fgColor: { rgb: G.faint } } : undefined, border: { left: bd("thin", G.line), right: bd("thin", G.line), bottom: b === a + 1 ? bd("medium", G.mid) : undefined } }); });
  for (let R = xs + 1; R <= xs + (cfg.extra || 0); R++) body(R, true, (R - xs) % 2 === 0);
  ws["!cols"] = [{ wch: 5 }, { wch: 14 }, { wch: 30 }, { wch: 15 }, { wch: 13 }, ...us.map(() => ({ wch: 11 })), ...(result ? [{ wch: 12 }, { wch: 12 }, { wch: 11 }] : []), { wch: 24 }];
  ws["!rows"] = []; ws["!rows"][1] = { hpt: 30 }; ws["!rows"][2] = { hpt: 22 }; ws["!rows"][3] = { hpt: 66 }; for (let k = 0; k < 4; k++) ws["!rows"][I0 + k] = { hpt: 32 };
  ws["!rows"][IS] = { hpt: 17 * (cfg.steps.length + 1) + 8 }; ws["!rows"][BAND] = { hpt: 22 }; ws["!rows"][H] = { hpt: 32 }; blocks.forEach(([a, b]) => { for (let R = a; R <= b; R++) ws["!rows"][R] = { hpt: 20 }; }); ws["!rows"][sg + 1] = { hpt: 40 }; ws["!rows"][sg + 2] = { hpt: 52 };
  // إعداد الطباعة: فواصل صفحات قبل الصنف الذي لا يسع (حتى لا ينقسم الصنف بين صفحتين)، وتكرار صفي العناوين أعلى كل صفحة
  ws["!margins"] = { left: 0.197, right: 0.197, top: 0.197, bottom: 0.197, header: 0.315, footer: 0.315 };
  const pxW = ws["!cols"].reduce((a, c) => a + (c.wch * 7 + 5) * 0.75, 0), sc = Math.min(1, 813 / pxW) * 0.97, pageH = 567 / sc;
  const hOf = R => (ws["!rows"][R] && ws["!rows"][R].hpt) || 15, titleH = hOf(H - 1) + hOf(H), breaks = [];
  const units = [[0, H], ...blocks.map(([a, b]) => [a, b]), [xs, xs + (cfg.extra || 0)], [sg - 1, sg + 2]];
  let used = 0;
  units.forEach(([a, b], k) => { let h = 0; for (let R = a; R <= b; R++) h += hOf(R); if (k && used + h > pageH) { breaks.push(a); used = titleH; } used += h; });
  // تمييز عمود وحدة الجرد الافتراضية لكل صنف
  blocks.forEach(([a, b], k) => { const cu = invCU(calc[k], cfg); if (!cu) return; const C = INV_HEAD.length + us.findIndex(u => String(u.code) === String(cu.code)); if (C < INV_HEAD.length) return;
    for (let R = a; R <= b; R++) { const ad = X.utils.encode_cell({ r: R, c: C }); ws[ad] = ws[ad] || { t: "s", v: "" }; ws[ad].s = { ...(ws[ad].s || {}), fill: { fgColor: { rgb: "FFF2B8" } }, border: { top: bd(), bottom: bd(), left: bd("medium", "C9A227"), right: bd("medium", "C9A227") }, font: { name: F, sz: 11, bold: true } }; } });
  return { ws, name: `${br}-${r.store} ${invBrName(br)}`.replace(/[\\/?*\[\]:]/g, "").slice(0, 31), titles: [H - 1, H], breaks };
}

/* ---------- الاستيراد بعد التكملة ---------- */
const invFx = d => {
  if (d instanceof Date && !isNaN(d)) { const z = new Date(d.getTime() + 12 * 36e5); return `${z.getUTCFullYear()}-${String(z.getUTCMonth() + 1).padStart(2, "0")}-${String(z.getUTCDate()).padStart(2, "0")}`; }
  const t = String(d ?? "").trim(); if (!/\d/.test(t)) return "";
  const m = t.replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).match(/(\d{1,4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,4})/);
  if (!m) return t; let [a, b, c] = [m[1], m[2], m[3]]; if (a.length === 4) return `${a}-${b.padStart(2, "0")}-${c.padStart(2, "0")}`; if (c.length === 4) return `${c}-${b.padStart(2, "0")}-${a.padStart(2, "0")}`; return t;
};
async function invImport(file, target) {
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]], rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" });
    const hi = rows.findIndex(x => x.some(c => norm(c).startsWith(norm("كود الصنف"))) && x.some(c => norm(c).startsWith(norm("رقم الباتش"))));
    if (hi < 0) return toast(L("الملف ليس قائمة جرد من الموقع (لم يُعثر على عمودي «كود الصنف» و«رقم الباتش»)", "Not a count sheet from the site"), 6000);
    const head = rows[hi].map(c => String(c).split("\n")[0].trim()), codes = (rows[hi - 1] || []).map(c => String(c).trim());
    const ci = k => head.findIndex(h => norm(h) === norm(k));
    const cItem = ci("كود الصنف"), cName = ci("اسم الصنف"), cBat = ci("رقم الباتش"), cExp = ci("تاريخ الصلاحية"), cNote = ci("ملاحظات");
    const cfg = invCfg();
    const uCols = head.map((h, i) => { const byC = codes[i] && cfg.units.find(u => String(u.code) === codes[i]); const byN = cfg.units.find(u => u.name === h); return (byC || byN) && i > cExp ? [i, (byC || byN).code] : null; }).filter(Boolean);
    // رقم الجرد وتاريخه (الذي تكتبه اللجنة) من رأس الملف
    let no = "", date = "";
    rows.slice(0, hi).forEach(x => x.forEach((c, i) => {
      const m = String(c).match(/INV(?:-\d+){3,4}/); if (m && !no) no = m[0];
      if (!date && String(c).trim().startsWith("تاريخ الجرد")) { const v = x.slice(i + 1).find(y => y !== "" && y != null); if (v != null) date = invFx(v); }
    }));
    const r = target || Store.get("inv", no);
    if (!r) return toast(L("لم يُعثر على قائمة الجرد ", "Count list not found ") + (no || ""), 6000);
    if (r.status === "approved") return toast(L("المحضر معتمد ولا يمكن تعديله", "Approved — locked"), 5000);
    if (target && no && no !== r.no && !await ask(L(`الملف خاص بالجرد ${no} وليس ${r.no}. متابعة الاستيراد؟`, `File is for ${no}, not ${r.no}. Continue?`))) return;
    const map = new Map(r.lines.map(ln => [String(ln.item), { ...ln, rows: [] }])), extra = []; let nRows = 0, cur = "", curName = "";
    for (let i = hi + 1; i < rows.length; i++) {
      const x = rows[i];
      if (String(x[0]).includes("رئيس لجنة")) break;
      if (String(x[0]).startsWith("أصناف موجودة")) { cur = ""; continue; }
      // الكود والاسم في أول سطر من الصنف فقط (خلايا مدمجة)، فالأسطر التالية تتبع آخر صنف
      if (String(x[0]).trim() !== "" || String(x[cItem] ?? "").trim() !== "") { cur = String(x[cItem] ?? "").trim(); curName = String(x[cName] ?? "").trim(); }
      const it = cur;
      if (!it) continue;
      const q = {}; uCols.forEach(([c, code]) => { const v = x[c]; if (v !== "" && v != null) q[code] = num(v); });
      const y = { batch: String(x[cBat] ?? "").trim(), exp: invFx(x[cExp]), q, note: cNote >= 0 ? String(x[cNote] ?? "").trim() : "" };
      if (!y.batch && !y.exp && !Object.keys(q).length && !y.note) continue;
      let ln = map.get(it);
      if (!ln) {
        const p = Store.get("products", it), mt = Store.get("materials", it), base = { kind: p ? "fg" : "raw", item: it, name: (p || mt || {}).name || curName, unit: (p || mt || {}).unit || "", extra: true, rows: [] };
        ln = { ...base, ...invBaseUnit(base, cfg) }; if (!ln.uname && Object.keys(q).length) { const u0 = invU(cfg, Object.keys(q)[0]); ln.uname = u0.name; ln.ucode = u0.code; }
        ln.sys = r.book !== false && (p || mt) ? invSys(ln) : null; map.set(it, ln); extra.push(it);
      }
      ln.rows.push(y); nRows++;
    }
    r.lines = [...map.values()]; if (date) r.date = date; r.status = "counted"; r.imported_at = nowIso(); r.imported_by = me.full_name; (r.history = r.history || []).push({ st: "counted", at: nowIso(), by: me.full_name, note: file.name });
    await Store.put("inv", r); Store.log("import", "inv", r.no, `${nRows} rows, extra ${extra.length}`);
    toast(L(`✓ تم استيراد ${nRows} سطر${extra.length ? ` • ${extra.length} صنف إضافي` : ""}${date ? ` • تاريخ الجرد ${date}` : ""}`, `✓ Imported ${nRows} rows${extra.length ? ` • ${extra.length} extra items` : ""}`), 5000);
    INV_SEL = r.id; go("reports", "inv"); route(true);
  } catch (e) { console.error(e); toast(L("تعذر قراءة الملف: ", "Cannot read file: ") + e.message, 6000); }
}

/* ---------- PDF / طباعة: صفحة A4 لكل مجموعة أصناف مع التوقيعات أسفل كل صفحة ---------- */
function invPages(r, result, split) { return withDoc(() => invPages0(r, result, split)); }
const invLand = (r, result) => r.units.length + (result ? 3 : 0) > 8;
// تقسيم PDF بالقياس الفعلي: أكبر عدد أصناف يسع صفحة A4 كاملة بدون تصغير، ثم تُكبّر الأسطر لتملأ الصفحة
async function invPagesFit(r, result) {
  const land = invLand(r, result), N = invCalc(r, invCfg()).length, split = []; let cur = [];
  const fits = async pgs => { const hs = invPages(r, result, pgs); const m = await docMeasure(hs[pgs.length - 1], land); return m.h <= m.pageH; };
  for (let i = 0; i < N; i++) {
    const tryP = [...split, [...cur, i]];
    if (!cur.length || await fits(tryP)) cur.push(i); else { split.push(cur); cur = [i]; }
  }
  if (cur.length || !split.length) split.push(cur);
  return invPages(r, result, split);
}
function invPages0(r, result, split) {
  const cfg = invCfg(), calc = invCalc(r, cfg), us = r.units.map(c => invU(cfg, c)), sn = invStoreName(r.store, cfg, r.branch), brT = invBrTitle(r);
  // تقسيم الصفحات حسب عدد الأسطر الذي يسعه A4 (عرضي أو طولي) حتى لا يصغر الجدول
  const land = us.length + (result ? 3 : 0) > 8, budget = land ? 24 : 40, cap = cfg.per_page || 16, pages = [];
  let pgI = [], used = 0, lim = budget - (land ? 11 : 10);
  if (split) split.forEach(ix => pages.push(ix.map(i => calc[i])));
  else { calc.forEach(cl => { const rs = Math.max(r.rows || 3, (cl.rows || []).length); if (pgI.length && (used + rs > lim || pgI.length >= cap)) { pages.push(pgI); pgI = []; used = 0; lim = budget; } pgI.push(cl); used += rs; });
  if (pgI.length || !pages.length) pages.push(pgI); }
  if (cfg.extra) pages.push(null); // صفحة الأصناف الإضافية
  const kind = L(...(INV_KIND.find(k => k[0] === r.kind) || ["", r.kind, r.kind]).slice(1)), N = pages.length, dtx = r.date || "........ / ........ / ........";
  const sig = `<table class="iv-sig"><tr>${[L("رئيس لجنة الجرد", "Committee chair"), L("عضو اللجنة", "Member"), L("عضو اللجنة", "Member"), L("أمين المستودع", "Store keeper")].map(x => `<th>${esc(x)}</th>`).join("")}</tr><tr>${[r.chair, r.m1, r.m2, r.keeper].map(x => `<td><div class="ln"><small>${L("الاسم", "Name")}:</small> <b>${esc(x || "")}</b></div><div class="ln sg"><small>${L("التوقيع", "Signature")}:</small></div></td>`).join("")}</tr></table>`;
  const head = `<thead><tr><th rowspan="2">${L("م", "#")}</th><th rowspan="2">${L("كود الصنف", "Item code")}</th><th rowspan="2" class="nmh">${L("اسم الصنف", "Item name")}</th><th rowspan="2" class="bth">${L("رقم الباتش", "Batch")}</th><th rowspan="2" class="bth">${L("الصلاحية", "Expiry")}</th>${us.map(u => `<th class="uc">${esc(u.code)}</th>`).join("")}${result ? `<th rowspan="2">${L("الفعلي", "Counted")}</th><th rowspan="2">${L("الدفتري", "Book")}</th><th rowspan="2">${L("الفرق", "Var.")}</th>` : ""}<th rowspan="2">${L("ملاحظات", "Notes")}</th></tr><tr>${us.map(u => `<th>${esc(L(u.name, u.en || u.name))}</th>`).join("")}</tr></thead>`;
  let n = 0;
  return pages.map((pg, pi) => {
    let body = "";
    if (pg) pg.forEach(cl => {
      const rs = Math.max(r.rows || 3, (cl.rows || []).length); n++; const alt = n % 2 === 0 ? " alt" : "";
      for (let i = 0; i < rs; i++) {
        const x = (cl.rows || [])[i] || {};
        body += `<tr class="${i === rs - 1 ? "end" : ""}${alt}">${i === 0 ? `<td rowspan="${rs}" class="c"><b>${n}</b></td><td rowspan="${rs}" class="cd"><b>${esc(cl.item)}</b></td><td rowspan="${rs}" class="nm">${esc(cl.name)}<div class="u">${esc(invUnitLine(cl, cfg))}</div></td>` : ""}
          <td class="cd">${esc(x.batch || "")}</td><td class="c">${esc(x.exp || "")}</td>${us.map(u => `<td class="q${invCU(cl, cfg) && String(invCU(cl, cfg).code) === String(u.code) ? " cu" : ""}">${x.q && x.q[u.code] != null && x.q[u.code] !== "" ? invQ(x.q[u.code]) : ""}</td>`).join("")}
          ${result ? (i === 0 ? `<td rowspan="${rs}" class="q"><b>${cl.counted == null ? "—" : fmt(cl.counted, 2)}</b></td><td rowspan="${rs}" class="q">${cl.sys == null ? "—" : fmt(cl.sys, 2)}</td><td rowspan="${rs}" class="q ${cl.diff < -0.0005 ? "neg" : cl.diff > 0.0005 ? "pos" : ""}">${cl.diff == null ? "—" : fmt(cl.diff, 2)}</td>` : "") : ""}<td class="nt">${esc(x.note || "")}</td></tr>`;
      }
    });
    else for (let i = 0; i < cfg.extra; i++) body += `<tr class="end${i % 2 ? " alt" : ""}"><td class="c"><b>${++n}</b></td><td></td><td></td><td></td><td></td>${us.map(() => "<td></td>").join("")}${result ? "<td></td><td></td><td></td>" : ""}<td></td></tr>`;
    const first = pi === 0;
    const intro = first ? `<div class="iv-intro">${esc(`إنه في يوم ............ الموافق ${r.date || "...... / ...... / ......"}م، اجتمعت لجنة الجرد ب${brT} وبحضور أمين المستودع لإجراء الجرد الفعلي لأصناف المستودع (${r.store}) — ${sn}، وحصرها وعدّها بوحدات العدّ المعتمدة وتسجيل أرقام الباتشات وتواريخ الصلاحية، تمهيداً لمطابقتها مع الأرصدة الدفترية بالنظام وإثبات الفروقات إن وُجدت.`)}</div>
      <table class="iv-info"><tr><th>${L("رقم الجرد", "Count no")}</th><td>${esc(r.no)}</td><th>${L("الفرع", "Branch")}</th><td>${esc(r.branch || invFactoryBr())} • ${esc(invBrName(r.branch || invFactoryBr()))}</td><th>${L("نوع الجرد", "Type")}</th><td>${esc(kind)}</td></tr>
      <tr><th>${L("تاريخ الجرد", "Date")}</th><td>${esc(dtx)}</td><th>${L("كود المخزن", "Store code")}</th><td>${esc(r.store)}</td><th>${L("إجمالي الأصناف", "Items")}</th><td>${r.lines.length}</td></tr>
      <tr><th>${L("أمين المستودع", "Keeper")}</th><td>${esc(r.keeper || "....................")}</td><th>${L("رئيس اللجنة", "Chair")}</th><td>${esc(r.chair || "....................")}</td><th>${L("وقت البدء / الانتهاء", "Start / end")}</th><td>........ / ........</td></tr></table>
      <ol class="iv-steps">${cfg.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : "";
    return withDoc(() => docHtml(result ? L("محضر جرد المخزون الفعلي — النتيجة", "Physical stock count — result") : L("محضر جرد المخزون الفعلي", "Physical stock count minutes"),
      `<div class="iv">${intro}<div class="iv-band"><b>${esc(brT)} • ${L("المستودع", "Store")} (${esc(r.store)}) — ${esc(sn)}</b> <span>${pg ? "" : L("أصناف موجودة فعلياً وغير مدرجة بالكشف", "Items found but not listed")}</span></div>
      <div class="iv-meta">${L("عدد الأصناف", "Items")}: <b>${r.lines.length}</b> | ${L("أمين المستودع", "Keeper")}: ${esc(r.keeper || "........................")}</div>
      <table class="iv-t">${head}<tbody>${body}</tbody></table>${sig}</div>`, { no: r.no, sub: `\u2067${L("تاريخ الجرد", "Date")}: ${dtx}\u2069 • \u2067صفحة ${pi + 1} من ${N}\u2069 \u2066Page ${pi + 1} of ${N}\u2069` }).replace('<div class="doc"', `<div class="doc ivdoc${us.length + (result ? 3 : 0) > 8 ? " wide" : ""}" data-fit="1" data-stretch=".iv-t tbody tr" data-stretch-max="14"`));
  });
}
async function invPdf(r, result) { return invPdfMany([[r, result]], `${result ? "Count_Minutes" : "Count_Sheet"}_${r.no}`); }
async function invPdfMany(list, fname, quiet) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const jobs = []; for (const [r, res] of list) { const land = invLand(r, res); (await invPagesFit(r, res)).forEach(h => jobs.push([h, land])); }
  if (!quiet) toast(L(`جارِ تجهيز PDF (${jobs.length} صفحة)…`, `Preparing PDF (${jobs.length} pages)…`), 8000);
  try {
    const blank = document.createElement("canvas"); blank.width = 10; blank.height = 10;
    const pdf = await html2pdf().set({ margin: 0, jsPDF: { unit: "mm", format: "a4", orientation: "portrait", compress: true } }).from(blank, "canvas").toPdf().get("pdf");
    pdf.deletePage(1);
    for (const [html, land] of jobs) {
      const PW = land ? 297 : 210, PH = land ? 210 : 297, M = PDF_M, cv = await docCanvas(html, land);
      const w = PW - 2 * M, h = Math.min(PH - 2 * M, w * cv.height / cv.width), ww = h * cv.width / cv.height;
      pdf.addPage("a4", land ? "landscape" : "portrait");
      pdf.addImage(cv.toDataURL("image/jpeg", 0.8), "JPEG", M + (w - ww) / 2, M, ww, h);
    }
    const blob = pdf.output("blob"); download(blob, fname + ".pdf"); Store.log("export", "inv", fname, "PDF"); return blob;
  } catch (e) { console.error(e); toast(L("تعذر إنشاء PDF: ", "PDF failed: ") + e.message, 6000); }

}


/* ---------- تصدير كل القوائم دفعة واحدة: ملف لكل فرع باسمه، بترتيب الفروع (الرياض أولاً) ---------- */
function invLatest() {
  const cfg = invCfg(), all = invAll(), out = [];
  cfg.branches.filter(b => !INV_FB || b.code === INV_FB).forEach(b => b.stores.forEach(st => { const r = all.filter(x => (x.branch || invFactoryBr()) === b.code && x.store === st).sort((a, c) => String(c.at || "").localeCompare(String(a.at || "")))[0]; if (r) out.push(r); }));
  return out;
}
const invFileName = (br, kind) => `${kind}_${br}_${invBrName(br)}`.replace(/\s+/g, "_").replace(/[\\/?*:|"<>]/g, "");
async function invExportAll(kind, pick) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const ls = pick ? invAll().filter(r => pick.includes(r.id)) : invLatest(); if (!ls.length) return toast(L("لا توجد قوائم جرد للتصدير", "No lists to export"));
  const by = new Map(); ls.forEach(r => { const b = r.branch || invFactoryBr(); if (!by.has(b)) by.set(b, []); by.get(b).push(r); });
  const X = kind === "xlsx" ? await xlsxStyled() : null; let i = 0;
  for (const [br, rs] of by) {
    i++; toast(L(`جارِ تصدير ${i} من ${by.size}: فرع ${invBrName(br)}…`, `Exporting ${i}/${by.size}: ${invBrName(br)}…`), 6000);
    if (kind === "xlsx") {
      await invWriteBook(X, rs.map(r => invSheet(X, r, r.status !== "draft")), invFileName(br, "جرد") + ".xlsx");
    } else await invPdfMany(rs.map(r => [r, r.status !== "draft"]), invFileName(br, "جرد"), true);
    await new Promise(ok => setTimeout(ok, 700));
  }
  Store.log("export", "inv", "all", `${kind} ${by.size} files`);
  toast(L(`✓ تم تصدير ${by.size} ملف (ملف لكل فرع)`, `✓ Exported ${by.size} files`), 5000);
}

/* ---------- قائمة انحرافات الجرد (إدخال يدوي): لكل فرع ومخزن المسئول + الانحراف بالزيادة + بالنقص، والصافي يُحسب ----------
   سجل inv id "var-{السنة}": {fy, date, rows:[{br, st, keeper, exc, sht, note}]}  — الخانة الفارغة = لم يُدخل (وليست صفراً) */
let INV_VY = null;
function invVarRec(fy) {
  const cfg = invCfg(), rec = Store.get("inv", "var-" + fy) || { id: "var-" + fy, fy, rows: [] };
  const rows = cfg.branches.flatMap(b => b.stores.map(st => { const x = (rec.rows || []).find(y => y.br === b.code && y.st === st) || {}; return { br: b.code, brn: invBrName(b.code), st, keeper: x.keeper ?? invKeeper(cfg, b.code, st), exc: x.exc ?? null, sht: x.sht ?? null, note: x.note || "" }; }));
  rows.forEach(r => { r.done = r.exc != null || r.sht != null; r.net = r.done ? round(num(r.exc) - num(r.sht), 2) : null; });
  return { ...rec, rows };
}
const invVarTot = rows => { const d = rows.filter(r => r.done), t = k => round(d.reduce((a, r) => a + num(r[k]), 0), 2); return { exc: t("exc"), sht: t("sht"), net: round(t("exc") - t("sht"), 2), n: d.length, all: rows.length }; };
function invVarView(m) {
  const fy = INV_VY || String(new Date().getFullYear()), V = invVarRec(fy), T = invVarTot(V.rows), ed = canInv();
  const cell = (r, i, k) => ed ? `<input class="ltr vin" data-i="${i}" data-k="${k}" inputmode="decimal" value="${r[k] == null ? "" : esc(String(r[k]))}" placeholder="—">` : (r[k] == null ? "—" : fmt(r[k], 2));
  let last = null;
  const body = V.rows.map((r, i) => { let h = ""; if (r.br !== last) { h = `<tr class="vbr"><td class="c"><b>${esc(r.br)}</b></td><td colspan="6"><b>${esc(r.brn)}</b></td></tr>`; last = r.br; }
    return h + `<tr><td></td><td class="c">${esc(r.st)}</td><td>${ed ? `<input class="vin" data-i="${i}" data-k="keeper" value="${esc(r.keeper || "")}">` : esc(r.keeper || "")}</td><td>${cell(r, i, "exc")}</td><td>${cell(r, i, "sht")}</td><td class="n" id="vn${i}">${r.done ? `<b style="color:${r.net < 0 ? "var(--red)" : "inherit"}">${fmt(r.net, 2)}</b>` : `<span class="tag gray">${L("لم يُدخل", "Not entered")}</span>`}</td><td>${ed ? `<input class="vin" data-i="${i}" data-k="note" value="${esc(r.note || "")}">` : esc(r.note || "")}</td></tr>`; }).join("");
  m.innerHTML = `<div class="card"><h2><button class="btn xs ghost" id="ivBack">→ ${L("القوائم", "Lists")}</button> 📊 ${L("قائمة انحرافات الجرد", "Stock count variance report")}
    <span class="act"><select id="vY">${[0, 1, 2].map(k => String(new Date().getFullYear() - k)).concat(Store.list("inv").filter(x => String(x.id).startsWith("var-")).map(x => String(x.fy))).filter((v, i, a) => a.indexOf(v) === i).sort().reverse().map(y => `<option ${y === fy ? "selected" : ""}>${y}</option>`).join("")}</select>
    ${ed ? `<button class="btn sm" id="vS">💾 ${L("حفظ", "Save")}</button>` : ""}${can("x.export") ? `<button class="btn sm ghost" id="vX">📗 Excel</button><button class="btn sm ghost" id="vP">📕 PDF</button>` : ""}</span></h2>
    <p class="note">${L("أدخل لكل فرع ومخزن المسئول ومبلغ الانحراف بالزيادة وبالنقص، ويُحسب مبلغ الانحراف (الصافي) = الزيادة − النقص. الخانة الفارغة تعني «لم يُدخل» ولا تُحسب صفراً.", "Enter excess and shortage per branch/store; net = excess − shortage. Empty means not entered.")}</p>
    <div class="kpis" id="vK"></div>
    <div class="tblw mt"><table class="tbl vtbl"><thead><tr><th>${L("كود الفرع", "Branch code")}</th><th>${L("رقم المخزن", "Store")}</th><th>${L("المسئول", "In charge")}</th><th>${L("إنحراف بالزيادة", "Excess")}</th><th>${L("إنحراف بالنقص", "Shortage")}</th><th>${L("مبلغ الإنحراف", "Variance amount")}</th><th>${L("ملاحظة", "Note")}</th></tr></thead><tbody>${body}</tbody><tfoot><tr id="vF"></tr></tfoot></table></div>
    ${V.saved_at ? `<div class="sum mt">${L("آخر حفظ", "Last saved")}: ${dt(V.saved_at)} • ${esc(V.saved_by || "")}</div>` : ""}</div>`;
  const rows = V.rows;
  const paint = () => { const t = invVarTot(rows);
    $("vK").innerHTML = `<div class="kpi k1"><div class="l">${L("إنحراف بالزيادة", "Excess")}</div><div class="v">${fmt(t.exc, 2)}</div></div><div class="kpi k5"><div class="l">${L("إنحراف بالنقص", "Shortage")}</div><div class="v">${fmt(t.sht, 2)}</div></div><div class="kpi k4"><div class="l">${L("صافي مبلغ الإنحراف", "Net variance")}</div><div class="v" style="color:${t.net < 0 ? "var(--red)" : "inherit"}">${fmt(t.net, 2)}</div></div><div class="kpi k3"><div class="l">${L("مخازن تم إدخالها", "Stores entered")}</div><div class="v">${t.n} / ${t.all}</div></div>`;
    $("vF").innerHTML = `<td colspan="3"><b>${L("الإجمالي", "Total")}</b></td><td class="n"><b>${fmt(t.exc, 2)}</b></td><td class="n"><b>${fmt(t.sht, 2)}</b></td><td class="n"><b>${fmt(t.net, 2)}</b></td><td></td>`; };
  paint();
  $$(".vin", m).forEach(inp => inp.oninput = () => { const r = rows[+inp.dataset.i], k = inp.dataset.k;
    if (k === "exc" || k === "sht") { r[k] = inp.value.trim() === "" ? null : num(inp.value); r.done = r.exc != null || r.sht != null; r.net = r.done ? round(num(r.exc) - num(r.sht), 2) : null;
      $("vn" + inp.dataset.i).innerHTML = r.done ? `<b style="color:${r.net < 0 ? "var(--red)" : "inherit"}">${fmt(r.net, 2)}</b>` : `<span class="tag gray">${L("لم يُدخل", "Not entered")}</span>`; paint(); } else r[k] = inp.value; });
  $("ivBack").onclick = () => { INV_SEL = null; route(true); };
  $("vY").onchange = () => { INV_VY = $("vY").value; route(true); };
  const save = async () => { await Store.put("inv", { id: "var-" + fy, fy, rows: rows.map(r => ({ br: r.br, st: r.st, keeper: r.keeper || "", exc: r.exc, sht: r.sht, note: r.note || "" })), saved_at: nowIso(), saved_by: me.full_name }); Store.log("save", "inv", "var-" + fy, ""); };
  if ($("vS")) $("vS").onclick = async () => { await save(); toast(L("✓ تم الحفظ", "✓ Saved")); route(true); };
  if ($("vX")) $("vX").onclick = async () => { if (ed) await save(); invVarXlsx(invVarRec(fy)); };
  if ($("vP")) $("vP").onclick = async () => { if (ed) await save(); invVarPdf(invVarRec(fy)); };
}
async function invVarXlsx(V) {
  const X = await xlsxStyled(), G = INV_G, F = "Tajawal", bd = (c = G.line) => ({ style: "thin", color: { rgb: c } }), B = { top: bd(), bottom: bd(), left: bd(), right: bd() };
  const aoa = [[L(S().company, S().company_en)], [`قائمة انحرافات الجرد — السنة المالية ${V.fy} / Stock count variance report ${V.fy}`], [`${L("تاريخ التقرير", "Date")}: ${today()}`], [], ["كود الفرع\nBranch code", "الفرع\nBranch", "رقم المخزن\nStore", "المسئول\nIn charge", "إنحراف بالزيادة\nExcess", "إنحراف بالنقص\nShortage", "مبلغ الإنحراف\nVariance amount", "ملاحظة\nNote"]];
  const H = aoa.length - 1, brRows = [], stRows = []; let last = null;
  V.rows.forEach(r => { if (r.br !== last) { brRows.push(aoa.length); aoa.push([r.br, r.brn, "", "", "", "", "", ""]); last = r.br; } stRows.push(aoa.length); aoa.push(["", "", r.st, r.keeper || "", r.exc ?? "", r.sht ?? "", r.done ? r.net : "لم يُدخل", r.note || ""]); });
  const t = invVarTot(V.rows), tot = aoa.length; aoa.push(["", "الإجمالي / Total", "", "", t.exc, t.sht, t.net, `${t.n} / ${t.all}`]);
  const ws = X.utils.aoa_to_sheet(aoa), st = (R, C, o) => { const a = X.utils.encode_cell({ r: R, c: C }); ws[a] = ws[a] || { t: "s", v: "" }; ws[a].s = o; };
  ws["!merges"] = [0, 1, 2].map(R => ({ s: { r: R, c: 0 }, e: { r: R, c: 7 } }));
  const nf = "#,##0.00;[Red]-#,##0.00";
  for (let C = 0; C < 8; C++) {
    st(0, C, { font: { name: F, sz: 12, bold: true, color: { rgb: G.mid } }, alignment: { horizontal: "center" } }); st(1, C, { font: { name: F, sz: 15, bold: true, color: { rgb: G.dark } }, alignment: { horizontal: "center" } }); st(2, C, { font: { name: F, sz: 10 }, alignment: { horizontal: "center" } });
    st(H, C, { font: { name: F, sz: 10, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: G.mid } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: B });
    brRows.forEach(R => st(R, C, { font: { name: F, sz: 11, bold: true, color: { rgb: G.dark } }, fill: { fgColor: { rgb: G.light } }, alignment: { horizontal: "center" }, border: B }));
    stRows.forEach((R, k) => st(R, C, { font: { name: F, sz: 10, bold: C === 6 }, fill: k % 2 ? { fgColor: { rgb: G.faint } } : undefined, alignment: { horizontal: "center" }, numFmt: C >= 4 && C <= 6 ? nf : undefined, border: B }));
    st(tot, C, { font: { name: F, sz: 11, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: G.dark } }, alignment: { horizontal: "center" }, numFmt: C >= 4 && C <= 6 ? "#,##0.00;-#,##0.00" : undefined, border: B });
  }
  ws["!cols"] = [{ wch: 10 }, { wch: 16 }, { wch: 10 }, { wch: 20 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 24 }]; ws["!rows"] = []; ws["!rows"][H] = { hpt: 32 };
  const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; X.utils.book_append_sheet(wb, ws, "انحرافات الجرد");
  X.writeFile(wb, `انحرافات_الجرد_${V.fy}.xlsx`, { bookSST: true }); Store.log("export", "inv", "var-" + V.fy, "xlsx");
}
function invVarPdf(V) {
  let last = null;
  const body = V.rows.map((r, k) => { let h = ""; if (r.br !== last) { h += `<tr class="brh"><td class="c"><b>${esc(r.br)}</b></td><td colspan="6"><b>${esc(r.brn)}</b></td></tr>`; last = r.br; }
    return h + `<tr class="${k % 2 ? "alt" : ""}"><td></td><td class="c">${esc(r.st)}</td><td class="c">${esc(r.keeper || "")}</td><td class="q">${r.exc == null ? "—" : fmt(r.exc, 2)}</td><td class="q">${r.sht == null ? "—" : fmt(r.sht, 2)}</td><td class="q ${r.net < 0 ? "neg" : ""}"><b>${r.done ? fmt(r.net, 2) : L("لم يُدخل", "Not entered")}</b></td><td class="nt">${esc(r.note || "")}</td></tr>`; }).join("");
  const t = invVarTot(V.rows);
  const html = withDoc(() => docHtml(L("قائمة انحرافات الجرد", "Stock count variance report"), `<div class="iv"><div class="iv-band"><b>${L("انحرافات الجرد لفروع المخصبات — السنة المالية", "Count variances — fertilizer branches — FY")} ${esc(V.fy)}</b></div>
    <table class="iv-t iv-var mt"><thead><tr><th>${L("كود الفرع", "Branch code")}</th><th>${L("رقم المخزن", "Store")}</th><th>${L("المسئول", "In charge")}</th><th>${L("إنحراف بالزيادة", "Excess")}</th><th>${L("إنحراف بالنقص", "Shortage")}</th><th>${L("مبلغ الإنحراف", "Variance")}</th><th>${L("ملاحظة", "Note")}</th></tr></thead>
    <tbody>${body}<tr class="tot"><td colspan="3">${L("الإجمالي", "Total")}</td><td class="q">${fmt(t.exc, 2)}</td><td class="q">${fmt(t.sht, 2)}</td><td class="q">${fmt(t.net, 2)}</td><td></td></tr></tbody></table>
    <table class="iv-sig"><tr>${[L("أمين المستودعات", "Stores keeper"), L("المحاسب", "Accountant"), L("المراجع", "Auditor"), L("المدير العام", "General manager")].map(x => `<th>${esc(x)}</th>`).join("")}</tr><tr>${[1, 2, 3, 4].map(() => `<td><div class="ln"><small>${L("الاسم", "Name")}:</small></div><div class="ln sg"><small>${L("التوقيع", "Signature")}:</small></div></td>`).join("")}</tr></table></div>`, { sub: today() }).replace('<div class="doc"', '<div class="doc ivdoc" data-fit="1"'));
  savePdf(html, `انحرافات_الجرد_${V.fy}`);
}
