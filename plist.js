/* =====================================================================
   💲 قائمة أسعار المنتجات (أسعار المركبات) — تُنشر للفروع مع كل تعديل
   جدول plist: {id, date, title, status: draft|published, items[], notes[], published_at, published_by}
   item: {id, grp (النوع), name (المركب), code, pack (العبوة نصاً), whole (جملة), retail (قطاعي), unit (طن/عبوة/سطل/جركن/جالون/كرتون), per_unit, prods[] (منتجات الموقع المرتبطة)}
   الربط بالمنتجات يُستخدم في تقرير الربحية (سعر البيع للكيلو مقابل تكلفة الفورمة للكيلو)
   ===================================================================== */
const PL_UNITS = () => [["t", L("طن", "Tonne")], ["pack", L("عبوة", "Pack")], ["pail", L("سطل", "Pail")], ["can", L("جركن", "Jerrycan")], ["gallon", L("جالون", "Gallon")], ["carton", L("كرتون", "Carton")], ["kg", L("كجم", "kg")], ["l", L("لتر", "Liter")]];
const plUnitName = u => (PL_UNITS().find(x => x[0] === u) || [u, u])[1];
const canPL = () => isAdmin() || can("s.plist") || can("b.manage");
// إعدادات قائمة الأسعار (سجل cfg في جدول plist ليقرأه الجميع ويعدله من له صلاحية القائمة)
const PL_CFG_DEF = { title: "أسعار المركبات", ceo_title: "الرئيس التنفيذي", ceo_name: "", ceo_sig: "", stamp: "", show_sig: false, show_stamp: false, show_pub: true, notes: null };
const plCfg = () => ({ ...PL_CFG_DEF, ...(DB_PLCFG_TMP || Store.get("plist", "cfg") || {}) });
const PL_NOTES = ["الأسعار خاضعة لظروف السوق وتتم مراجعتها شهرياً وتتغير حسب تغير أسعار المواد الخام ومقدار توفرها.", "أسعار الأسمدة الحبيبية على أساس تسليم المصنع بالرياض عدا سلفات البوتاسيوم المحبب.", "أسعار الأسمدة الذوابة والسائلة والمعلقة على أساس واصل مناطق المملكة بشرط ألا تقل عن 25 طن أو مضاعفاتها.", "سياسة البيع والتحصيل والخصومات (مرفقة) تعتبر جزءاً لا يتجزأ من هذه التسعيرة."];
// قائمة 2026/12/01 كما في الورقة المعتمدة
const PL_SEED = () => {
  const G1 = "أسمدة نافكال حبيبية", G2 = "أسمدة نافكال ذوابة", G3 = "أسمدة نافكال معلقة", G4 = "أسمدة نافكال سائلة";
  const r = (grp, name, code, pack, whole, retail, unit) => ({ id: uid(), grp, name, code, pack, whole, retail, unit, per_unit: 1, prods: [] });
  return [
    r(G1, "23/23/صفر", "11323230", "50/25 كجم", 2760, 2860, "t"), r(G1, "5/18/18", "11318185", "50/25 كجم", 2660, 2760, "t"), r(G1, "17/12/12", "113121217", "25 كجم", 3160, 3260, "t"),
    r(G1, "2/صفر/50 + 17.5 كبريت", "1132050", "25 كجم", 3600, 3740, "t"), r(G1, "6/30/12", "11312306", "50/25 كجم", 2560, 3660, "t"), r(G1, "15/20/20", "113202015", "50/25 كجم", 3360, 3460, "t"),
    r(G1, "8/38/15", "11315388", "1000/50/25 كجم", 3560, 3660, "t"), r(G1, "19/28/11", "113112819", "50 كجم", 3560, 3660, "t"), r(G1, "6/40/16", "11316406", "25 كجم", 3560, 3660, "t"), r(G1, "6/40/14", "11314406", "25 كجم", 3560, 3660, "t"),
    r(G2, "نيتروهيوميك 40/صفر/5 + 1 هيوميك", "13340051", "25 كجم", 2560, 2640, "t"), r(G2, "سلفات بوتاسيوم ذواب (1/صفر/51 + 17.5 كبريت)", "1331051", "25 كجم", 3600, 3740, "t"), r(G2, "20/20/20 + مغنيسيوم", "133202020", "25 كجم", 5700, 5880, "t"),
    r(G2, "15/30/15", "133153015", "25 كجم", 5700, 5880, "t"), r(G2, "يوريا فوسفيت (17/44/صفر)", "13317440", "25 كجم", 6800, 6900, "t"), r(G2, "30/15/15", "133151530", "25 كجم", 5700, 5880, "t"),
    r(G2, "42/3/13", "133130342", "25 كجم", 4200, 4400, "t"), r(G2, "(MKP) 33/51/1", "13315133", "25 كجم", 7600, 7760, "t"), r(G2, "هيوميكال (10/صفر/10 + 54 هيوميك + 11 فولفيك)", "1331001054", "10 كجم", 120, 150, "pack"), r(G2, "أمينو أسيد (أحماض أمينية)", "133AM", "5 كجم", 90, 100, "pack"),
    r(G3, "18/25/25", "123252518S", "15 لتر", 110, 120, "pail"), r(G3, "18/25/25", "", "20 كجم", 100, 110, "pail"), r(G3, "صفر/34/52 (MKP)", "12305234S", "15 لتر", 130, 140, "pail"), r(G3, "صفر/34/52 (MKP)", "", "20 كجم", 115, 130, "pail"), r(G3, "صفر/صفر/50", "1230050S", "15 لتر", 75, 90, "pail"),
    r(G4, "نافكال سولت (معالج الملوحة) 15+0/0/25 Cao", "123150025Cao", "20 لتر", 100, 110, "can"), r(G4, "8/52/2", "1232528L", "20 لتر", 140, 150, "can"), r(G4, "8/52/2", "", "24 كجم", 120, 130, "can"),
    r(G4, "نافكال حامض فوسفوريك (0/85/0) P2O5", "1230850L", "20 لتر", 160, 170, "can"), r(G4, "نافكال حامض فوسفوريك (0/85/0) P2O5", "", "24 كجم", 135, 145, "can"), r(G4, "نافكال حامض فوسفوريك (0/85/0) H3Po4", "", "24 كجم", 115, 125, "can"),
    r(G4, "هيوميك أسيد 12%", "123HL", "20 لتر", 120, 130, "can"), r(G4, "3/75/5 P2O5", "1235753L", "20 لتر", 160, 170, "can"), r(G4, "3/75/5 P2O5", "", "24 كجم", 135, 145, "can"), r(G4, "3/75/5 H3PO4", "", "25 كجم", 105, 115, "can"),
    r(G4, "حامض فوسفوريك سائل (0/85/0 + مغ) الفوسفور على شكل H3Po4", "1230850MG20L", "20 لتر", 140, 150, "gallon"), r(G4, "7/7/10 + ع.ن لنباتات الزينة", "1231077L15", "كرتون", 165, 175, "carton")
  ];
};
const plAll = () => Store.list("plist").filter(x => x.id !== "cfg").sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
const plCurrent = () => plAll().find(x => x.status === "published") || null;
const plSeenKey = () => "pf-pl-seen-" + (me ? me.email : "");
const plUnseen = () => { const c = plCurrent(); if (!c) return false; try { return localStorage.getItem(plSeenKey()) !== c.id + "@" + (c.published_at || ""); } catch (e) { return false; } };
const plMarkSeen = () => { const c = plCurrent(); if (c) try { localStorage.setItem(plSeenKey(), c.id + "@" + (c.published_at || "")); } catch (e) {} };

/* ---------- الربط بمنتجات الموقع ---------- */
const packKgOfText = t => { const m = toLatinDigits(t).match(/(\d+(?:\.\d+)?)\s*(كجم|كغ|kg)/i); return m ? [...toLatinDigits(t).matchAll(/(\d+(?:\.\d+)?)/g)].map(x => +x[1]) : []; };
const packLOfText = t => { const m = toLatinDigits(t).match(/(\d+(?:\.\d+)?)\s*(لتر|ltr|l)\b/i); return m ? +m[1] : 0; };
function plAutoLink(items) {
  const P = Store.list("products"), used = new Set(items.flatMap(i => i.prods || []));
  let lastCode = "";
  items.forEach(it => {
    if (it.code) lastCode = it.code;
    if ((it.prods || []).length) return;
    const code = codeKey(it.code), base = codeKey(it.code || lastCode); let hit = [];
    const kgs = packKgOfText(it.pack), lt = packLOfText(it.pack);
    if (code) {
      const ex = P.find(p => codeKey(p.code) === code);
      if (it.unit === "t") hit = P.filter(p => codeKey(p.code) === code || (codeKey(p.code).startsWith(code) && codeKey(p.code).length - code.length <= 3 && (!kgs.length || kgs.includes(num(p.pack_kg)))));
      else if (ex) hit = [ex];
      else hit = P.filter(p => codeKey(p.code).startsWith(code) && ((lt && packLitersOf(p) === lt) || (kgs.length && kgs.includes(num(p.pack_kg)))));
    } else if (base) {
      hit = P.filter(p => codeKey(p.code).startsWith(base) && codeKey(p.code) !== base && kgs.includes(num(p.pack_kg)) && !used.has(p.code));
      if (hit.length !== 1) hit = [];
    }
    it.prods = hit.map(p => p.code); hit.forEach(p => used.add(p.code));
  });
  return items;
}
// سعر الكيلو للمنتج من بند القائمة
function plPerKg(it, p, k) {
  const v = num(it[k]); if (!v || !p) return null;
  if (it.unit === "t") return v / 1000;
  if (it.unit === "kg") return v;
  if (it.unit === "l") return kgFromLiters(p, 1) ? v / kgFromLiters(p, 1) : null;
  const kg = num(p.pack_kg) * (num(it.per_unit) || 1); return kg ? v / kg : null;
}
// أحدث سعر بيع لكل منتج في الموقع (من القائمة المنشورة)
function plPriceMap(list) {
  const out = new Map(); const L0 = list || plCurrent(); if (!L0) return out;
  (L0.items || []).forEach(it => (it.prods || []).forEach(code => { const p = Store.get("products", code); if (!p || out.has(code)) return; out.set(code, { item: it, whole: plPerKg(it, p, "whole"), retail: plPerKg(it, p, "retail") }); }));
  return out;
}

/* ============================ عرض القائمة الحالية ============================ */
let PLV = null; // القائمة المعروضة/المعدلة
VIEW_FN["plist/list"] = (m) => {
  const cur = plCurrent(), all = plAll();
  const show = PLV && Store.get("plist", PLV) ? Store.get("plist", PLV) : (cur || (canPL() ? all[0] : null));
  if (cur && show && show.id === cur.id) plMarkSeen();
  if (typeof branchBadges === "function") branchBadges();
  m.innerHTML = `<div class="card"><h2>💲 ${L("قائمة أسعار المنتجات", "Product price list")} ${show ? `<span class="tag ${show.status === "published" ? "green" : "amber"}">${show.status === "published" ? "📢 " + L("منشورة للفروع", "Published") : "📝 " + L("مسودة", "Draft")}</span> <span class="note">${esc(show.date)}${show.appr_date ? ` • ${L("اعتماد", "approved")} ${esc(show.appr_date)}` : ""}${show.published_by ? " • " + esc(show.published_by) : ""}</span>` : ""}
      <span class="act">${canPL() ? `<button class="btn sm green" id="plNew">➕ ${cur ? L("تعديل الأسعار (نسخة جديدة)", "Edit prices (new version)") : L("إنشاء القائمة", "Create list")}</button>${show && show.status === "draft" ? `<button class="btn sm" id="plEd">✏️ ${L("تعديل المسودة", "Edit draft")}</button>` : ""}<button class="btn sm ghost" id="plTpl">📥 ${L("ملف تحديث الأسعار (Excel)", "Price update file (Excel)")}</button><button class="btn sm ghost" id="plImp">📤 ${L("استيراد", "Import")}</button>` : ""}
      ${show && can("x.export") ? `<button class="btn sm ghost" id="plPdf">📕 PDF</button><button class="btn sm ghost" id="plPr">🖨️</button><button class="btn sm ghost" id="plX">📗 Excel</button>` : ""}${show && can("x.whatsapp") ? `<button class="btn sm wa" id="plWa">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}</span></h2>
    ${all.length > 1 && canPL() ? `<div class="toolbar"><label>${L("الإصدار", "Version")} <select id="plSel">${all.map(x => `<option value="${esc(x.id)}" ${show && x.id === show.id ? "selected" : ""}>${esc(x.date)}${x.appr_date ? " (" + L("اعتماد", "appr.") + " " + esc(x.appr_date) + ")" : ""} — ${x.status === "published" ? L("منشورة", "published") : L("مسودة", "draft")}${cur && x.id === cur.id ? " ★" : ""}</option>`).join("")}</select></label></div>` : ""}
    ${!show ? `<div class="empty">${canPL() ? L("لا توجد قائمة أسعار بعد — اضغط «إنشاء القائمة» (تبدأ بقائمة 2026/12/01)", "No price list yet") : L("لم تُنشر قائمة أسعار بعد", "No price list published yet")}</div>` : `<div id="plT"></div>`}</div>`;
  if (show) {
    const prev = all.find(x => x.status === "published" && x.date < show.date && x.id !== show.id);
    const old = it => prev && (prev.items || []).find(x => x.name === it.name && x.pack === it.pack && x.code === it.code);
    const chg = (it, k) => { const o = old(it); return o && num(o[k]) !== num(it[k]) ? ` <small style="color:${num(it[k]) > num(o[k]) ? "#b8452c" : "#217a48"}">${num(it[k]) > num(o[k]) ? "▲" : "▼"} ${fmt(o[k])}</small>` : ""; };
    const rows = (show.items || []).map((it, i) => ({ ...it, n: i + 1, unitN: plUnitName(it.unit), linked: (it.prods || []).join("، ") }));
    const cols = [{ k: "grp", t: L("النوع", "Type") }, { k: "name", t: L("المركب", "Compound") }, { k: "code", t: L("الكود", "Code"), f: r => `<code>${esc(r.code)}</code>` }, { k: "pack", t: L("العبوة", "Pack") }, { k: "whole", t: L("جملة", "Wholesale"), n: 1, d: 2, f: r => `<b>${fmt(r.whole, 2)}</b> <small class="note">${L("ريال", "SAR")}/${esc(r.unitN)}</small>${chg(r, "whole")}` }, { k: "retail", t: L("قطاعي", "Retail"), n: 1, d: 2, f: r => `<b>${fmt(r.retail, 2)}</b> <small class="note">${L("ريال", "SAR")}/${esc(r.unitN)}</small>${chg(r, "retail")}` }, { k: "unitN", t: L("الوحدة", "Unit") }];
    if (canPL()) cols.push({ k: "linked", t: L("المنتجات المرتبطة في الموقع", "Linked site products"), f: r => r.linked ? `<small>${esc(r.linked)}</small>` : `<span class="tag amber">${L("غير مرتبط", "Not linked")}</span>` });
    mountTable($("plT"), cols, rows);
    const file = `Price_List_${show.date}`;
    if ($("plPdf")) $("plPdf").onclick = () => savePdf(withDoc(() => plDocHtml(show)), file);
    if ($("plPr")) $("plPr").onclick = () => printDoc(withDoc(() => plDocHtml(show)));
    if ($("plX")) $("plX").onclick = () => exportXlsx(file, cols.map(c => ({ ...c, f: null })), rows, `${L("أسعار المركبات في", "Prices as of")} ${show.date}`);
    if ($("plWa")) $("plWa").onclick = () => sendWhatsApp(withDoc(() => plDocHtml(show)), file, `${L("قائمة أسعار المركبات", "Price list")} ${show.date}`, "");
  }
  if ($("plSel")) $("plSel").onchange = () => { PLV = $("plSel").value; route(true); };
  if ($("plNew")) $("plNew").onclick = () => plEdit(null);
  if ($("plEd")) $("plEd").onclick = () => plEdit(show.id);
  if ($("plTpl")) $("plTpl").onclick = () => plTemplate(show || { date: today(), items: plAutoLink(PL_SEED()) });
  if ($("plImp")) $("plImp").onclick = async () => { const f = await pickFile(".xlsx,.xls"); if (f) await plImport(f); };
};

/* ---------- تعديل القائمة ---------- */
function plEdit(id, pre) {
  const base = id ? Store.get("plist", id) : (pre || plCurrent());
  const L0 = id ? JSON.parse(JSON.stringify(base)) : { id: null, date: today(), status: "draft", title: plCfg().title, appr_date: "", notes: base ? [...(base.notes || plCfg().notes || PL_NOTES)] : [...(plCfg().notes || PL_NOTES)], items: base ? JSON.parse(JSON.stringify(base.items || [])).map(x => ({ ...x, id: x.id || uid() })) : plAutoLink(PL_SEED()) };
  if (pre && !id) { L0.items = pre.items; if (pre.date) L0.date = pre.date; if (pre.notes) L0.notes = pre.notes; }
  const prods = productsSorted().map(p => ({ code: p.code, name: p.name, add_code: p.add_code || "", sub: [p.pack, p.grp].filter(Boolean).join(" • ") }));
  const b = openDlg(`💲 ${id ? L("تعديل قائمة الأسعار", "Edit price list") : L("قائمة أسعار جديدة", "New price list")}`, `
    <div class="form f4"><div><label>${L("سارية من (تاريخ القائمة)", "Effective date")}</label><input type="date" id="peD" value="${esc(L0.date)}"></div><div><label>${L("تاريخ اعتماد القائمة (يدوي)", "Approval date (manual)")}</label><input type="date" id="peAD" value="${esc(L0.appr_date || "")}"></div><div class="w2"><label>${L("العنوان", "Title")}</label><input id="peT" value="${esc(L0.title || plCfg().title)}"></div></div>
    <div class="tw mt" style="max-height:56vh"><table class="lines" style="width:100%"><thead><tr><th>${L("النوع", "Type")}</th><th>${L("المركب", "Compound")}</th><th>${L("الكود", "Code")}</th><th>${L("العبوة", "Pack")}</th><th>${L("جملة", "Wholesale")}</th><th>${L("قطاعي", "Retail")}</th><th>${L("الوحدة", "Unit")}</th><th>${L("عبوات/وحدة", "Packs/unit")}</th><th>${L("منتجات الموقع", "Site products")}</th><th></th></tr></thead><tbody id="peL"></tbody></table></div>
    <div class="row mt"><button class="btn sm ghost" id="peAdd">➕ ${L("بند", "Row")}</button><button class="btn sm ghost" id="peAuto">🔗 ${L("ربط تلقائي بالمنتجات", "Auto-link products")}</button><span class="sp"></span><span class="note">${L("الأسعار بالريال لكل وحدة (طن / عبوة / سطل / جركن…)", "Prices in SAR per unit")}</span></div>
    <div class="form mt"><div class="full"><label>${L("ملاحظات أسفل القائمة (سطر لكل ملاحظة)", "Footer notes (one per line)")}</label><textarea id="peN" rows="4">${esc((L0.notes || []).join("\n"))}</textarea></div></div>
    <div class="foot">${id && L0.status === "draft" ? `<button class="btn red" id="peDel">🗑️</button><span class="sp"></span>` : ""}<button class="btn ghost" onclick="closeDlg()">${L("إلغاء", "Cancel")}</button><button class="btn" id="peSv">💾 ${L("حفظ كمسودة", "Save draft")}</button><button class="btn green" id="pePub">📢 ${L("حفظ ونشر للفروع", "Save & publish to branches")}</button></div>`, "wide");
  const draw = () => {
    $("peL").innerHTML = L0.items.map((it, i) => `<tr><td><input data-i="${i}" data-k="grp" value="${esc(it.grp || "")}" style="width:130px"></td><td><input data-i="${i}" data-k="name" value="${esc(it.name || "")}" style="width:100%;min-width:180px"></td><td><input class="ltr" data-i="${i}" data-k="code" value="${esc(it.code || "")}" style="width:110px"></td><td><input data-i="${i}" data-k="pack" value="${esc(it.pack || "")}" style="width:100px"></td>
      <td><input class="q" style="width:80px" inputmode="decimal" data-i="${i}" data-k="whole" value="${esc(it.whole ?? "")}"></td><td><input class="q" style="width:80px" inputmode="decimal" data-i="${i}" data-k="retail" value="${esc(it.retail ?? "")}"></td>
      <td><select data-i="${i}" data-k="unit">${PL_UNITS().map(u => `<option value="${u[0]}" ${it.unit === u[0] ? "selected" : ""}>${esc(u[1])}</option>`).join("")}</select></td><td><input class="q" style="width:56px" data-i="${i}" data-k="per_unit" value="${esc(it.per_unit || 1)}"></td>
      <td>${(it.prods || []).map((c, j) => `<span class="tag">${esc(c)} <a href="#" data-rm="${i}.${j}">✕</a></span>`).join(" ")}<input class="ipk-in" data-pk="${i}" placeholder="➕" style="width:70px"></td><td><button class="btn xs red" data-x="${i}">✕</button></td></tr>`).join("");
    $$("[data-k]", b).forEach(x => x.onchange = () => { const it = L0.items[+x.dataset.i], k = x.dataset.k; it[k] = ["whole", "retail", "per_unit"].includes(k) ? num(x.value) : x.value.trim(); });
    $$("[data-x]", b).forEach(x => x.onclick = () => { L0.items.splice(+x.dataset.x, 1); draw(); });
    $$("[data-rm]", b).forEach(x => x.onclick = e => { e.preventDefault(); const [i, j] = x.dataset.rm.split(".").map(Number); L0.items[i].prods.splice(j, 1); draw(); });
    $$("[data-pk]", b).forEach(x => itemPicker(x, prods, it => { const t = L0.items[+x.dataset.pk]; t.prods = [...new Set([...(t.prods || []), it.code])]; draw(); }));
  };
  draw();
  $("peAdd").onclick = () => { const last = L0.items[L0.items.length - 1] || {}; L0.items.push({ id: uid(), grp: last.grp || "", name: "", code: "", pack: "", whole: 0, retail: 0, unit: last.unit || "t", per_unit: 1, prods: [] }); draw(); };
  $("peAuto").onclick = () => { plAutoLink(L0.items); draw(); toast(L(`✓ مرتبط: ${L0.items.filter(x => (x.prods || []).length).length} من ${L0.items.length}`, "✓ Linked")); };
  if ($("peDel")) $("peDel").onclick = async () => { if (!await ask(L("حذف هذه المسودة؟", "Delete draft?"))) return; await Store.del("plist", L0.id); closeDlg(); PLV = null; route(true); };
  const save = async pub => {
    L0.items = L0.items.filter(x => String(x.name || "").trim());
    Object.assign(L0, { date: $("peD").value || today(), appr_date: $("peAD").value || "", title: $("peT").value.trim() || "أسعار المركبات", notes: $("peN").value.split("\n").map(x => x.trim()).filter(Boolean) });
    if (!L0.id) { const n = await Store.next("plist-" + L0.date.slice(0, 4)); L0.id = `PL-${L0.date}-${n}`; L0.created_by = me.full_name; L0.created_at = nowIso(); }
    if (pub) Object.assign(L0, { status: "published", published_by: me.full_name, published_email: me.email, published_at: nowIso() });
    await Store.put("plist", L0); await Store.log(pub ? "publish" : "update", "plist", L0.id, `${L0.items.length} ${L("صنف", "items")}${pub ? " • " + L("نشر للفروع", "published") : ""}`);
    closeDlg(); PLV = L0.id; toast(pub ? L("📢 تم نشر قائمة الأسعار — تظهر لكل الفروع الآن", "📢 Published to all branches") : L("✓ تم الحفظ", "✓ Saved"), 4000);
    if (location.hash !== "#plist/list") go("plist", "list"); else route(true);
  };
  $("peSv").onclick = () => save(false); $("pePub").onclick = () => save(true);
}

/* ---------- ملف التحديث (Excel) ---------- */
const PL_H = ["النوع\nType", "المركب\nCompound", "الكود\nCode", "العبوة\nPack", "سعر الجملة\nWholesale price", "سعر القطاعي\nRetail price", "الوحدة (طن/عبوة/سطل/جركن/جالون/كرتون/كجم/لتر)\nUnit (t/pack/pail/can/gallon/carton/kg/L)", "عبوات في الوحدة\nPacks per unit", "أكواد منتجات الموقع المرتبطة (يفصل بينها ،)\nLinked site product codes"];
function plTemplate(Lx) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const aoa = [["أسعار المركبات في / Price list as of", Lx.date], [], PL_H, ...(Lx.items || []).map(it => [it.grp, it.name, it.code, it.pack, num(it.whole), num(it.retail), (PL_UNITS().find(u => u[0] === it.unit) || [, it.unit])[1], num(it.per_unit) || 1, (it.prods || []).join("، ")]), [], ["ملاحظات القائمة: / Notes:"], ...(Lx.notes || PL_NOTES).map(n => [n, PL_NOTES.indexOf(n) >= 0 ? PL_NOTES_EN[PL_NOTES.indexOf(n)] : ""])];
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = [{ wch: 20 }, { wch: 44 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 32 }];
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(wb, ws, "قائمة الأسعار Price list");
  XLSX.writeFile(wb, `Price_List_Update_${today()}.xlsx`); Store.log("export", "plist", Lx.id || "", "template");
  toast(L("✓ عدّل الأسعار في الملف ثم استورده — ستُفتح كمسودة للمراجعة قبل النشر", "✓ Edit prices then import"), 5000);
}
async function plImport(file) {
  try {
    const wb = XLSX.read(await file.arrayBuffer());
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
    const hi = rows.findIndex(r => r.some(c => arNorm(c).includes("مركب")) && r.some(c => arNorm(c).includes("جمله")));
    if (hi < 0) throw new Error(L("لم أجد عناوين الأعمدة (المركب / سعر الجملة)", "Header row not found"));
    const h = rows[hi].map(arNorm), col = k => h.findIndex(x => x.includes(arNorm(k)));
    const c = { grp: col("النوع"), name: col("المركب"), code: col("الكود"), pack: col("العبوة"), whole: col("جملة"), retail: col("قطاعي"), unit: col("الوحدة"), per: col("عبوات في"), prods: col("منتجات الموقع") };
    const uOf = v => { const n = arNorm(v); const u = PL_UNITS().find(x => arNorm(x[1]) === n || x[0] === String(v).trim()); return u ? u[0] : /طن/.test(v) ? "t" : /جرك/.test(v) ? "can" : /سطل/.test(v) ? "pail" : /كرتون/.test(v) ? "carton" : /جالون/.test(v) ? "gallon" : /عبو/.test(v) ? "pack" : "t"; };
    const items = []; let i = hi + 1, grp = "";
    for (; i < rows.length; i++) {
      const r = rows[i], g = (k) => c[k] >= 0 ? r[c[k]] : "";
      if (String(r[0] || "").includes("ملاحظات")) break;
      if (!String(g("name")).trim()) continue;
      grp = String(g("grp")).trim() || grp;
      items.push({ id: uid(), grp, name: String(g("name")).trim(), code: String(g("code")).trim().replace(/^'+/, ""), pack: String(g("pack")).trim(), whole: num(g("whole")), retail: num(g("retail")), unit: uOf(g("unit")), per_unit: num(g("per")) || 1, prods: String(g("prods")).split(/[،,;\s]+/).map(x => x.trim()).filter(x => x && Store.get("products", x)) });
    }
    const notes = rows.slice(i + 1).map(r => String(r[0] || "").trim()).filter(Boolean);
    if (!items.length) throw new Error(L("لا توجد أصناف في الملف", "No items found"));
    const dv = rows[0] && rows[0][1]; let date = today();
    if (typeof dv === "number") { const d = new Date(Math.round((dv - 25569) * 864e5)); date = d.toISOString().slice(0, 10); } else if (/^\d{4}-\d{2}-\d{2}$/.test(String(dv).trim())) date = String(dv).trim();
    plAutoLink(items);
    toast(L(`✓ تم قراءة ${items.length} صنف — راجع ثم احفظ أو انشر`, `✓ ${items.length} items read — review then save`), 5000);
    plEdit(null, { items, date, notes: notes.length ? notes : null });
  } catch (e) { toast("⚠ " + (e.message || e), 6000); }
}

/* ---------- نموذج الطباعة: صفحة A4 واحدة، عربي + إنجليزي، ملاحظات + اعتماد الرئيس التنفيذي ---------- */
const PL_NOTES_EN = ["Prices are subject to market conditions, reviewed monthly, and change with raw-material prices and availability.", "Granular fertilizer prices are ex-factory Riyadh, except granular potassium sulphate.", "Soluble, liquid and suspension fertilizer prices are delivered to the Kingdom's regions, minimum 25 tonnes or multiples.", "The sales, collection and discount policy (attached) is an integral part of this price list."];
const PL_GRP_EN = { "أسمدة نافكال حبيبية": "Granular", "أسمدة نافكال ذوابة": "Soluble", "أسمدة نافكال معلقة": "Suspension", "أسمدة نافكال سائلة": "Liquid" };
function plDocHtml(Lx) {
  const both = DOCMODE !== "ar" && DOCMODE !== "en", en = DOCMODE === "en";
  const T = (ar, e) => en ? e : both ? `${ar}<small class="pl-en">${e}</small>` : ar;
  const groups = []; (Lx.items || []).forEach(it => { const g = groups.find(x => x.grp === it.grp); if (g) g.items.push(it); else groups.push({ grp: it.grp, items: [it] }); });
  const AR_U = { t: "طن", pack: "عبوة", pail: "سطل", can: "جركن", gallon: "جالون", carton: "كرتون", kg: "كجم", l: "لتر" }, EN_U = { t: "Tonne", pack: "Pack", pail: "Pail", can: "Can", gallon: "Gallon", carton: "Carton", kg: "kg", l: "L" };
  const uN = it => en ? (EN_U[it.unit] || it.unit) : both ? `${AR_U[it.unit] || it.unit} <small class="pl-en">${EN_U[it.unit] || it.unit}</small>` : (AR_U[it.unit] || it.unit);
  const pr = v => fmt(v, Math.round(num(v) * 100) % 100 ? 2 : 0);
  const packEn = t => String(t || "").replace(/كجم/g, "kg").replace(/لتر/g, "L").replace(/كرتون/g, "Carton");
  const PAL = ["#e8f3ec", "#e7f0f8", "#fbf3e2", "#f3eaf6", "#eaf4f3"];
  let n = 0;
  const body = groups.map((g, gi) => g.items.map((it, i) => `<tr style="background:${i % 2 ? "#fff" : "#fbfdfd"}">${i === 0 ? `<td rowspan="${g.items.length}" class="pl-g" style="background:${PAL[gi % PAL.length]}"><div>${esc(en ? (PL_GRP_EN[g.grp] || g.grp) : g.grp)}${both && PL_GRP_EN[g.grp] ? `<br><small>${PL_GRP_EN[g.grp]}</small>` : ""}</div></td>` : ""}<td class="pl-c">${++n}</td><td class="pl-nm">${esc(it.name)}</td><td class="pl-cd">${esc(it.code || "—")}</td><td class="pl-c">${esc(en ? packEn(it.pack) : it.pack || "")}</td><td class="pl-c">${uN(it)}</td><td class="pl-p">${pr(it.whole)}</td><td class="pl-p">${pr(it.retail)}</td></tr>`).join("")).join("");
  const notes = (Lx.notes && Lx.notes.length ? Lx.notes : plCfg().notes || PL_NOTES);
  const noteEn = t => { const k = PL_NOTES.indexOf(t); return k >= 0 ? PL_NOTES_EN[k] : ""; };
  const dateS = String(Lx.date).replace(/-/g, "/");
  const ttl = Lx.title || plCfg().title || "أسعار المركبات";
  const P = plCfg(), ceo = P.ceo_name || S().ceo_name || "";
  const apprS = Lx.appr_date ? String(Lx.appr_date).replace(/-/g, "/") : "";
  const html = docHtml(`${ttl} ${L("في", "as of")} ${dateS}`, `
    <div class="pl-band"><div><b>${en ? "Product Price List" : esc(ttl)}</b>${both ? `<span>Product Price List</span>` : ""}</div><div class="pl-dts"><div class="pl-dt">${T("تاريخ الاعتماد", "Approval date")}<b>${apprS ? esc(apprS) : "&nbsp;….../…../……"}</b></div><div class="pl-dt">${T("سارية اعتباراً من", "Effective from")}<b>${esc(dateS)}</b></div></div></div>
    <table class="pl-t"><thead><tr><th style="width:40px">${T("النوع", "Type")}</th><th style="width:22px">${en ? "#" : "م"}</th><th>${T("المركب", "Compound")}</th><th>${T("الكود", "Code")}</th><th>${T("العبوة", "Pack")}</th><th>${T("الوحدة", "Unit")}</th><th>${T("سعر الجملة", "Wholesale")}<small class="pl-en">${en ? "SAR" : both ? "ريال / SAR" : "ريال"}</small></th><th>${T("سعر القطاعي", "Retail")}<small class="pl-en">${en ? "SAR" : both ? "ريال / SAR" : "ريال"}</small></th></tr></thead><tbody>${body}</tbody></table>
    <div class="pl-bot">
      <div class="pl-notes"><div class="pl-nh">${T("ملاحظات", "Notes")}</div><ol>${notes.map(t => `<li>${en && noteEn(t) ? esc(noteEn(t)) : esc(t)}${both && noteEn(t) ? `<small class="pl-en">${esc(noteEn(t))}</small>` : ""}</li>`).join("")}</ol></div>
      <div class="pl-ceo"><div class="pl-nh">${en ? "CEO approval" : `اعتماد ${esc(P.ceo_title || "الرئيس التنفيذي")}`}${both ? `<small class="pl-en">CEO approval</small>` : ""}</div>${ceo ? `<div class="pl-cn">${esc(ceo)}</div>` : ""}<div class="pl-box">${P.show_sig && (P.ceo_sig || sigOf(emailByName(ceo))) ? `<img class="pl-sig" src="${P.ceo_sig || sigOf(emailByName(ceo))}" alt="">` : ""}${P.show_stamp && P.stamp ? `<img class="pl-stamp" src="${P.stamp}" alt="">` : ""}</div></div>
    </div>
    ${Lx.published_by && P.show_pub ? `<div class="pl-pub">${en ? "Prepared & published by" : both ? "أُعدت ونُشرت بواسطة / Prepared & published by" : "أُعدت ونُشرت بواسطة"}: <b>${esc(Lx.published_by)}</b>${Lx.published_at ? " • " + esc(dt(Lx.published_at)) : ""}</div>` : ""}`, { no: dateS, sub: Lx.status === "published" ? L("منشورة للفروع", "Published") : L("مسودة", "Draft") });
  return html.replace('<div class="doc"', '<div class="doc pl1" data-fit="1"');
}

/* ============================ الربحية ============================ */
const PRF = { u: "kg", q: "" };
VIEW_FN["fg/profit"] = (m) => {
  if (!(isAdmin() || can("v.cost"))) { m.innerHTML = `<div class="card"><div class="sum warn">🔒 ${L("لا تملك صلاحية عرض التكاليف", "No cost permission")}</div></div>`; return; }
  const cur = plCurrent(), pm = plPriceMap(cur);
  const fac = (p, u) => u === "kg" ? 1 : u === "t" ? 1000 : u === "pack" ? num(p.pack_kg) || null : null;
  const rows = productsSorted().filter(p => p.active !== false).map(p => {
    const f = defFormula(p.code), c = f ? formulaCost(f, p) : null, pr = pm.get(p.code), k = fac(p, PRF.u);
    const cost = c && k && c.matT > 0 ? c.kg * k : null, w = pr && pr.whole != null && k ? pr.whole * k : null, r = pr && pr.retail != null && k ? pr.retail * k : null;
    return { code: p.code, add_code: p.add_code || "", name: p.name, grp: p.grp, pack: p.pack, plname: pr ? `${pr.item.name} (${pr.item.pack})` : "", cost, whole: w, retail: r, mw: w && cost != null ? w - cost : null, mr: r && cost != null ? r - cost : null, pw: w && cost != null ? (w - cost) / w * 100 : null, pr2: r && cost != null ? (r - cost) / r * 100 : null, miss: c ? c.missing.length : 0 };
  }).filter(x => searchMatch(PRF.q, x.code, x.name, x.add_code, x.plname));
  const pc = v => v == null ? "—" : `<b style="color:${v < 0 ? "#b8452c" : v < 10 ? "#8a5a00" : "#217a48"}">${fmt(v, 1)}%</b>`;
  m.innerHTML = `<div class="card"><h2>📈 ${L("ربحية المنتجات (سعر البيع مقابل تكلفة الفورمة)", "Product profitability")} <span class="act">${exportBar("prf")}</span></h2>
    ${cur ? `<div class="sum">💲 ${L("الأسعار من قائمة", "Prices from list")} <b>${esc(cur.date)}</b> • ${L("مرتبط", "linked")} ${pm.size} ${L("منتج", "products")} <a href="#plist/list">${L("فتح قائمة الأسعار", "Open price list")}</a></div>` : `<div class="sum warn">⚠ ${L("لم تُنشر قائمة أسعار بعد", "No published price list")} — <a href="#plist/list">${L("إنشاء القائمة", "Create")}</a></div>`}
    <div class="toolbar"><input type="search" class="grow" id="prQ" value="${esc(PRF.q)}" placeholder="${L("بحث…", "Search…")}"><label>${L("السعر والتكلفة لكل", "Per")} <select id="prU"><option value="kg">${L("كيلو", "kg")}</option><option value="pack" ${PRF.u === "pack" ? "selected" : ""}>${L("عبوة", "pack")}</option><option value="t" ${PRF.u === "t" ? "selected" : ""}>${L("طن", "tonne")}</option></select></label></div>
    <p class="note">${L("التكلفة = تكلفة الفورمة الافتراضية من أسعار الخامات (شاشة التكاليف). الهامش = (سعر البيع − التكلفة) ÷ سعر البيع. الأسعار كما في القائمة (بدون الضريبة).", "Cost = default formula cost. Margin = (price − cost) ÷ price.")}</p><div id="prT"></div></div>`;
  const d = PRF.u === "kg" ? 3 : 2;
  const cols = [{ k: "code", t: L("كود المنتج", "Code"), f: r => `<code>${esc(r.code)}</code>` }, { k: "add_code", t: L("الكود الإضافي", "Extra code") }, { k: "name", t: L("المنتج", "Product"), f: r => `<span dir="ltr">${esc(r.name)}</span>` }, { k: "plname", t: L("بند القائمة", "Price list item") }, { k: "cost", t: L("التكلفة", "Cost"), n: 1, d, f: r => r.cost == null ? "—" : fmt(r.cost, d) + (r.miss ? ` <span class="tag amber" title="${L("خامات بدون سعر", "missing prices")}">${r.miss}</span>` : "") }, { k: "whole", t: L("سعر الجملة", "Wholesale"), n: 1, d }, { k: "mw", t: L("ربح الجملة", "Wholesale profit"), n: 1, d }, { k: "pw", t: L("هامش الجملة %", "Wholesale margin %"), n: 1, d: 1, f: r => pc(r.pw) }, { k: "retail", t: L("سعر القطاعي", "Retail"), n: 1, d }, { k: "mr", t: L("ربح القطاعي", "Retail profit"), n: 1, d }, { k: "pr2", t: L("هامش القطاعي %", "Retail margin %"), n: 1, d: 1, f: r => pc(r.pr2) }];
  mountTable($("prT"), cols, rows, { rowCls: r => r.whole == null ? "off" : "" });
  $("prQ").oninput = debounce(() => { PRF.q = $("prQ").value.trim(); route(true); }, 400);
  $("prU").onchange = () => { PRF.u = $("prU").value; route(true); };
  wireExport(m, "prf", () => ({ title: L("ربحية المنتجات", "Product profitability"), sub: cur ? `${L("قائمة أسعار", "Price list")} ${cur.date} • ${L("لكل", "per")} ${PRF.u}` : "", file: "Profitability", cols: cols.map(c => ({ ...c, f: null })), rows }));
};

/* ============================ إعدادات قائمة الأسعار ============================ */
// صورة الختم: نحذف الخلفية البيضاء ونصغر الحجم ونحافظ على اللون
async function plImgFile(kind) {
  const f = await pickFile("image/*"); if (!f) return null;
  const img = new Image(); img.src = URL.createObjectURL(f); await img.decode();
  const k = Math.min(1, 420 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
  const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0, cv.width, cv.height);
  if (kind === "sig" && typeof sigFromCanvas === "function") return sigFromCanvas(cv);
  const d = cx.getImageData(0, 0, cv.width, cv.height), px = d.data;
  for (let i = 0; i < px.length; i += 4) { const mn = Math.min(px[i], px[i + 1], px[i + 2]); if (mn > 225) px[i + 3] = 0; else if (mn > 190) px[i + 3] = Math.round(px[i + 3] * (225 - mn) / 35); }
  cx.putImageData(d, 0, 0); return cv.toDataURL("image/png");
}
VIEW_FN["plist/settings"] = (m) => {
  VIEW_LIVE = false;
  if (!canPL()) { m.innerHTML = `<div class="card empty">${L("غير مسموح", "Not allowed")}</div>`; return; }
  const c = plCfg(); const cur = plCurrent() || plAll()[0];
  const draw = () => {
    m.innerHTML = `<div class="card"><h2>⚙️ ${L("إعدادات قائمة الأسعار", "Price list settings")} <span class="act">${cur ? `<button class="btn sm ghost" id="psEd">✏️ ${L("تعديل القائمة الحالية", "Edit current list")}</button><button class="btn sm ghost" id="psPv">👁️ ${L("معاينة PDF", "Preview PDF")}</button>` : ""}<button class="btn sm green" id="psSv">💾 ${L("حفظ", "Save")}</button></span></h2>
      <div class="form f3">
        <div><label>${L("عنوان القائمة الافتراضي", "Default title")}</label><input id="psT" value="${esc(c.title || "")}"></div>
        <div><label>${L("صفة المعتمد", "Approver title")}</label><input id="psCT" value="${esc(c.ceo_title || "")}"></div>
        <div><label>${L("اسم المعتمد (اختياري)", "Approver name (optional)")}</label><input id="psCN" value="${esc(c.ceo_name || "")}"></div>
        <div class="full"><label>${L("الملاحظات الافتراضية أسفل القائمة (سطر لكل ملاحظة)", "Default footer notes (one per line)")}</label><textarea id="psN" rows="4">${esc((c.notes || PL_NOTES).join("\n"))}</textarea></div>
      </div></div>
      <div class="pl-setg">
        <div class="card"><h2>✍️ ${L("توقيع المعتمد", "Approver signature")}</h2>
          <div class="pl-prev">${c.ceo_sig ? `<img src="${c.ceo_sig}">` : `<span class="note">${L("لا يوجد توقيع — المربع يُطبع فارغاً للتوقيع يدوياً", "No signature — box prints empty")}</span>`}</div>
          <div class="row mt"><button class="btn sm ghost" id="psSig">📤 ${L("رفع صورة التوقيع", "Upload signature")}</button>${c.ceo_sig ? `<button class="btn sm red" id="psSigX">🗑️</button>` : ""}<span class="sp"></span><label class="chk"><input type="checkbox" id="psShS" ${c.show_sig ? "checked" : ""}> ${L("إظهار التوقيع في القائمة", "Show on list")}</label></div></div>
        <div class="card"><h2>🔵 ${L("الختم", "Stamp")}</h2>
          <div class="pl-prev">${c.stamp ? `<img src="${c.stamp}">` : `<span class="note">${L("لا يوجد ختم — المربع يُطبع فارغاً للختم يدوياً", "No stamp — box prints empty")}</span>`}</div>
          <div class="row mt"><button class="btn sm ghost" id="psSt">📤 ${L("رفع صورة الختم", "Upload stamp")}</button>${c.stamp ? `<button class="btn sm red" id="psStX">🗑️</button>` : ""}<span class="sp"></span><label class="chk"><input type="checkbox" id="psShT" ${c.show_stamp ? "checked" : ""}> ${L("إظهار الختم في القائمة", "Show on list")}</label></div></div>
        <div class="card"><h2>📄 ${L("خيارات الطباعة", "Print options")}</h2>
          <label class="chk"><input type="checkbox" id="psShP" ${c.show_pub ? "checked" : ""}> ${L("إظهار سطر «أُعدت ونُشرت بواسطة» أسفل القائمة", "Show 'Prepared & published by' line")}</label>
          <p class="note">${L("مربع اعتماد الرئيس التنفيذي يُطبع فارغاً إلا إذا فعّلت إظهار التوقيع أو الختم. تاريخ الاعتماد يُكتب يدوياً في نافذة تعديل القائمة ويظهر في العنوان، وهو مستقل عن تاريخ الطباعة أو التصدير.", "The CEO box prints empty unless signature/stamp is enabled. The approval date is set manually in the list editor.")}</p></div>
      </div>`;
    const grab = () => Object.assign(c, { title: $("psT").value.trim() || PL_CFG_DEF.title, ceo_title: $("psCT").value.trim() || PL_CFG_DEF.ceo_title, ceo_name: $("psCN").value.trim(), notes: $("psN").value.split("\n").map(x => x.trim()).filter(Boolean), show_sig: $("psShS").checked, show_stamp: $("psShT").checked, show_pub: $("psShP").checked });
    $("psSig").onclick = async () => { grab(); const d = await plImgFile("sig"); if (d) { c.ceo_sig = d; c.show_sig = true; draw(); } };
    $("psSt").onclick = async () => { grab(); const d = await plImgFile("stamp"); if (d) { c.stamp = d; c.show_stamp = true; draw(); } };
    if ($("psSigX")) $("psSigX").onclick = () => { grab(); c.ceo_sig = ""; c.show_sig = false; draw(); };
    if ($("psStX")) $("psStX").onclick = () => { grab(); c.stamp = ""; c.show_stamp = false; draw(); };
    $("psSv").onclick = async () => { grab(); await Store.put("plist", { ...c, id: "cfg" }); await Store.log("update", "plist", "cfg", L("إعدادات قائمة الأسعار", "Price list settings")); toast(L("✓ تم حفظ الإعدادات", "✓ Saved")); };
    if ($("psEd")) $("psEd").onclick = () => { if (cur.status === "draft") plEdit(cur.id); else plEdit(null); };
    if ($("psPv")) $("psPv").onclick = async () => { grab(); const old = Store.get("plist", "cfg"); DB_PLCFG_TMP = c; try { await savePdf(withDoc(() => plDocHtml(cur)), `Price_List_${cur.date}_preview`); } finally { DB_PLCFG_TMP = null; } };
  };
  draw();
};
let DB_PLCFG_TMP = null;
