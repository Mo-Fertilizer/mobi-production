"use strict";
/* =====================================================================
   نظام الإنتاج والمخازن — النواة: أدوات، تخزين، دخول، تنقل، مؤثرات
   ===================================================================== */
const CFG = window.PF_CONFIG || {};
const CLOUD = !!(CFG.SUPABASE_URL && CFG.SUPABASE_KEY && window.supabase);
const sb = CLOUD ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY) : null;
const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
let LANG = (() => { try { return localStorage.getItem("pf-lang") || "ar"; } catch (e) { return "ar"; } })();
// DOCMODE: لغة النماذج المصدرة (both = عربي + إنجليزي، en، ar). LDICT يحفظ كل نص وترجمته لترجمة عناوين الأعمدة عند التصدير
let DOCMODE = null;
const LDICT = new Map();
const L = (ar, en) => {
  if (en == null || en === ar) return ar;
  if (!LDICT.has(ar)) { LDICT.set(ar, [ar, en]); LDICT.set(en, [ar, en]); }
  if (DOCMODE === "both") return BIJ(ar, en);
  if (DOCMODE === "en") return en;
  if (DOCMODE === "ar") return ar;
  return LANG === "en" ? en : ar;
};
const docLang = () => { const v = (typeof S === "function" && Store.get("settings", "main")?.doc_lang) || "both"; return v; };
function withDoc(fn) { const prev = DOCMODE; DOCMODE = docLang(); try { return fn(); } finally { DOCMODE = prev; } }
// ترجمة نص جاهز (عنوان عمود مثلاً) حسب لغة النماذج
function BI(t) { const p = LDICT.get(String(t)); const m = DOCMODE || docLang(); if (!p) return t; return m === "en" ? p[1] : m === "ar" ? p[0] : BIJ(p[0], p[1]); }
// دمج النصين مع عزل اتجاه كل منهما حتى لا تختلط الكلمات العربية والإنجليزية
const BIJ = (ar, en) => `\u2068${ar}\u2069 / \u2068${en}\u2069`;
const docDir = () => (DOCMODE === "en" || (DOCMODE !== "ar" && DOCMODE !== "both" && LANG === "en")) ? "ltr" : (DOCMODE === "both" && LANG === "en" ? "ltr" : "rtl");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// يقبل الأرقام العربية (٠١٢…) والفارسية والفاصلة العشرية العربية
const toLatinDigits = v => String(v ?? "").replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x6F0).replace(/\u066B/g, ".").replace(/[\u066C\u060C]/g, ",");
const num = v => { const n = parseFloat(toLatinDigits(v).replace(/,/g, "").replace(/\s/g, "")); return isFinite(n) ? n : 0; };
const fmt = (n, d = 0) => (n == null || n === "" || !isFinite(n)) ? "" : Number(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 });
const fmt2 = n => fmt(n, 2);
const round = (n, d = 3) => Math.round(num(n) * 10 ** d) / 10 ** d;
const pad = (n, w) => String(n).padStart(w, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`; };
const monthStart = () => today().slice(0, 8) + "01";
const yearStart = () => today().slice(0, 5) + "01-01";
const nowIso = () => new Date().toISOString();
const dt = iso => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? iso : d.toLocaleString(LANG === "en" ? "en-GB" : "ar-EG-u-nu-latn", { dateStyle: "short", timeStyle: "short" }); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const norm = s => String(s ?? "").toUpperCase().replace(/[\s\-_/().+]+/g, "");
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
async function sha256(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }

function toast(msg, ms = 2600) { const t = $("toast"); t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add("hidden"), ms); }
function openDlg(title, html, cls = "", which = "dlg") {
  const d = $(which); d.className = cls; $(which + "T").textContent = title; $(which + "B").innerHTML = html;
  if (!d.open) d.showModal(); $(which + "B").scrollTop = 0; return $(which + "B");
}
const closeDlg = (which = "dlg") => { const d = $(which); if (d.open) d.close(); };
function ask(msg) { return Promise.resolve(window.confirm(msg)); }
function askText(msg, def = "") { return Promise.resolve(window.prompt(msg, def)); }

/* ---------- المجموعات ووحدات القياس ---------- */
const GROUPS = ["Granular", "Liquid", "Soluble"];
const GROUP_AR = { Granular: "محبب Granular", Liquid: "سائل Liquid", Soluble: "ذائب Soluble" };
const grpName = g => LANG === "en" ? g : (GROUP_AR[g] || g || "—");
const TYP = { raw: ["خام", "Raw"], pack: ["تعبئة", "Packing"], water: ["ماء (لا يصرف)", "Water (not issued)"] };
const typName = t => L(...(TYP[t] || [t, t]));

/* =====================================================================
   التخزين: سحابي (Supabase) أو محلي (هذا المتصفح)
   ===================================================================== */
const TABLES = ["settings", "products", "formulas", "materials", "orders", "moves", "requests", "addcodes", "reviews", "plans", "erp_bal", "sync", "purchase", "prices", "signatures", "branches", "breq", "comm", "plist", "inv", "brep"];
const DB = { t: {}, users: [], ready: false };
TABLES.forEach(t => DB.t[t] = new Map());
const LKEY = "pf-db-v1";

const Local = {
  read() { try { return JSON.parse(localStorage.getItem(LKEY) || "null"); } catch (e) { return null; } },
  write(o) { try { localStorage.setItem(LKEY, JSON.stringify(o)); } catch (e) { toast(L("تعذر الحفظ في المتصفح: المساحة ممتلئة", "Browser storage full")); } },
  snapshot() {
    const o = { tables: {}, users: DB.users, counters: (this.read() || {}).counters || {}, audit: (this.read() || {}).audit || [] };
    TABLES.forEach(t => o.tables[t] = Object.fromEntries(DB.t[t]));
    return o;
  },
  async load() {
    let o = this.read();
    if (!o) {
      o = { tables: {}, users: [{ email: "admin", full_name: "المدير", role: "admin", perms: [], active: true, pass: await sha256("pf:523") }], counters: {}, audit: [] };
      this.write(o);
    }
    TABLES.forEach(t => { DB.t[t] = new Map(Object.entries((o.tables || {})[t] || {})); });
    DB.users = o.users || [];
  }
};

const Store = {
  list: t => [...DB.t[t].values()],
  get: (t, id) => DB.t[t].get(String(id)),
  async load() {
    if (!CLOUD) { await Local.load(); DB.ready = true; return; }
    TABLES.forEach(t => DB.t[t] = new Map());
    // أول صفحة مع العدد الكلي ثم باقي الصفحات بالتوازي (أسرع كثيراً من التحميل صفحة بعد صفحة)
    const page = (from, cnt) => sb.from("pf_records").select("tbl,id,data", cnt ? { count: "exact" } : undefined).neq("tbl", "audit").order("tbl").order("id").range(from, from + 999);
    const usersQ = sb.from("pf_users").select("*").order("created_at");
    const first = await page(0, true); if (first.error) throw first.error;
    const total = first.count ?? first.data.length, rest = [];
    for (let from = 1000; from < total; from += 1000) rest.push(from);
    const pages = [first];
    for (let i = 0; i < rest.length; i += 6) { const got = await Promise.all(rest.slice(i, i + 6).map(f => page(f))); for (const g of got) { if (g.error) throw g.error; pages.push(g); } }
    pages.forEach(pg => pg.data.forEach(r => { if (DB.t[r.tbl]) DB.t[r.tbl].set(r.id, r.data); }));
    const { data: us, error: ue } = await usersQ;
    if (ue) throw ue;
    DB.users = us || [];
    DB.ready = true;
  },
  async putMany(t, rows) {
    rows = [...new Map(rows.map(r => [String(r.id), r])).values()]; // نفس المفتاح مرتين في دفعة واحدة يرفضه Supabase
    rows.forEach(r => { r.id = String(r.id); r._at = nowIso(); r._by = me ? me.email : ""; });
    if (CLOUD) {
      for (let i = 0; i < rows.length; i += 400) {
        const { error } = await sb.from("pf_records").upsert(rows.slice(i, i + 400).map(r => ({ tbl: t, id: r.id, data: r })));
        if (error) throw error;
      }
    }
    rows.forEach(r => DB.t[t].set(r.id, r));
    if (!CLOUD) Local.write(Local.snapshot());
  },
  async put(t, row) { await this.putMany(t, [row]); return row; },
  async delMany(t, ids) {
    ids = ids.map(String);
    if (CLOUD && ids.length) {
      for (let i = 0; i < ids.length; i += 200) {
        const { error } = await sb.from("pf_records").delete().eq("tbl", t).in("id", ids.slice(i, i + 200));
        if (error) throw error;
      }
    }
    ids.forEach(id => DB.t[t].delete(id));
    if (!CLOUD) Local.write(Local.snapshot());
  },
  async del(t, id) { return this.delMany(t, [id]); },
  async next(name) {
    if (CLOUD) { const { data, error } = await sb.rpc("pf_next", { p_name: name }); if (error) throw error; return Number(data); }
    const o = Local.snapshot(); o.counters[name] = (o.counters[name] || 0) + 1; Local.write(o); return o.counters[name];
  },
  async log(action, tbl, key, text) {
    const r = { id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7), at: nowIso(), by: me ? me.email : "", by_name: me ? me.full_name : "", action, tbl, key: String(key ?? ""), text: String(text ?? "").slice(0, 1500), dev: deviceName() };
    try {
      if (CLOUD) await sb.from("pf_records").insert({ tbl: "audit", id: r.id, data: r });
      else { const o = Local.snapshot(); o.audit.unshift(r); o.audit = o.audit.slice(0, 5000); Local.write(o); }
    } catch (e) { console.warn("audit", e); }
  },
  async audit(limit = 1000) {
    if (!CLOUD) return (Local.read() || {}).audit || [];
    const { data, error } = await sb.from("pf_records").select("data").eq("tbl", "audit").order("updated_at", { ascending: false }).limit(limit);
    if (error) throw error; return data.map(r => r.data);
  },
  async saveUser(u) {
    if (CLOUD) { const { error } = await sb.from("pf_users").upsert({ email: u.email, full_name: u.full_name, role: u.role, perms: u.perms, active: u.active, whatsapp: u.whatsapp || "" }); if (error) throw error; }
    const i = DB.users.findIndex(x => x.email === u.email); if (i >= 0) DB.users[i] = { ...DB.users[i], ...u }; else DB.users.push(u);
    if (!CLOUD) Local.write(Local.snapshot());
  },
  async delUser(email) {
    if (CLOUD) { const { error } = await sb.from("pf_users").delete().eq("email", email); if (error) throw error; }
    DB.users = DB.users.filter(x => x.email !== email);
    if (!CLOUD) Local.write(Local.snapshot());
  }
};
function deviceName() { try { let d = localStorage.getItem("pf-dev"); if (!d) { d = (navigator.userAgentData?.platform || navigator.platform || "PC") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase(); localStorage.setItem("pf-dev", d); } return d; } catch (e) { return "?"; } }

/* ---------- الإعدادات ---------- */
const SET_DEFAULTS = {
  company: "مصنع المخصبات الزراعية", company_en: "Agricultural Fertilizers Factory", app_title: "نظام الإنتاج والمخازن",
  store_raw: "12", store_fg: "11", order_prefix: "PO", batch_pattern: "{RUN}-{YY}{SEQ}",
  run_qty: 1000, unit_kg_code: "", unit_kg_name: "كيلو جرام", unit_l_code: "23", unit_l_name: "لتر",
  stages: 1, stage_code: "1", stage_name: "خط إنتاج الأسمدة", stage_kind: "آخر مرحلة", op_code: "1", op_name: "الأسمدة",
  branch_code: "1", branch_name: "الرياض", party_code: "1", party_name: "مخصبات زراعية", wo_code: "1", wo_name: "مميز1",
  cost_group: "1", cost_group_name: "عناصر التكلفة", cost_el: "1", cost_el_name: "أخرى", load_unit: "1", load_unit_name: "ساعة",
  wa_phone: "", require_approval: true, auto_stages: true, low_stock_alert: true, doc_lang: "both", approval_steps: [], week_start: 0, bal_source: "erp", round_qty: true
};
const S = () => ({ ...SET_DEFAULTS, ...(Store.get("settings", "main") || {}) });

/* ---------- مراحل اعتماد أمر الإنتاج ----------
   approval_steps في الإعدادات: [{id, name, name_en, users:[emails]}] بالترتيب.
   الأمر يبقى «مسودة» حتى تعتمده كل المراحل بالترتيب؛ o.appr يحفظ من اعتمد كل مرحلة. */
const apprSteps = () => (S().approval_steps || []).filter(x => x && x.name);
const stepName = st => st ? L(st.name, st.name_en || st.name) : "";
function apprState(o) {
  const steps = apprSteps(), got = (o && o.appr) || [];
  if (!steps.length || !o || o.status !== "draft") return { steps, got, idx: -1, step: null };
  const idx = Math.min(got.length, steps.length - 1);
  return { steps, got, idx, step: steps[idx] };
}
const isStepUser = (st, email) => (st.users || []).map(x => String(x).toLowerCase()).includes(String(email || "").toLowerCase());
// هل يستطيع المستخدم الحالي اعتماد المرحلة الحالية للأمر؟
function canApprove(o) {
  if (!o || o.status !== "draft" || !me) return false;
  const a = apprState(o);
  if (!a.step) return can("o.approve");
  if (isStepUser(a.step, me.email)) return true;
  return isAdmin() || (!(a.step.users || []).length && can("o.approve"));
}
// الأوامر المتوقفة على اعتماد المستخدم الحالي (للتنبيهات)
function myPendingOrders() {
  if (!me) return [];
  return Store.list("orders").filter(o => {
    if (o.status !== "draft") return false;
    const a = apprState(o);
    if (!a.step) return can("o.approve");
    if ((a.step.users || []).length) return isStepUser(a.step, me.email);
    return isAdmin() || can("o.approve");
  });
}
// الأوامر التي أنشأها المستخدم وأُرجعت له للتعديل
const myReturnedOrders = () => me ? Store.list("orders").filter(o => o.status === "draft" && o.returned && o.created_by === me.email) : [];
const userName = email => (DB.users.find(u => u.email.toLowerCase() === String(email).toLowerCase()) || {}).full_name || email;
// وصف مكان الأمر الآن
function whereNow(o) {
  if (o.status !== "draft") return "";
  const a = apprState(o);
  if (o.returned) return L("مُرجع للتعديل", "Returned for edit");
  if (!a.step) return L("بانتظار الاعتماد", "Awaiting approval");
  const who = (a.step.users || []).map(userName).join("، ");
  return `${L("بانتظار", "Waiting")}: ${stepName(a.step)}${who ? " (" + who + ")" : ""}`;
}
// تسجيل اعتماد المرحلة الحالية على نسخة من الأمر (بدون حفظ)
function applyApproval(o, note) {
  const a = apprState(o);
  if (!a.step) { o.status = "approved"; o.approved_by = me.full_name; o.history.push({ st: "approved", at: nowIso(), by: me.full_name, note }); return true; }
  o.appr = [...a.got, { step: a.step.id, name: a.step.name, name_en: a.step.name_en || "", by: me.full_name, email: me.email, at: nowIso(), note: note || "" }];
  delete o.returned;
  if (o.appr.length >= a.steps.length) {
    o.status = "approved"; o.approved_by = o.appr.map(x => x.by).join(" / ");
    o.history.push({ st: "approved", at: nowIso(), by: me.full_name, note: `${stepName(a.step)}${note ? " • " + note : ""}` });
    return true;
  }
  o.history.push({ st: "draft", at: nowIso(), by: me.full_name, note: `✓ ${L("اعتماد مرحلة", "Step approved")}: ${stepName(a.step)}${note ? " • " + note : ""}` });
  return false;
}

/* =====================================================================
   الصلاحيات
   ===================================================================== */
let me = null;
const PERM_TREE = () => [
  [L("الشاشات", "Screens"), [["v.home", L("لوحة المتابعة", "Dashboard")], ["v.prod", L("الإنتاج", "Production")], ["v.fg", L("المنتج التام (11)", "Finished goods (11)")], ["v.raw", L("الخامات (12)", "Raw materials (12)")], ["v.codes", L("الأكواد الإضافية", "Additional codes")], ["v.archive", L("الأرشيف", "Archive")], ["v.plan", L("خطة العمل الأسبوعية", "Work plan")], ["v.cost", L("التكاليف وأسعار الخامات", "Costs & prices")], ["v.reports", L("مركز التقارير", "Reports")], ["v.log", L("سجل التعديلات", "Change log")]]],
  [L("أوامر الإنتاج", "Production orders"), [["o.new", L("إنشاء / تعديل أمر", "Create / edit order")], ["o.approve", L("اعتماد الأمر", "Approve")], ["o.issue", L("صرف الخامات", "Issue materials")], ["o.produce", L("بدء وإنهاء التشغيل", "Start / finish run")], ["o.post", L("ترحيل للمتكامل", "Post to ERP")], ["o.cancel", L("إلغاء أمر", "Cancel order")], ["o.delete", L("حذف أمر", "Delete order")]]],
  [L("البيانات الأساسية", "Master data"), [["m.edit", L("تعديل المنتجات والفورمات والخامات (بطلب اعتماد)", "Edit master data (needs approval)")], ["m.direct", L("التعديل المباشر بدون اعتماد", "Edit directly without approval")], ["s.move", L("حركات المخزون والأرصدة", "Stock movements")], ["p.edit", L("إعداد وتعديل خطة العمل", "Edit work plan")], ["s.min", L("تحديد الحد الأدنى للطلب", "Set reorder levels")], ["s.purchase", L("إنشاء ومتابعة طلبات الشراء", "Create purchase requests")], ["s.price", L("تحديث أسعار الخامات", "Update prices")]]],
  [L("طلبات الفروع (التحويلات)", "Branch requests"), [["v.plist", L("شاشة قائمة الأسعار", "Price list screen")], ["b.items", L("الاطلاع على الأصناف المتاحة للطلب", "View available items")], ["b.frecv", L("استلام المصنع لطلبات الفروع", "Factory receipt of branch requests")], ["b.sm", L("اعتماد مدير المبيعات لطلبات الفروع", "Sales manager approval")], ["b.ship", L("شحن طلبات الفروع", "Ship branch requests")], ["v.branch", L("شاشة طلبات الفروع", "Branch requests screen")], ["b.request", L("إنشاء وإرسال طلب لفرعه", "Create & send for own branch")], ["b.mrep", L("تسجيل وإرسال التقرير الشهري لمندوبي فرعه", "Enter & send own branch monthly reps report")], ["b.all", L("رؤية طلبات كل الفروع (الإدارة)", "See all branches (management)")], ["b.manage", L("اعتماد ورفض وشحن الطلبات وإعداد الفروع", "Approve / reject / ship & set up branches")], ["s.plist", L("إعداد ونشر قائمة الأسعار", "Edit & publish the price list")], ["b.only", L("مستخدم فرع فقط: لا يصل لأي بيانات أخرى للمصنع", "Branch-only user: no access to other factory data")]]],
  ...(() => { const br = branchesSorted(); return br.length ? [[L("الفروع المسئول عنها", "Branches in charge"), br.map(b => ["br:" + b.code, `${b.code} • ${b.name}`])]] : []; })(),
  [L("العمولة والمبيعات", "Commission & sales"), [["v.comm", L("شاشة العمولة والمبيعات", "Commission screen")], ["c.edit", L("إعداد العمولة (المحاسب)", "Prepare commission (accountant)")], ["c.review", L("مراجعة العمولة", "Review commission")], ["c.approve", L("اعتماد الرئيس التنفيذي للعمولة", "CEO approval of commission")]]],
  [L("الجرد", "Stock count"), [["i.count", L("إنشاء قوائم الجرد واستيراد النتائج", "Create count lists & import results")], ["i.approve", L("اعتماد محضر الجرد", "Approve count minutes")]]],
  [L("أخرى", "Other"), [["x.export", L("تصدير Excel و PDF والطباعة", "Export Excel / PDF / print")], ["x.whatsapp", L("الإرسال واتساب", "Send via WhatsApp")]]]
];
const isAdmin = () => me && me.role === "admin";
const can = p => isAdmin() || (me && (me.perms || []).includes(p));

/* =====================================================================
   الدخول
   ===================================================================== */
function paintLogin() {
  const s = S();
  $("lgTitle").textContent = L(s.app_title, "Production & Stores System");
  $("lgSub").textContent = L(s.company, s.company_en);
  $("lgUserL").textContent = CLOUD ? L("البريد الإلكتروني", "Email") : L("اسم المستخدم", "Username");
  $("lgPassL").textContent = L("كلمة المرور", "Password");
  $("lgBtn").textContent = L("دخول", "Sign in");
  $("lgFirst").textContent = L("أول دخول / إنشاء كلمة مرور", "First sign-in / set password");
  $("lgFirst").classList.toggle("hidden", !CLOUD);
  $("lgLang").textContent = LANG === "en" ? "العربية" : "English";
  $("lgModeNote").innerHTML = CLOUD ? "" : L("⚠ وضع تجريبي: البيانات تحفظ في هذا المتصفح فقط. للعمل المشترك بين الأجهزة اربط قاعدة البيانات (راجع ملف README).<br>الدخول الأول: المستخدم <b>admin</b> وكلمة مرور مدير ملف الإكسيل.", "⚠ Demo mode: data is kept in this browser only. Connect the database for multi-device use (see README).<br>First sign-in: user <b>admin</b> with the Excel admin password.");
  if (!CLOUD && !$("lgUser").value) $("lgUser").value = "admin";
}
async function doLogin(ev) {
  ev.preventDefault();
  const u = $("lgUser").value.trim().toLowerCase(), p = $("lgPass").value;
  $("lgMsg").textContent = ""; $("lgMsg").style.color = "";
  $("lgBtn").disabled = true;
  try {
    if (CLOUD) {
      const { error } = await sb.auth.signInWithPassword({ email: u, password: p });
      if (error) throw new Error(/invalid/i.test(error.message) ? L("البريد أو كلمة المرور غير صحيحة", "Wrong email or password") : error.message);
      await afterAuth();
    } else {
      await Local.load();
      const usr = DB.users.find(x => x.email.toLowerCase() === u.toLowerCase());
      if (!usr || !usr.active || usr.pass !== await sha256("pf:" + p)) throw new Error(L("اسم المستخدم أو كلمة المرور غير صحيحة", "Wrong username or password"));
      try { sessionStorage.setItem("pf-user", usr.email); } catch (e) {}
      await afterAuth(usr.email);
    }
  } catch (e) { $("lgMsg").textContent = dbErr(e); }
  finally { $("lgBtn").disabled = false; }
}
async function firstLogin() {
  try { await firstLogin0(); } catch (e) { $("lgMsg").style.color = ""; $("lgMsg").textContent = dbErr(e); }
}
function dbErr(e) {
  const m = (e && (e.message || e.msg)) || String(e);
  if (/pf_|relation|does not exist|schema cache|function/i.test(m)) return L("قاعدة البيانات غير مجهزة: شغّل ملف SETUP_ALL.sql في Supabase", "Database not set up: run SETUP_ALL.sql in Supabase") + " (" + m + ")";
  if (/confirm/i.test(m)) return L("البريد غير مؤكد: أوقف Confirm email في Supabase أو افتح رسالة التأكيد", "Email not confirmed");
  return m;
}
async function firstLogin0() {
  const u = $("lgUser").value.trim().toLowerCase(), p = $("lgPass").value;
  if (!u || p.length < 6) { $("lgMsg").textContent = L("اكتب بريدك وكلمة مرور جديدة (6 أحرف على الأقل)", "Enter your email and a new password (6+ chars)"); return; }
  const { data: ok, error: rpcErr } = await sb.rpc("pf_email_allowed", { p_email: u });
  if (rpcErr) throw rpcErr;
  if (!ok) { $("lgMsg").textContent = L("هذا البريد غير مضاف في مستخدمي النظام. اطلب من المدير إضافته.", "This email is not registered. Ask the admin to add it."); return; }
  const { data, error } = await sb.auth.signUp({ email: u, password: p });
  if (error) { $("lgMsg").textContent = /registered/i.test(error.message) ? L("الحساب موجود بالفعل، استخدم زر دخول", "Account exists, use Sign in") : error.message; return; }
  if (data.session) await afterAuth();
  else { $("lgMsg").style.color = "var(--green)"; $("lgMsg").textContent = L("تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم ادخل.", "Account created. Confirm from your email, then sign in."); }
}
async function afterAuth(localEmail) {
  $("lgMsg").innerHTML = `<span class="spin"></span>${L("جارِ تحميل البيانات…", "Loading…")}`;
  let email = localEmail;
  if (CLOUD) { const { data } = await sb.auth.getSession(); if (!data.session) return; email = data.session.user.email; }
  await Store.load();
  const u = DB.users.find(x => x.email.toLowerCase() === String(email).toLowerCase());
  if (!u || !u.active) {
    if (CLOUD) await sb.auth.signOut();
    endBoot(); $("lgMsg").textContent = L("هذا الحساب غير مفعل في النظام", "This account is not active"); return;
  }
  me = { email: u.email, full_name: u.full_name || u.email, role: u.role, perms: u.perms || [], whatsapp: u.whatsapp || "" };
  $("lgMsg").textContent = "";
  $("login").classList.add("hidden"); $("app").classList.remove("hidden"); endBoot();
  if (CLOUD) startRealtime();
  else window.addEventListener("storage", e => { if (e.key === LKEY) { Local.load().then(() => liveRefresh()); } });
  // تسجيل الدخول لم يعد يُكتب في سجل التعديلات (طلب المدير)
  paintShell();
  if (!Store.list("products").length && isAdmin()) setTimeout(offerSeed, 300);
  route();
}
async function logout() {
  if (CLOUD) await sb.auth.signOut();
  try { sessionStorage.removeItem("pf-user"); } catch (e) {}
  location.hash = ""; location.reload();
}

/* ---------- البيانات الأولية ---------- */
async function offerSeed() {
  const sd = window.PF_SEED; if (!sd) return;
  if (!await ask(L(`قاعدة البيانات فارغة.\nتحميل البيانات المعتمدة الآن؟\n${sd.products.length} منتج • ${sd.formulas.length} فورمة • ${sd.materials.length} خامة ومادة تعبئة • ${sd.addcodes.length} كود إضافي`, `Database is empty. Load the approved data now?`))) return;
  await loadSeed();
}
async function loadSeed() {
  const sd = window.PF_SEED;
  toast(L("جارِ تحميل البيانات…", "Loading data…"), 6000);
  const S0 = S();
  const prods = sd.products.map(p => ({ id: p.code, ...p }));
  const forms = sd.formulas.map(f => ({ ...f, run_qty: S0.run_qty, stages: S0.stages, is_default: f.fno === 1 }));
  await Store.putMany("products", prods);
  await Store.putMany("formulas", forms);
  await Store.putMany("materials", sd.materials.map(m => ({ id: m.code, ...m })));
  await Store.putMany("addcodes", sd.addcodes);
  await Store.putMany("reviews", sd.reviews);
  if (!Store.get("settings", "main")) await Store.put("settings", { id: "main", ...SET_DEFAULTS });
  await Store.log("seed", "", "", L("تحميل البيانات الأولية", "Initial data loaded"));
  toast(L("✓ تم تحميل البيانات", "✓ Data loaded")); route();
}

/* ---------- التحديث اللحظي ---------- */
let rtChan = null, liveTimer = null;
function startRealtime() {
  if (rtChan) return;
  rtChan = sb.channel("pf-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "pf_records" }, p => {
      const r = p.new && p.new.tbl ? p.new : p.old;
      if (!r || !DB.t[r.tbl]) return;
      if (p.eventType === "DELETE") { if (!DB.t[r.tbl].has(p.old.id)) return; DB.t[r.tbl].delete(p.old.id); }
      else { const cur = DB.t[r.tbl].get(p.new.id); if (cur && JSON.stringify(cur) === JSON.stringify(p.new.data)) return; DB.t[r.tbl].set(p.new.id, p.new.data); } // تجاهل صدى ما حفظه المستخدم نفسه
      liveRefresh();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "pf_users" }, async () => { const { data } = await sb.from("pf_users").select("*"); if (data) DB.users = data; liveRefresh(); })
    .subscribe(st => { RT_OK = st === "SUBSCRIBED"; setSync(RT_OK); });
}
let RT_OK = false;
// عند ترك الحقل أو إغلاق النافذة تُعرض التحديثات المعلّقة تلقائياً بدل بقاء التنبيه
function applyStale() { const s = $("sync"); if (s && s.dataset.stale && VIEW_LIVE && !$("dlg").open && !$("dlg2").open && document.activeElement?.tagName !== "INPUT") route(true); }
document.addEventListener("focusout", () => setTimeout(applyStale, 300));
document.addEventListener("close", () => setTimeout(applyStale, 300), true);
function liveRefresh() {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    paintBadges();
    if (VIEW_LIVE && !$("dlg").open && !$("dlg2").open && document.activeElement?.tagName !== "INPUT") route(true);
    else { const s = $("sync"); s.dataset.stale = "1"; s.textContent = L("● تحديثات جديدة — اضغط ⟳", "● New updates — press ⟳"); s.classList.add("warn"); }
  }, 400);
}
function setSync(ok) {
  const s = $("sync"); s.dataset.stale = "";
  if (!CLOUD) { s.textContent = L("وضع تجريبي (محلي)", "Demo (local)"); s.classList.add("warn"); return; }
  s.textContent = ok ? L("متصل • تحديث لحظي", "Live") : L("جارِ الاتصال…", "Connecting…"); s.classList.toggle("warn", !ok);
}

/* =====================================================================
   التنقل والشاشات
   ===================================================================== */
let VIEW_LIVE = true;
const VIEWS = () => [
  { id: "home", ic: "🌿", t: L("لوحة المتابعة", "Dashboard"), p: "v.home" },
  { id: "prod", ic: "🏭", t: L("الإنتاج", "Production"), p: "v.prod", subs: [["orders", L("أوامر الإنتاج ومراحل التنفيذ", "Orders & stages")], ["new", L("➕ أمر إنتاج جديد", "➕ New order")], ["plan", L("حاسبة الاحتياج", "Requirement calculator")], ["runs", L("التشغيلات النمطية (المتكامل)", "Standard runs (ERP)")], ["rep", L("تقارير الإنتاج", "Production reports")]] },
  { id: "fg", ic: "📦", t: L("المنتج التام • مخزن 11", "Finished goods • 11"), p: "v.fg", subs: [["catalog", L("المنتجات", "Products")], ["formulas", L("الفورمات", "Formulas")], ["stock", L("رصيد المخزن", "Stock")], ["reorder", L("حد الطلب والمطلوب", "Reorder levels")], ["cost", L("تكلفة المنتجات", "Product costs")], ["profit", L("الربحية", "Profitability")], ["moves", L("حركات المخزن", "Movements")], ["rep", L("تقارير", "Reports")]] },
  { id: "raw", ic: "🧪", t: L("الخامات • مخزن 12", "Raw materials • 12"), p: "v.raw", subs: [["list", L("الخامات ومواد التعبئة", "Materials")], ["stock", L("رصيد المخزن", "Stock")], ["reorder", L("حد الطلب والمطلوب", "Reorder levels")], ["purchase", L("طلبات الشراء", "Purchase requests")], ["prices", L("أسعار الخامات", "Prices")], ["moves", L("حركات المخزن", "Movements")], ["rep", L("تقارير", "Reports")]] },
  { id: "codes", ic: "🏷️", t: L("الأكواد الإضافية", "Additional codes"), p: "v.codes", subs: [["list", L("قائمة الأكواد", "Codes list")], ["scheme", L("نظام الترقيم المقترح", "Proposed numbering")], ["review", L("مراجعة البيانات", "Data review")]] },
  { id: "plist", ic: "💲", t: L("قائمة الأسعار", "Price list"), p: "v.plist", subs: [["list", L("قائمة الأسعار", "Price list")], ["settings", L("⚙️ إعدادات القائمة والتوقيعات", "⚙️ List settings & signatures"), () => isAdmin() || can("s.plist") || can("b.manage")]] },
  { id: "comm", ic: "💰", t: L("العمولة والمبيعات", "Commission & sales"), p: "v.comm", subs: [["calc", L("احتساب العمولة", "Calculate")], ["list", L("سجل العمولات", "Commission records")], ["sales", L("تقرير المبيعات والتحصيلات", "Sales & collections")], ["mrep", L("تقارير الفروع الشهرية", "Branch monthly reports")], ["setup", L("النسب والمستفيدون", "Rates & beneficiaries"), () => can("c.edit")]] },
  { id: "reports", ic: "📊", t: L("مركز التقارير", "Reports"), p: "v.reports", subs: [["center", L("التقارير", "Reports")], ["inv", L("📋 قوائم وإعدادات الجرد", "📋 Stock count lists & settings")]] },
  { id: "branch", ic: "🏬", t: L("طلبات الفروع", "Branch requests"), p: "v.branch", subs: [["list", L("الطلبات", "Requests")], ["new", L("➕ طلب تحويل جديد", "➕ New transfer request"), () => can("b.request") || can("b.manage")], ["items", L("الأصناف المتاحة", "Available items"), () => can("b.items") || can("b.manage")], ["rep", L("التقارير", "Reports")], ["mrep", L("📋 التقرير الشهري للمندوبين", "📋 Reps monthly report"), () => can("b.mrep") || can("b.request") || canMrepAll()]] },
  { id: "work", ic: "🗓️", t: L("خطة العمل", "Work plan"), p: "v.plan", subs: [["week", L("الجدول الأسبوعي", "Weekly schedule")], ["today", L("خطة اليوم ومهامي", "Today & my items")], ["rep", L("تقارير الخطة", "Plan reports")]] },
  { id: "archive", ic: "🗂️", t: L("أرشيف التنفيذ", "Archive"), p: "v.archive" },
  { id: "admin", ic: "🛡️", t: L("الإدارة", "Admin"), p: "_admin", subs: [["approvals", L("طلبات الاعتماد", "Approvals")], ["users", L("المستخدمون والصلاحيات", "Users & permissions")], ["branches", L("🏬 الفروع ومستخدموها", "🏬 Branches & users")], ["settings", L("الإعدادات", "Settings")], ["log", L("سجل التعديلات", "Change log")]] }
];
const canView = v => v.p === "_admin" ? (isAdmin() || can("v.log") || can("b.manage")) : v.id === "plist" ? (can("v.plist") || can("v.branch") || can("s.plist") || can("b.manage")) : can(v.p);
const VIEW_FN = {};
function cur() { const [v, s] = (location.hash.slice(1) || "").split("/"); return { v, s }; }
function go(v, s) { const h = "#" + v + (s ? "/" + s : ""); if (location.hash === h) route(); else location.hash = h; }
function paintShell() {
  const s = S();
  document.title = L(s.app_title, "Production & Stores");
  $("hTitle").textContent = L(s.app_title, "Production & Stores System");
  $("hSub").textContent = L(s.company, s.company_en);
  $("who").textContent = "• " + me.full_name + (isAdmin() ? L(" (مدير)", " (admin)") : "") + (sigOf(me.email) ? " ✍️" : "");
  $("who").title = L("اضغط لإضافة أو تعديل توقيعك", "Click to add or edit your signature"); $("who").style.cursor = "pointer"; $("who").onclick = () => editSignature();
  $("gq").placeholder = L("🔍 بحث بالاسم أو الكود أو الكود الإضافي أو رقم الأمر…", "🔍 Search name, code, extra code, order no…");
  $("bLang").textContent = LANG === "en" ? "ع" : "EN";
  $("bOut").textContent = L("خروج", "Sign out");
  $("bRefresh").title = L("تحديث البيانات", "Reload data"); $("bFx").title = L("إيقاف/تشغيل الحركة", "Toggle animation"); $("bTheme").title = L("الوضع الليلي", "Dark mode");
  setSync(true);
}
function paintBadges() {
  const pend = Store.list("requests").filter(r => r.status === "pending").length;
  const b = $$('nav.tabs button[data-v="admin"] .badge')[0]; if (b) b.textContent = pend || "";
  const open = Store.list("orders").filter(o => !["posted", "cancelled"].includes(o.status)).length;
  const b2 = $$('nav.tabs button[data-v="prod"] .badge')[0]; if (b2) b2.textContent = open || "";
  // تنبيه الأوامر المتوقفة على اعتمادي
  const mine = myPendingOrders(), ret = myReturnedOrders(), n = mine.length + ret.length;
  const b3 = $$('nav.tabs button[data-v="home"] .badge')[0]; if (b3) { b3.textContent = n || ""; b3.classList.toggle("ring", n > 0); }
  const keys = [...mine.map(o => o.id + ":" + (o.appr || []).length), ...ret.map(o => o.id + ":r")];
  const seen = paintBadges.seen;
  if (seen) {
    const fresh = keys.filter(k => !seen.has(k));
    if (fresh.length) {
      const msg = mine.length ? `🔔 ${L("لديك", "You have")} ${mine.length} ${L("أمر إنتاج بانتظار اعتمادك", "order(s) awaiting your approval")}` : `↩️ ${L("أمر إنتاج أُرجع لك للتعديل", "An order was returned to you")}`;
      toast(msg, 5000);
      try { if (document.hidden && window.Notification && Notification.permission === "granted") new Notification(L(S().app_title, "Production & Stores"), { body: msg, icon: "icon.png" }); } catch (e) {}
    }
  } else if (n) setTimeout(() => toast(`🔔 ${L("لديك", "You have")} ${n} ${L("أمر يحتاج إجراء منك — راجع لوحة المتابعة", "order(s) need your action — see the dashboard")}`, 5000), 900);
  paintBadges.seen = new Set(keys);
  if (typeof branchBadges === "function") branchBadges();
}
function route(keepScroll) {
  if (!me) return;
  const views = VIEWS().filter(canView);
  let { v, s } = cur();
  if (v === "branch" && s === "plist") { v = "plist"; s = "list"; } else if ((v === "branch" && s === "setup") || (v === "plist" && s === "branches")) { v = "admin"; s = "branches"; }
  let V = views.find(x => x.id === v) || views[0];
  if (!V) { $("main").innerHTML = `<div class="card empty">${L("لا توجد شاشات مسموحة لهذا المستخدم", "No screens allowed")}</div>`; return; }
  if (V.subs && !V.subs.find(x => x[0] === s && (!x[2] || x[2]()))) s = V.subs[0][0];
  if (V.id === "admin" && !isAdmin()) s = (s === "branches" && can("b.manage")) ? "branches" : can("v.log") ? "log" : "branches";
  $("tabs").innerHTML = views.map(x => `<button data-v="${x.id}" class="${x.id === V.id ? "on" : ""}"><span class="tab-ic">${x.ic}</span> ${esc(x.t)}<span class="badge"></span></button>`).join("");
  $$("#tabs button").forEach(b => b.onclick = () => go(b.dataset.v));
  const subs = (V.subs || []).filter(x => !x[2] || x[2]()).filter(x => (V.id !== "admin" || isAdmin() || (x[0] === "log" && can("v.log")) || (x[0] === "branches" && can("b.manage"))) && (!["cost", "prices", "profit"].includes(x[0]) || isAdmin() || can("v.cost")));
  $("subtabs").innerHTML = subs.map(x => `<button data-s="${x[0]}" class="${x[0] === s ? "on" : ""}">${esc(x[1])}${x[0] === "approvals" ? '<span class="badge" id="apBadge"></span>' : ""}</button>`).join("");
  $$("#subtabs button").forEach(b => b.onclick = () => go(V.id, b.dataset.s));
  paintBadges();
  const ab = $("apBadge"); if (ab) ab.textContent = Store.list("requests").filter(r => r.status === "pending").length || "";
  const y = window.scrollY;
  const m = $("main"); m.className = keepScroll ? "" : "view-in";
  VIEW_LIVE = true;
  const fn = VIEW_FN[V.id + "/" + s] || VIEW_FN[V.id];
  try { m.innerHTML = ""; fn ? fn(m, s) : (m.innerHTML = `<div class="card empty">…</div>`); }
  catch (e) { console.error(e); m.innerHTML = `<div class="card sum bad">${esc(e.message)}</div>`; }
  if (keepScroll) window.scrollTo(0, y);
  const st = $("sync"); if (st.dataset.stale) setSync(CLOUD ? RT_OK : true);
}
window.addEventListener("hashchange", () => { if (NEW_VER && !$("dlg").open && !$("dlg2").open) { location.reload(); return; } route(); });
// اكتشاف إصدار جديد من الموقع بعد رفع التحديث: يُحمّل تلقائياً عند الانتقال لشاشة أخرى بدون الحاجة إلى Ctrl+F5
let NEW_VER = false;
const APP_V = +((document.querySelector('script[src*="core.js"]') || {}).src || "").replace(/.*[?&]v=(\d+).*/, "$1") || 0;
async function verCheck() {
  if (NEW_VER || !APP_V || location.protocol === "file:") return;
  try { const t = await (await fetch("index.html?_=" + Date.now(), { cache: "no-store" })).text(); const v = +(t.match(/core\.js\?v=(\d+)/) || [])[1] || 0; if (v > APP_V) { NEW_VER = true; toast(L("تم رفع إصدار جديد من الموقع — سيُحمّل تلقائياً عند الانتقال لشاشة أخرى", "A new version was uploaded — it loads when you open another screen"), 6000); } } catch (e) {}
}

/* =====================================================================
   الجداول والتصدير
   ===================================================================== */
// cols: [{k, t, n(رقم), d(كسور), f(دالة عرض html), x(قيمة التصدير), c(توسيط), w}]
function tableHtml(cols, rows, o = {}) {
  if (!rows.length) return `<div class="empty">${o.empty || L("لا توجد بيانات", "No data")}</div>`;
  const th = cols.map(c => `<th class="${c.n ? "n" : c.c ? "c" : ""}">${esc(c.t)}</th>`).join("");
  const tr = rows.map((r, i) => `<tr class="${o.rowCls ? o.rowCls(r) : ""} ${o.click ? "click" : ""}" data-i="${i}">` + cols.map(c => {
    const v = r[c.k];
    const h = c.f ? c.f(r, v) : c.n ? fmt(v, c.d ?? 2) : esc(v);
    return `<td class="${c.n ? "n" : c.c ? "c" : ""}">${h ?? ""}</td>`;
  }).join("") + "</tr>").join("");
  let tf = "";
  if (o.total) tf = `<tr class="t">` + cols.map((c, i) => `<td class="${c.n ? "n" : ""}">${i === 0 ? L("الإجمالي", "Total") : c.sum ? fmt(rows.reduce((a, r) => a + num(r[c.k]), 0), c.d ?? 2) : ""}</td>`).join("") + "</tr>";
  return `<div class="tw ${o.short ? "short" : ""}"><table><thead><tr>${th}</tr></thead><tbody>${tr}${tf}</tbody></table></div>`;
}
function mountTable(el, cols, rows, o = {}) {
  el.innerHTML = tableHtml(cols, rows, o);
  if (o.click) $$("tbody tr[data-i]", el).forEach(tr => tr.onclick = e => { if (e.target.closest("button,input,select,a")) return; o.click(rows[+tr.dataset.i], e); });
}
// مكتبة SheetJS مع التنسيق (xlsx-js-style) تُحمّل عند الحاجة فقط ولا تستبدل المكتبة الأساسية
async function xlsxStyled() {
  if (window.XLSXS) return window.XLSXS;
  const prev = window.XLSX;
  await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }).catch(() => null);
  window.XLSXS = window.XLSX && window.XLSX !== prev ? window.XLSX : null; window.XLSX = prev;
  return window.XLSXS || prev;
}
// كتابة ملف Excel مع إعداد الصفحة (A4، احتواء العرض، توسيط، تكرار العناوين، فواصل صفحات)
async function xlsxBook(X, sheets, fname) {
  const wb = X.utils.book_new(); wb.Workbook = { Views: sheets.map(sh => ({ RTL: sh.rtl !== false })), Names: [] };
  sheets.forEach((sh, i) => { X.utils.book_append_sheet(wb, sh.ws, sh.name); if (sh.titles) wb.Workbook.Names.push({ Name: "_xlnm.Print_Titles", Sheet: i, Ref: `'${sh.name.replace(/'/g, "''")}'!$${sh.titles[0] + 1}:$${sh.titles[1] + 1}` }); });
  let data = X.write(wb, { type: "array", bookType: "xlsx", bookSST: true });
  try {
    const C = X.CFB, z = C.read(new Uint8Array(data), { type: "buffer" });
    sheets.forEach((sh, i) => {
      const e = C.find(z, `/xl/worksheets/sheet${i + 1}.xml`); if (!e) return;
      let x = new TextDecoder().decode(e.content);
      const pr = '<pageSetUpPr fitToPage="1"/>';
      if (/<sheetPr\b[^>]*\/>/.test(x)) x = x.replace(/<sheetPr\b([^>]*)\/>/, `<sheetPr$1>${pr}</sheetPr>`); else if (/<sheetPr\b[^>]*>/.test(x)) x = x.replace(/<sheetPr\b([^>]*)>/, `<sheetPr$1>${pr}`); else x = x.replace(/(<worksheet\b[^>]*>)/, `$1<sheetPr>${pr}</sheetPr>`);
      const bk = sh.breaks || [];
      const brk = bk.length ? `<rowBreaks count="${bk.length}" manualBreakCount="${bk.length}">${bk.map(b => `<brk id="${b}" max="16383" man="1"/>`).join("")}</rowBreaks>` : "";
      x = x.replace(/<pageMargins\b[^>]*\/>/, m => `<printOptions horizontalCentered="1"/>${m}<pageSetup paperSize="9" orientation="${sh.portrait ? "portrait" : "landscape"}" fitToWidth="1" fitToHeight="0"/>${brk}`);
      e.content = new TextEncoder().encode(x);
    });
    data = C.write(z, { fileType: "zip", type: "array", compression: true });
  } catch (err) { console.warn("page setup skipped", err); }
  download(new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fname);
}
// ألوان ملفات Excel المصدرة (أخضر)
const XG = { head: "76933C", band: "EBF1DE", line: "C4D79B", title: "4F6228" };
// تجميع الصفوف: o.group(r) مفتاح المجموعة، o.once أعمدة تظهر في أول صف من المجموعة فقط، وتلوين متبادل لكل مجموعة
function groupRows(rows, o = {}) {
  let last = null, band = 1;
  return rows.map((r, i) => { const k = o.group ? o.group(r) : i; const first = k !== last; if (first) { band = 1 - band; last = k; } return { r, first, band }; });
}
async function exportXlsx(name, cols, rows, title, o = {}) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  const prev = DOCMODE; DOCMODE = docLang();
  let aoa, T = 0, G = groupRows(rows, o), once = new Set(o.once || []), totRow = -1;
  try {
    const head = cols.map(c => BI(c.t));
    const data = G.map(({ r, first }) => cols.map(c => { if (!first && once.has(c.k)) return ""; const v = c.x ? c.x(r) : r[c.k]; return c.n ? round(v, c.d ?? 3) : (v ?? ""); }));
    aoa = title ? [[BI(title)], [`${L(S().company, S().company_en)} • ${today()}`], ...(o.sub ? [[o.sub]] : []), []] : [];
    T = aoa.length; aoa.push(head, ...data);
    if (cols.some(c => c.sum)) { totRow = aoa.length; aoa.push(cols.map((c, i) => i === 0 ? BI(L("الإجمالي", "Total")) : c.sum ? round(rows.reduce((a, r) => a + num(r[c.k]), 0), c.d ?? 3) : "")); }
  } finally { DOCMODE = prev; }
  aoa = aoa.map(r => r.map(v => typeof v === "string" ? v.replace(/[\u2066-\u2069]/g, "") : v));
  const X = await xlsxStyled();
  const ws = X.utils.aoa_to_sheet(aoa);
  const bd = { style: "thin", color: { rgb: XG.line } }, B = { top: bd, bottom: bd, left: bd, right: bd };
  const nf = d => d ? "#,##0." + "0".repeat(d) : "#,##0";
  for (let R = 0; R < aoa.length; R++) for (let c = 0; c < cols.length; c++) {
    const a = X.utils.encode_cell({ r: R, c }); let cell = ws[a];
    if (R < T) { if (cell) cell.s = { font: { bold: R === 0, sz: R === 0 ? 14 : 11, color: { rgb: R === 0 ? XG.title : "333333" } } }; continue; }
    if (!cell) cell = ws[a] = { t: "s", v: "" };
    const col = cols[c];
    if (R === T) { cell.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: XG.head } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: B }; continue; }
    const g = G[R - T - 1], tot = R === totRow;
    cell.s = { border: B, alignment: { vertical: "center", horizontal: col.n ? "right" : undefined }, font: { bold: tot || (g && g.first && once.has(col.k)) }, ...(tot ? { fill: { fgColor: { rgb: XG.band } } } : g && g.band ? { fill: { fgColor: { rgb: XG.band } } } : {}) };
    if (col.n && cell.t === "n") cell.z = nf(col.d ?? 2);
  }
  if (title) ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, cols.length - 1) } }, { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(0, cols.length - 1) } }];
  ws["!cols"] = cols.map((c, i) => { const len = Math.max(String(BI(c.t)).length * 0.8, ...aoa.slice(T + 1, T + 200).map(r => String(r[i] ?? "").length)); return { wch: Math.max(8, Math.min(c.w || 46, Math.ceil(len) + 2)) }; });
  ws["!rows"] = aoa.map((r, i) => i === T ? { hpt: 32 } : null);
  ws["!freeze"] = { xSplit: 0, ySplit: T + 1 };
  await xlsxBook(X, [{ ws, name: "Data", titles: [T, T], portrait: cols.length <= 6, rtl: docLang() === "en" ? false : LANG !== "en" }], `${name}_${today()}.xlsx`);
  Store.log("export", "", name, "Excel");
}
// مستند للطباعة / PDF
function docHtml(title, body, meta = {}) {
  const s = S();
  const tit = DOCMODE ? BI(title) : title;
  return `<div class="doc" dir="${docDir()}"><div class="dh"><img src="logo.png"><div><div class="t1">${esc(L(s.company, s.company_en))}</div><div class="t2">${esc(tit)}</div></div>
    <div class="no">${meta.code ? `<span class="acode">${esc(L("الكود الإضافي", "Extra code"))}<b>${esc(meta.code)}</b></span>` : ""}${meta.no ? `<b>${esc(meta.no)}</b>` : ""}${esc(meta.sub || today())}</div></div>${body}
    <div class="foot-gap"></div><div class="foot"><span>${esc(L(s.app_title, "Production & Stores System"))}</span><span>${L("طبع بواسطة", "Printed by")}: ${esc(me.full_name)} • ${dt(nowIso())}</span></div></div>`;
}
function printDoc(html) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية الطباعة", "No print permission"));
  $("printArea").innerHTML = html; setTimeout(() => { window.print(); }, 250);
}
// تحويل المستند إلى صورة بمحرك المتصفح نفسه (يحافظ على شكل الحروف العربية والمسافات) ثم إلى PDF
const blobToData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
async function fontCss() {
  if (fontCss.c != null) return fontCss.c;
  try {
    let css = await (await fetch("https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap")).text();
    for (const u of [...new Set(css.match(/url\([^)]+\)/g) || [])]) { const url = u.slice(4, -1).replace(/['"]/g, ""); css = css.split(url).join(await blobToData(await (await fetch(url)).blob())); }
    fontCss.c = css;
  } catch (e) { fontCss.c = ""; }
  return fontCss.c;
}
function docCss() {
  let s = ".pfw{--line:#cfdcdc;--navy:#1C5596;--navy-dark:#10355f;--muted:#56707f;--bg:#f3f7f7;--card:#fff;--text:#111;font-family:Tajawal,'Segoe UI',Tahoma,Arial,sans-serif;color:#111;background:#fff} .pfw table{width:100%;border-collapse:collapse} .pfw th{text-align:start} .pfw code{font-family:Consolas,monospace}\n";
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; } for (const r of rules) if (r.selectorText && /\.(doc|erp)\b/.test(r.selectorText) && !r.selectorText.startsWith(":root")) s += r.cssText + "\n"; }
  return s;
}
async function logoData() { if (!logoData.c) { try { logoData.c = await blobToData(await (await fetch("logo.png")).blob()); } catch (e) { logoData.c = "logo.png"; } } return logoData.c; }
// مقاس الصفحة: A4 بهوامش 0.5 سم (المساحة المطبوعة 200 × 287 مم)، والعرض بالبكسل أصغر قليلاً ليكبر الخط عند الطباعة
const PDF_M = 5, DOC_W = l => l ? 1040 : 720, pageHpx = (W, l) => Math.floor(W * (l ? 200 / 287 : 287 / 200)) - 6;
// قياس ارتفاع مستند قبل تحويله (لتقسيم الصفحات بحيث تملأ الصفحة بدون تصغير)
async function docMeasure(html, landscape) {
  const W = DOC_W(landscape), host = document.createElement("div"); host.className = "pfw"; host.style.cssText = `position:absolute;left:0;top:0;width:${W}px;z-index:-9;visibility:hidden;`;
  host.innerHTML = html; document.body.appendChild(host); const el = host.firstElementChild; el.style.width = W + "px"; el.style.boxSizing = "border-box";
  if (!docMeasure.f) { await document.fonts.ready; docMeasure.f = 1; }
  const h = el.getBoundingClientRect().height; host.remove(); return { h, pageH: pageHpx(W, landscape) };
}
async function docCanvas(html, landscape) {
  const W = DOC_W(landscape); let sc = 4; // دقة عالية للطباعة (~400 نقطة/بوصة)
  html = html.split('src="logo.png"').join(`src="${await logoData()}"`);
  const host = document.createElement("div"); host.className = "pfw"; host.style.cssText = `position:absolute;left:0;top:0;width:${W}px;z-index:-9;visibility:hidden;`;
  host.innerHTML = html; document.body.appendChild(host);
  const el = host.firstElementChild; el.style.width = W + "px"; el.style.boxSizing = "border-box";
  await document.fonts.ready;
  const pageH = pageHpx(W, landscape);
  // data-stretch: تكبير ارتفاع أسطر الجدول ليملأ الصفحة (مساحة أكبر للكتابة)
  if (el.dataset.stretch) { const h0 = el.getBoundingClientRect().height, trs = [...el.querySelectorAll(el.dataset.stretch)]; if (h0 < pageH && trs.length) { const add = Math.min((pageH - h0 - 4) / trs.length, +(el.dataset.stretchMax || 14)); trs.forEach(tr => tr.style.height = (tr.getBoundingClientRect().height + add) + "px"); } }
  if (el.getBoundingClientRect().height < pageH) el.style.minHeight = pageH + "px";
  const fit = el.dataset.fit === "1"; // مستند يجب أن يكون في صفحة واحدة (مثل قائمة الأسعار)
  const H = Math.ceil(el.getBoundingClientRect().height) + 8;
  sc = Math.max(2, Math.min(sc, Math.floor(30000 / Math.max(H, 1) * 10) / 10, Math.floor(Math.sqrt(120e6 / (W * Math.max(H, 1))) * 10) / 10)); // حدود حجم اللوحة في المتصفح
  const xhtml = new XMLSerializer().serializeToString(el); host.remove();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" class="pfw" style="width:${W}px"><style>${docCss()}${await fontCss()}</style>${xhtml}</div></foreignObject></svg>`;
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode(); await new Promise(r => setTimeout(r, 60));
  const cv = document.createElement("canvas");
  const k = fit && H > pageH ? pageH / H : 1; // تصغير ليسع صفحة A4 واحدة
  cv.width = W * sc; cv.height = (k < 1 ? pageH : H) * sc;
  const cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.scale(sc, sc);
  if (k < 1) cx.drawImage(img, (W - W * k) / 2, 0, W * k, H * k); else cx.drawImage(img, 0, 0);
  cv.toDataURL("image/png").slice(0, 10); // يتأكد أن الصورة قابلة للتصدير
  return cv;
}
async function pdfBlob(html, landscape) {
  const opt = { margin: [PDF_M, PDF_M, PDF_M, PDF_M], image: { type: "jpeg", quality: 0.98 }, jsPDF: { unit: "mm", format: "a4", orientation: landscape ? "landscape" : "portrait", compress: true } };
  try { const cv = await docCanvas(html, landscape); const one = cv.height / cv.width <= (landscape ? 200 / 287 : 287 / 200) + 0.01; return await html2pdf().set({ ...opt, image: one ? { type: "png" } : opt.image }).from(cv, "canvas").outputPdf("blob"); }
  catch (e) { console.warn("FO render failed, fallback", e); }
  const host = document.createElement("div"); host.style.cssText = "position:fixed;left:-12000px;top:0;background:#fff;";
  host.innerHTML = html; document.body.appendChild(host);
  try { await document.fonts.ready; return await html2pdf().set({ ...opt, html2canvas: { scale: 4, useCORS: true, backgroundColor: "#ffffff" }, pagebreak: { mode: ["css", "legacy"] } }).from(host.firstElementChild).outputPdf("blob"); }
  finally { host.remove(); }
}
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
async function savePdf(html, name, landscape) {
  if (!can("x.export")) return toast(L("لا تملك صلاحية التصدير", "No export permission"));
  toast(L("جارِ تجهيز PDF…", "Preparing PDF…"));
  download(await pdfBlob(html, landscape), name + ".pdf"); Store.log("export", "", name, "PDF");
}
async function sendWhatsApp(html, name, text, phone, landscape) {
  if (!can("x.whatsapp")) return toast(L("لا تملك صلاحية الإرسال واتساب", "No WhatsApp permission"));
  toast(L("جارِ تجهيز الملف للإرسال…", "Preparing file…"));
  const blob = await pdfBlob(html, landscape);
  const file = new File([blob], name + ".pdf", { type: "application/pdf" });
  text = String(text).replace(/[\u2066-\u2069]/g, "");
  Store.log("whatsapp", "", name, text.slice(0, 200));
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text, title: name }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  download(blob, name + ".pdf");
  const ph = String(phone || S().wa_phone || "").replace(/\D/g, "");
  window.open(`https://wa.me/${ph}?text=${encodeURIComponent(text + "\n\n" + L("(الملف PDF تم تنزيله — أرفقه في المحادثة)", "(PDF downloaded — attach it in the chat)"))}`, "_blank");
}
// شريط أزرار التصدير الموحد
function exportBar(id) {
  return `<span class="act">${can("x.export") ? `<button class="btn sm ghost" data-ex="xlsx" data-id="${id}">📗 Excel</button><button class="btn sm ghost" data-ex="pdf" data-id="${id}">📕 PDF</button><button class="btn sm ghost" data-ex="print" data-id="${id}">🖨️</button>` : ""}${can("x.whatsapp") ? `<button class="btn sm wa" data-ex="wa" data-id="${id}">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}</span>`;
}
function wireExport(root, id, getter) {
  $$(`[data-ex][data-id="${id}"]`, root).forEach(b => b.onclick = async () => {
    const g = getter(); const html = withDoc(() => docHtml(g.title, `<div class="doc-x">${g.sub ? `<div style="font-size:12px;margin-bottom:6px;color:#56707f">${esc(g.sub)}</div>` : ""}<table><thead><tr>${g.cols.map(c => `<th>${esc(BI(c.t))}</th>`).join("")}</tr></thead><tbody>${groupRows(g.rows, g).map(({ r, first, band }) => `<tr class="${band ? "bnd" : ""}${first && g.group ? " g1" : ""}">${g.cols.map(c => `<td style="${c.n ? "text-align:end;direction:ltr" : ""}">${!first && (g.once || []).includes(c.k) ? "" : c.n ? fmt(r[c.k], c.d ?? 2) : esc(c.x ? c.x(r) : r[c.k])}</td>`).join("")}</tr>`).join("")}${g.cols.some(c => c.sum) ? `<tr>${g.cols.map((c, i) => `<td style="font-weight:800;${c.n ? "text-align:end;direction:ltr" : ""}">${i === 0 ? BI(L("الإجمالي", "Total")) : c.sum ? fmt(g.rows.reduce((a, r) => a + num(r[c.k]), 0), c.d ?? 2) : ""}</td>`).join("")}</tr>` : ""}</tbody></table></div>`));
    const ls = g.cols.length > 7;
    if (b.dataset.ex === "xlsx") exportXlsx(g.file, g.cols, g.rows, g.title, { group: g.group, once: g.once, sub: g.sub });
    else if (b.dataset.ex === "pdf") savePdf(html, g.file, ls);
    else if (b.dataset.ex === "print") printDoc(html);
    else sendWhatsApp(html, g.file, BI(g.title) + (g.sub ? "\n" + g.sub : ""), "", ls);
  });
}

/* ---------- قراءة ملفات المتكامل (CSV بفاصلة منقوطة وترميز عربي Windows-1256، أو Excel) ---------- */
async function readErpTable(file) {
  const buf = await file.arrayBuffer();
  if (/\.(xlsx|xls)$/i.test(file.name)) {
    const wb = XLSX.read(buf); return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" }).map(r => r.map(cleanCell));
  }
  let txt;
  try { txt = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (e) { txt = new TextDecoder("windows-1256").decode(buf); }
  txt = txt.replace(/^\uFEFF/, "");
  const lines = txt.split(/\r?\n/);
  const sample = lines.slice(0, 15).join("\n");
  const dl = [";", "\t", ","].map(d => [d, sample.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  return lines.map(l => splitCsv(l, dl).map(cleanCell));
}
function splitCsv(line, dl) {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) { const ch = line[i]; if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === dl && !q) { out.push(cur); cur = ""; } else cur += ch; }
  out.push(cur); return out;
}
const cleanCell = v => String(v ?? "").trim().replace(/^'+/, "").trim();
// إيجاد صف العناوين: أول صف يحتوي كلمات مفتاحية؛ يرجع {head, idx, body}
function findHeader(rows, keys) {
  for (let i = 0; i < Math.min(rows.length, 40); i++) { const r = rows[i].map(x => norm(x)); if (keys.every(k => r.some(c => c.includes(norm(k))))) return { head: rows[i], idx: i, body: rows.slice(i + 1) }; }
  return null;
}
const colOf = (head, ...names) => { const h = head.map(x => norm(x)); for (const n of names) { const i = h.findIndex(c => c === norm(n)); if (i >= 0) return i; } for (const n of names) { const i = h.findIndex(c => c.includes(norm(n))); if (i >= 0) return i; } return -1; };
function pickFile(accept) { return new Promise(ok => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = accept; inp.onchange = () => ok(inp.files[0] || null); inp.click(); }); }

/* =====================================================================
   حسابات مشتركة
   ===================================================================== */
/* ---------- الفروع: القائمة الرسمية بالترتيب والأكواد ---------- */
const BR_DEFAULT = [["1", "الرياض"], ["2", "القصيم"], ["3", "الزلفى"], ["4", "حفر الباطن"], ["5", "وادي الدواسر"], ["6", "الخرج"], ["7", "حائل"], ["8", "جدة"], ["9", "الدمام"], ["10", "خميس مشيط"], ["11", "المدينة المنورة"], ["12", "سكاكا"], ["13", "جازان"], ["14", "الاحساء"], ["15", "تبوك"], ["16", "طبرجل"], ["17", "المعرض الدائم"]];
const brCmp = (a, b) => { const x = String(a ?? ""), y = String(b ?? ""), nx = +x, ny = +y; return (isFinite(nx) && isFinite(ny) && x !== "" && y !== "") ? nx - ny : x.localeCompare(y); };
const branchesSorted = () => Store.list("branches").sort((a, b) => brCmp(a.code, b.code));
const arNorm = s => String(s ?? "").replace(/[إأآا]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\s\u0640]+/g, "").replace(/^ال/, "");
const BR_ALIAS = { "الوادي": "5", "وادي": "5", "خميس": "10", "المدينه": "11", "المدينة": "11", "حفر": "4", "الحسا": "14", "المعرض": "17" };
// كود الفرع من اسمه (من جدول الفروع أو القائمة الرسمية أو الاختصارات)
function brCodeOf(name) {
  const n = arNorm(name); if (!n) return "";
  const all = [...Store.list("branches").map(b => [String(b.code), b.name]), ...BR_DEFAULT];
  const ex = all.find(x => arNorm(x[1]) === n); if (ex) return ex[0];
  const inc = all.find(x => n.includes(arNorm(x[1])) || arNorm(x[1]).includes(n)); if (inc) return inc[0];
  const al = Object.keys(BR_ALIAS).find(k => n.includes(arNorm(k))); return al ? BR_ALIAS[al] : "";
}
const brNameOf = code => (Store.get("branches", code) || {}).name || (BR_DEFAULT.find(x => x[0] === String(code)) || [])[1] || "";
const prodName = code => (Store.get("products", code) || {}).name || code;
const matOf = code => Store.get("materials", code) || (Store.get("products", code) ? { code, name: prodName(code), unit: "K.G", typ: "raw", store: 12, issue: true } : null);
const formulasOf = code => Store.list("formulas").filter(f => f.product === code).sort((a, b) => a.fno - b.fno);
const productsSorted = () => Store.list("products").sort((a, b) => GROUPS.indexOf(a.grp) - GROUPS.indexOf(b.grp) || String(a.code).localeCompare(String(b.code)));
// الرصيد: من حركات الموقع، أو من المتكامل مباشرة إذا كانت المزامنة التلقائية تعمل لهذا المخزن
const erpSync = () => Store.get("sync", "erp") || null;
const useErp = store => S().bal_source !== "site" && Store.list("erp_bal").some(r => String(r.store) === String(store));
function balances(store) {
  const m = new Map();
  Store.list("moves").forEach(x => {
    if (store && String(x.store) !== String(store)) return;
    const k = x.item; const r = m.get(k) || { item: k, in: 0, out: 0, bal: 0 };
    if (x.qty >= 0) r.in += x.qty; else r.out -= x.qty; r.bal += x.qty; m.set(k, r);
  });
  if (store && useErp(store)) {
    m.forEach(r => { r.site = r.bal; r.erp = null; });
    Store.list("erp_bal").forEach(e => {
      if (String(e.store) !== String(store)) return;
      const r = m.get(e.item) || { item: e.item, in: 0, out: 0, bal: 0, site: 0 };
      r.erp = num(e.qty); r.bal = r.erp; r.src = "erp"; m.set(e.item, r);
    });
  }
  return m;
}
function erpSyncBanner(store) {
  const s = erpSync(), on = useErp(store);
  if (!s && !on) return "";
  const hrs = s ? (Date.now() - new Date(s.at).getTime()) / 36e5 : null;
  const old = hrs == null || hrs > 24;
  const ago = hrs == null ? "" : hrs < 1 ? `${Math.round(hrs * 60)} ${L("دقيقة", "min")}` : hrs < 48 ? `${Math.round(hrs)} ${L("ساعة", "h")}` : `${Math.round(hrs / 24)} ${L("يوم", "days")}`;
  return `<div class="sum ${old ? "warn" : "ok"}">🔄 ${on ? L("الأرصدة من المتكامل", "Balances from the ERP") : L("أرصدة المتكامل غير مستخدمة لهذا المخزن", "ERP balances not used for this store")}${s ? ` • ${L("آخر تحديث", "Last update")}: <b>${dt(s.at)}</b> (${L("منذ", "")} ${ago}) • ${s.kept} ${L("صنف", "items")}${s.by ? ` • ${esc(s.by)}` : s.agent ? ` • ${esc(s.agent)}` : ""}${s.report_date ? ` • ${L("تقرير حتى", "report as of")} ${esc(s.report_date)}` : ""}` : ""}${old ? ` — ${L("اضغط «تحديث الأرصدة» بملف جديد من المتكامل", "press “Update balances” with a new ERP file")}` : ""}</div>`;
}
/* ---------- تحديث الأرصدة يدوياً من ملف المتكامل (تقرير «رصيد المخزن في يوم معين /كمية» ← زر Excel) ---------- */
// تحويل وحدة المتكامل إلى وحدة الموقع: طن ×1000، كيلو كما هو، حبة/رول كما هو، عبوة/سطل/زجاجة × وزن العبوة
function erpToSite(item, unit, q) {
  const u = String(unit || "");
  if (/طن/.test(u)) return q * 1000;
  if (!u || /كيلو|كجم|kg/i.test(u)) return q;
  if (/حب|رول|pc/i.test(u)) return q;
  const p = Store.get("products", item);
  return p && num(p.pack_kg) ? q * num(p.pack_kg) : q;
}
function parseBalanceReport(rows) {
  let store = null, date = "";
  const out = [];
  rows.forEach(r => {
    const c0 = cleanCell(r[0]);
    const di = r.findIndex(x => /حتى\s*تاريخ/.test(x)); if (di >= 0 && r[di + 1]) date = cleanCell(r[di + 1]);
    if (/^كود\s*المخزن/.test(c0)) { store = cleanCell(r[1]); return; }
    if (!store || !c0 || /^كود\s*الصنف|^[اإ]جمال/.test(c0)) return;
    const unit = cleanCell(r[2]), qs = cleanCell(r[3]).replace(/,/g, "");
    if (!unit || qs === "" || !isFinite(Number(qs))) return;
    out.push({ store, item: c0, name: cleanCell(r[1]), unit, erp_qty: Number(qs) });
  });
  return { date, rows: out };
}
async function importErpBalances() {
  if (!(isAdmin() || can("s.move"))) return toast(L("لا تملك صلاحية تحديث الأرصدة", "No permission"));
  const file = await pickFile(".csv,.txt,.xlsx,.xls"); if (!file) return;
  let parsed;
  try { parsed = parseBalanceReport(await readErpTable(file)); } catch (e) { return toast("⚠ " + e.message, 5000); }
  if (!parsed.rows.length) return toast(L("الملف ليس تقرير «رصيد المخزن في يوم معين /كمية» أو لا يحتوي أصنافاً", "Not a store balance report"), 6000);
  const known = c => Store.get("products", c) || Store.get("materials", c);
  const keep = parsed.rows.filter(r => known(r.item)).map(r => ({ ...r, src: r, qty: round(erpToSite(r.item, r.unit, r.erp_qty), 4) }));
  const skip = parsed.rows.filter(r => !known(r.item));
  const stores = [...new Set(keep.map(r => r.store))];
  const prev = new Map(Store.list("erp_bal").map(e => [e.id, e]));
  const ids = new Set(keep.map(r => `${r.store}|${r.item}`));
  const zero = Store.list("erp_bal").filter(e => stores.includes(String(e.store)) && !ids.has(e.id) && num(e.qty) !== 0);
  const changed = keep.filter(r => { const p = prev.get(`${r.store}|${r.item}`); return !p || round(num(p.qty), 4) !== r.qty; });
  const b = openDlg(`🔄 ${L("تحديث الأرصدة من المتكامل", "Update balances from the ERP")}`, `
    <p class="note">${esc(file.name)}${parsed.date ? ` • ${L("التقرير حتى تاريخ", "Report as of")} <b>${esc(parsed.date)}</b>` : ""}</p>
    <div class="kpis">
      ${stores.map(s => `<div class="kpi main"><div class="l">${L("مخزن", "Store")} ${esc(s)}</div><div class="v">${keep.filter(r => r.store === s).length}</div><div class="s">${L("صنف مخصبات", "fertilizer items")}</div></div>`).join("")}
      <div class="kpi k4"><div class="l">${L("أرصدة تغيرت", "Changed")}</div><div class="v">${changed.length}</div></div>
      <div class="kpi k3"><div class="l">${L("أصبحت صفراً", "Now zero")}</div><div class="v">${zero.length}</div></div>
      <div class="kpi"><div class="l">${L("أصناف ليست في الموقع (تجاهل)", "Not in site (ignored)")}</div><div class="v">${skip.length}</div></div>
    </div>
    <div class="tw mt" style="max-height:340px;overflow:auto"><table><thead><tr><th>${L("مخزن", "Store")}</th><th>${L("الصنف", "Item")}</th><th>${L("في المتكامل", "In ERP")}</th><th>${L("في الموقع", "In site")}</th><th>${L("الرصيد السابق", "Previous")}</th></tr></thead><tbody>
      ${changed.slice(0, 200).map(r => { const p = prev.get(`${r.store}|${r.item}`); return `<tr><td>${esc(r.store)}</td><td><code>${esc(r.item)}</code> <small dir="ltr">${esc(r.name)}</small></td><td class="n">${fmt(r.erp_qty, 3)} ${esc(r.unit)}</td><td class="n"><b>${fmt(r.qty, 2)}</b> ${esc((matOf(r.item) || {}).unit || "")}</td><td class="n">${p ? fmt(p.qty, 2) : "—"}</td></tr>`; }).join("") || `<tr><td colspan="5" class="note">${L("لا يوجد تغيير عن آخر تحديث", "No change since last update")}</td></tr>`}
    </tbody></table></div>
    ${skip.length ? `<details class="mt"><summary style="cursor:pointer">${L("أصناف في الملف وليست في الموقع", "Items not in the site")} (${skip.length})</summary>${skip.map(r => `<div><code>${esc(r.item)}</code> <span dir="ltr">${esc(r.name)}</span> — ${fmt(r.erp_qty, 3)} ${esc(r.unit)}</div>`).join("")}</details>` : ""}
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="ebGo">🔄 ${L("تأكيد تحديث الأرصدة", "Confirm update")}</button></div>`, "mid", "dlg2");
  $("ebGo").onclick = async () => {
    $("ebGo").disabled = true;
    try {
      const at = nowIso();
      await Store.putMany("erp_bal", [...keep.map(r => ({ id: `${r.store}|${r.item}`, store: r.store, item: r.item, qty: r.qty, erp_qty: r.erp_qty, erp_unit: r.unit, ord: parsed.rows.indexOf(r.src || r), at })), ...zero.map(e => ({ ...e, qty: 0, erp_qty: 0, at }))]);
      await Store.put("sync", { id: "erp", at, kept: keep.length, changed: changed.length, zeroed: zero.length, stores, file: file.name, report_date: parsed.date, by: me.full_name });
      await Store.log("import", "erp_bal", file.name, `${L("تحديث الأرصدة من المتكامل", "ERP balance update")} • ${keep.length} ${L("صنف", "items")} • ${L("تغير", "changed")} ${changed.length}${parsed.date ? " • " + parsed.date : ""}`);
      closeDlg("dlg2"); toast(L("✓ تم تحديث الأرصدة من المتكامل", "✓ Balances updated"), 4000); route(true);
    } catch (e) { $("ebGo").disabled = false; toast("⚠ " + (e.message || e), 5000); }
  };
}
// لترات العبوة الواحدة من اسم العبوة (20LTR / 13.3 LTR / 1.5LT)
function packLitersOf(p) { if (!p) return 0; if (num(p.pack_l) > 0) return num(p.pack_l); const m = String(p.pack || "").match(/([\d.]+)\s*(LTR|LT|L|لتر)\b/i); return m ? num(m[1]) : 0; }
// اللترات: عدد العبوات × لترات العبوة (مثل المتكامل)، وإلا من الكثافة
function litersOf(p, kg) { if (!p || p.unit !== "LITER") return 0; const pl = packLitersOf(p); if (pl && p.pack_kg) return kg / p.pack_kg * pl; if (p.liters) return kg * p.liters / 1000; if (p.sg) return kg / p.sg; return 0; }
function kgFromLiters(p, L) { const pl = packLitersOf(p); if (pl && p.pack_kg) return L / pl * p.pack_kg; if (p.liters) return L * 1000 / p.liters; if (p.sg) return L * p.sg; return L; }
function packsOf(p, kg) { return p && p.pack_kg ? kg / p.pack_kg : 0; }
// وحدات إدخال أمر الإنتاج المتاحة للصنف
function entryModes(p) {
  const m = [["kg", L("بالكيلو جرام", "By kg"), L("الكمية (كجم)", "Quantity (kg)")]];
  if (p && (p.unit === "LITER" || packLitersOf(p))) m.push(["l", L("باللتر", "By liters"), L("الكمية (لتر)", "Quantity (liters)")]);
  if (p && p.pack_kg) m.push(["packs", `${L("بعدد العبوات", "By packs")} (${p.pack || ""})`, `${L("عدد العبوات", "Packs")} (${p.pack || ""})`]);
  m.push(["t", L("بالطن", "By tonnes"), L("الكمية (طن)", "Quantity (t)")]);
  if (p && p.unit === "LITER") m.sort((x, y) => (y[0] === "l") - (x[0] === "l")); // السائل: اللتر أولاً
  return m;
}
// إدخال أمر الإنتاج باللتر: الكيلو = اللتر × الكثافة (مثل قائمة مكونات المتكامل: 8,877 لتر × 1.5 = 13,315.5 كجم ← 666 عبوة)
const kgOfLEntry = (p, L) => p && num(p.sg) > 0 ? L * num(p.sg) : kgFromLiters(p, L);
const lOfKgEntry = (p, kg) => p && num(p.sg) > 0 ? kg / num(p.sg) : litersOf(p, kg);
function kgFromEntry(p, mode, v) { v = num(v); if (mode === "l") return kgOfLEntry(p, v); if (mode === "packs") return v * (p.pack_kg || 0); if (mode === "t") return v * 1000; return v; }
function entryFromKg(p, mode, kg) { if (mode === "l") return round(lOfKgEntry(p, kg), 2); if (mode === "packs") return round(packsOf(p, kg), 2); if (mode === "t") return round(kg / 1000, 3); return round(kg, 3); }
// مواد التعبئة بالقطعة: بعدد العبوات الفعلي (مثلاً 306 عبوة) وليس النسبة لكل 1000 (302.94)
function pcsReq(p, per, qty) {
  const raw = per * qty / 1000;
  if (p && p.pack_kg) {
    const k = per * p.pack_kg / 1000, kr = Math.round(k);
    if (kr >= 1 && Math.abs(k - kr) <= 0.15) return kr * Math.ceil(qty / p.pack_kg - 1e-6);
  }
  return Math.ceil(raw - 1e-6);
}
// تقريب كميات الفورمة لأقرب رقم صحيح (إعداد round_qty، افتراضياً مفعل)
const roundOn = () => { const v = S().round_qty; return v !== false && v !== "false"; };
const roundQty = v => roundOn() ? Math.round(num(v)) : round(v, 3);
const qd = () => roundOn() ? 0 : 3;
// الفورمة دائماً لكل 1000 كجم؛ السائل يُدخل باللتر افتراضياً ويُحوَّل إلى كجم قبل تطبيق النسب
const isLiqP = p => !!p && p.unit === "LITER";
const defEntryMode = p => isLiqP(p) ? "l" : "kg";
function calcLines(f, qty) {
  const p = Store.get("products", f.product);
  return (f.lines || []).map((l, i) => {
    const m = matOf(l.item) || {};
    const unit = l.unit || m.unit || "";
    const req = unit === "PCS" ? pcsReq(p, num(l.qty), qty) : roundQty(num(l.qty) * qty / 1000);
    return { n: i + 1, item: l.item, desc: l.desc || m.name || "", typ: l.typ || m.typ || "raw", unit, per: num(l.qty), req, actual: req, store: m.store || 12, issue: l.typ !== "water" && m.issue !== false };
  });
}
// مفتاح مقارنة الكود: الأكواد المختلفة ولو بحرف أو رقم ليست مكررة؛ يتجاهل فقط المسافات وحالة الأحرف
const codeKey = c => String(c ?? "").replace(/^'+/, "").replace(/\s+/g, "").toUpperCase();
function searchMatch(q, ...fields) { if (!q) return true; const n = norm(q); return fields.some(f => norm(f).includes(n)) || fields.some(f => String(f ?? "").toLowerCase().includes(q.toLowerCase())); }
function addCodeOf(code) { const p = Store.get("products", code); if (p && p.add_code) return p.add_code; const a = Store.list("addcodes").find(x => x.item === code); return a ? a.add_code : ""; }

/* ---------- حفظ البيانات الأساسية (مباشر أو بطلب اعتماد) ---------- */
async function saveMaster(tbl, row, before, summary, op = "put") {
  if (!can("m.edit") && !can("m.direct")) { toast(L("لا تملك صلاحية التعديل", "No edit permission")); return false; }
  const direct = isAdmin() || can("m.direct") || !S().require_approval;
  if (direct) {
    if (op === "del") await Store.del(tbl, row.id); else { if (before && before.id !== row.id) await Store.del(tbl, before.id); await Store.put(tbl, row); }
    await Store.log(op === "del" ? "delete" : before ? "update" : "create", tbl, row.id, summary);
    toast(L("✓ تم الحفظ", "✓ Saved")); return true;
  }
  const rq = { id: uid(), at: nowIso(), by: me.email, by_name: me.full_name, tbl, key: row.id, op, data: row, before: before || null, summary, status: "pending" };
  await Store.put("requests", rq);
  await Store.log("request", tbl, row.id, summary);
  toast(L("📨 أُرسل التعديل للمدير للاعتماد", "📨 Sent to admin for approval"), 3500); return "pending";
}
async function applyRequest(rq, approve, reason = "") {
  if (approve) {
    if (rq.op === "del") await Store.del(rq.tbl, rq.key);
    else { if (rq.before && rq.before.id !== rq.data.id) await Store.del(rq.tbl, rq.before.id); await Store.put(rq.tbl, rq.data); }
    if (rq.tbl === "products" && rq.extra && rq.extra.formulas) await Store.putMany("formulas", rq.extra.formulas);
  }
  rq.status = approve ? "approved" : "rejected"; rq.decided_by = me.full_name; rq.decided_at = nowIso(); rq.reason = reason;
  await Store.put("requests", rq);
  await Store.log(approve ? "approve" : "reject", rq.tbl, rq.key, (approve ? "✓ " : "✗ ") + rq.summary + (reason ? " — " + reason : ""));
}

/* =====================================================================
   🌳 المؤثرات المتحركة: أشجار وخضرة
   ===================================================================== */
const SVG_TREE = (c1, c2, trunk = "#8a5a3b") => `<svg viewBox="0 0 60 90"><rect x="27" y="52" width="6" height="36" rx="2" fill="${trunk}"/><circle cx="30" cy="34" r="20" fill="${c1}"/><circle cx="18" cy="44" r="13" fill="${c2}"/><circle cx="42" cy="44" r="13" fill="${c2}"/><circle cx="30" cy="22" r="13" fill="${c2}" opacity=".9"/><circle cx="24" cy="28" r="4" fill="#fff" opacity=".18"/></svg>`;
const SVG_PINE = (c1, c2) => `<svg viewBox="0 0 50 90"><rect x="22" y="66" width="6" height="22" rx="2" fill="#7a4e33"/><path d="M25 4 L45 40 H33 L47 62 H3 L17 40 H5 Z" fill="${c1}"/><path d="M25 4 L45 40 H33 L47 62 H25 Z" fill="${c2}" opacity=".7"/></svg>`;
const SVG_LEAF = c => `<svg viewBox="0 0 20 20"><path d="M3 17 C3 7 9 2 18 2 C18 11 13 17 3 17 Z" fill="${c}"/><path d="M3 17 L14 6" stroke="rgba(255,255,255,.6)" stroke-width="1"/></svg>`;
const SVG_BIRD = `<svg viewBox="0 0 30 14"><path d="M1 7 Q8 0 15 7 Q22 0 29 7" stroke="#2c4b63" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const SVG_SPROUT = `<svg viewBox="0 0 22 26"><path d="M11 26 V12" stroke="#2f8a5c" stroke-width="2"/><path d="M11 14 C4 14 2 8 2 5 C7 5 11 8 11 14 Z" fill="#4fb57c"/><path d="M11 12 C18 12 20 6 20 3 C15 3 11 6 11 12 Z" fill="#7cc98f"/></svg>`;
function hills() {
  return `<svg viewBox="0 0 1440 170" preserveAspectRatio="none"><path d="M0 110 Q180 40 380 95 T780 85 T1150 70 T1440 95 V170 H0 Z" fill="#a9dcb6" opacity=".75"/><path d="M0 135 Q240 80 520 125 T1000 115 T1440 120 V170 H0 Z" fill="#7cc98f" opacity=".85"/><path d="M0 155 Q300 125 640 150 T1440 145 V170 H0 Z" fill="#4fae78"/></svg>`;
}
function leafFx(host) {
  if (!host || host.querySelector(":scope > .leaf-fx")) return;
  const d = document.createElement("div"); d.className = "leaf-fx"; d.setAttribute("aria-hidden", "true");
  const leafC = ["#4fb57c", "#7cc98f", "#2f9a63", "#a6d96a", "#F2B33D", "#12C2C2"];
  let h = `<div class="sun"></div><div class="hills">${hills()}</div>`;
  const trees = [[4, 70, 105, 0], [12, 48, 72, 1], [22, 40, 64, 0], [74, 56, 84, 1], [84, 74, 112, 0], [93, 44, 66, 1], [48, 34, 52, 0]];
  trees.forEach(([x, w, hgt, pine], i) => h += `<div class="tree" style="left:${x}%;width:${w}px;height:${hgt}px;animation-duration:${5 + i * .7}s;animation-delay:-${i * 1.3}s">${pine ? SVG_PINE("#2f8a5c", "#4fae78") : SVG_TREE("#3aa56b", "#6cc28a")}</div>`);
  for (let i = 0; i < 12; i++) h += `<span class="leaf" style="left:${(i * 8.3 + Math.random() * 6).toFixed(1)}%;width:${12 + Math.round(Math.random() * 10)}px;height:${12 + Math.round(Math.random() * 10)}px;animation-duration:${14 + Math.random() * 14}s;animation-delay:-${(Math.random() * 24).toFixed(1)}s">${SVG_LEAF(leafC[i % leafC.length])}</span>`;
  h += `<div class="bird" style="top:12%;animation-duration:38s;animation-delay:-6s">${SVG_BIRD}</div><div class="bird" style="top:16%;width:22px;animation-duration:44s;animation-delay:-9s">${SVG_BIRD}</div><div class="bird" style="top:9%;width:18px;animation-duration:52s;animation-delay:-30s">${SVG_BIRD}</div>`;
  d.innerHTML = h; host.prepend(d);
}
function headFx() {
  const hd = document.querySelector("#app header"); if (!hd || hd.querySelector(".head-fx")) return;
  const d = document.createElement("div"); d.className = "head-fx"; d.setAttribute("aria-hidden", "true");
  let h = "";
  ["#4fb57c", "#F2B33D", "#7cc98f", "#12C2C2"].forEach((c, i) => h += `<div class="hl" style="top:${6 + i * 11}px;animation-duration:${24 + i * 7}s;animation-delay:-${i * 6}s">${SVG_LEAF(c)}</div>`);
  [6, 21, 37, 58, 79, 93].forEach((x, i) => h += `<div class="sprout" style="left:${x}%;animation-delay:-${i * 1.2}s">${SVG_SPROUT}</div>`);
  d.innerHTML = h; hd.prepend(d);
}

/* =====================================================================
   البحث العام
   ===================================================================== */
function globalSearch() {
  const q = $("gq").value.trim(), box = $("gres");
  if (q.length < 2) { box.classList.add("hidden"); return; }
  const P = Store.list("products").filter(p => searchMatch(q, p.code, p.name, p.add_code)).slice(0, 8);
  const F = Store.list("formulas").filter(f => searchMatch(q, f.run_code, f.cost_code)).slice(0, 5);
  const M = Store.list("materials").filter(m => searchMatch(q, m.code, m.name, m.add_code)).slice(0, 8);
  const O = Store.list("orders").filter(o => searchMatch(q, o.no, o.batch, o.erp_no, o.product)).slice(0, 6);
  const A = Store.list("addcodes").filter(a => searchMatch(q, a.add_code, a.item, a.name)).slice(0, 6);
  let h = "";
  if (P.length) h += `<div class="gh">📦 ${L("المنتجات", "Products")}</div>` + P.map(p => `<button data-k="p" data-id="${esc(p.code)}"><code>${esc(p.code)}</code> ${esc(p.name)} <span class="tag ${p.grp}">${esc(p.add_code || "")}</span></button>`).join("");
  if (F.length) h += `<div class="gh">🧾 ${L("التشغيلات", "Runs")}</div>` + F.map(f => `<button data-k="p" data-id="${esc(f.product)}"><code>${esc(f.run_code)}</code> ${esc(prodName(f.product))} • ${L("فورمة", "F")} ${f.fno}</button>`).join("");
  if (M.length) h += `<div class="gh">🧪 ${L("الخامات", "Materials")}</div>` + M.map(m => `<button data-k="m" data-id="${esc(m.code)}"><code>${esc(m.code)}</code> ${esc(m.name)}</button>`).join("");
  if (O.length) h += `<div class="gh">🏭 ${L("أوامر الإنتاج", "Orders")}</div>` + O.map(o => `<button data-k="o" data-id="${esc(o.id)}"><code>${esc(o.no)}</code> ${esc(prodName(o.product))} <span class="tag st-${o.status}">${esc(stageName(o.status))}</span></button>`).join("");
  if (A.length) h += `<div class="gh">🏷️ ${L("الأكواد الإضافية", "Extra codes")}</div>` + A.map(a => `<button data-k="a" data-id="${esc(a.item)}"><code>${esc(a.add_code)}</code> ${esc(a.name)} <small>(${esc(a.item)})</small></button>`).join("");
  box.innerHTML = h || `<div class="empty">${L("لا توجد نتائج", "No results")}</div>`;
  box.classList.remove("hidden");
  $$("button", box).forEach(b => b.onclick = () => {
    box.classList.add("hidden"); $("gq").value = "";
    const k = b.dataset.k, id = b.dataset.id;
    if (k === "p") showProduct(id); else if (k === "m") showMaterial(id); else if (k === "o") showOrder(id);
    else { if (Store.get("products", id)) showProduct(id); else if (Store.get("materials", id)) showMaterial(id); else go("codes", "list"); }
  });
}

/* =====================================================================
   التشغيل
   ===================================================================== */
function wireShell() {
  $("loginForm").onsubmit = doLogin;
  $("lgFirst").onclick = firstLogin;
  $("lgLang").onclick = () => setLang(LANG === "en" ? "ar" : "en");
  $("bLang").onclick = () => setLang(LANG === "en" ? "ar" : "en");
  $("bOut").onclick = logout;
  $("sync").style.cursor = "pointer"; $("sync").onclick = () => { if ($("sync").dataset.stale) { route(true); setSync(CLOUD ? RT_OK : true); } };
  verCheck(); setInterval(verCheck, 10 * 60 * 1000);
  // البيانات تصل لحظياً؛ زر التحديث يعيد العرض فوراً، ويعيد التحميل الكامل فقط إذا انقطع الاتصال اللحظي أو مع Shift
  $("bRefresh").onclick = async e => {
    if (CLOUD && (!RT_OK || e.shiftKey)) { toast(L("جارِ التحديث…", "Reloading…")); await Store.load(); if (!RT_OK && rtChan) { try { sb.removeChannel(rtChan); } catch (x) {} rtChan = null; startRealtime(); } }
    else if (!CLOUD) await Local.load();
    route(true); setSync(CLOUD ? RT_OK : true); toast(L("✓ تم التحديث", "✓ Updated"));
  };
  $("bTheme").onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("pf-theme", t); } catch (e) {} };
  $("bFx").onclick = () => { const off = document.body.classList.toggle("fx-off"); try { localStorage.setItem("pf-fx", off ? "off" : "on"); } catch (e) {} toast(off ? L("تم إيقاف الحركة", "Animation off") : L("🌳 الأشجار تتمايل من جديد", "🌳 Animation on")); };
  try { if (localStorage.getItem("pf-fx") === "off") document.body.classList.add("fx-off"); } catch (e) {}
  $("gq").oninput = debounce(globalSearch, 180);
  $("gq").onkeydown = e => { if (e.key === "Escape") { $("gres").classList.add("hidden"); $("gq").blur(); } if (e.key === "Enter") { const b = $("gres").querySelector("button"); if (b) b.click(); } };
  document.addEventListener("click", e => { if (!e.target.closest(".gsearch")) $("gres").classList.add("hidden"); });
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("gq").focus(); } });
  leafFx($("login")); leafFx($("app")); headFx();
}
function setLang(l) {
  LANG = l; try { localStorage.setItem("pf-lang", l); } catch (e) {}
  document.documentElement.lang = l; document.documentElement.dir = l === "en" ? "ltr" : "rtl";
  paintLogin(); if (me) { paintShell(); route(true); }
}
// عند تحديث الصفحة والجلسة قائمة: لا نعرض شاشة الدخول، بل شاشة تحميل ثم نفس الصفحة (#hash)
function endBoot() { document.documentElement.classList.remove("booting"); }
async function boot() {
  wireShell();
  if (!CLOUD) await Local.load();
  paintLogin();
  try {
    let had = false;
    if (CLOUD) { const { data } = await sb.auth.getSession(); if (data.session) { had = true; document.documentElement.classList.add("booting"); await afterAuth(); } }
    else { const u = sessionStorage.getItem("pf-user"); if (u) { had = true; document.documentElement.classList.add("booting"); await afterAuth(u); } }
    if (!had || !me) endBoot();
  } catch (e) { endBoot(); $("lgMsg").textContent = dbErr ? dbErr(e) : e.message; }
}
document.addEventListener("DOMContentLoaded", boot);

/* ---------- مربع بحث لاختيار صنف بالكتابة (كود / كود إضافي / اسم) ---------- */
// items: [{code, name, sub}] ، onPick(item) — Enter يختار أول نتيجة، والأسهم للتنقل
function itemPicker(inp, items, onPick, o = {}) {
  const box = document.createElement("div"); box.className = "ipk-list hidden"; (inp.closest("dialog") || document.body).appendChild(box);
  // القائمة ثابتة فوق كل شيء (حتى لا تقصها النوافذ والجداول)، وتفتح لأعلى إن لم يكن هناك مكان بالأسفل
  const place = () => { const r = inp.getBoundingClientRect(), below = innerHeight - r.bottom; box.style.width = Math.max(r.width, 320) + "px"; box.style.left = Math.max(8, Math.min(r.left, innerWidth - Math.max(r.width, 320) - 8)) + "px"; if (below < 220 && r.top > below) { box.style.top = ""; box.style.bottom = (innerHeight - r.top + 4) + "px"; box.style.maxHeight = Math.min(300, r.top - 12) + "px"; } else { box.style.bottom = ""; box.style.top = (r.bottom + 4) + "px"; box.style.maxHeight = Math.min(300, below - 12) + "px"; } };
  inp.setAttribute("autocomplete", "off");
  let hits = [], at = 0;
  const close = () => { box.classList.add("hidden"); hits = []; };
  const pick = it => { close(); inp.value = ""; onPick(it); };
  const draw = () => {
    const q = inp.value.trim();
    if (!q && !o.showAll) { close(); return; }
    const n = norm(q), exact = items.filter(x => norm(x.code) === n || norm(x.add_code) === n);
    hits = [...exact, ...items.filter(x => !exact.includes(x) && searchMatch(q, x.code, x.name, x.add_code, x.sub))].slice(0, o.max || 30);
    at = 0;
    box.innerHTML = hits.length ? hits.map((x, i) => `<div class="ipk-i ${i === at ? "on" : ""}" data-i="${i}"><code>${esc(x.code)}</code>${x.add_code ? ` <span class="ipk-a">${esc(x.add_code)}</span>` : ""} <span dir="ltr">${esc(x.name)}</span>${x.sub ? ` <small>${esc(x.sub)}</small>` : ""}</div>`).join("") : `<div class="ipk-e">${L("لا توجد نتائج", "No matches")}</div>`;
    box.classList.remove("hidden"); place();
    $$(".ipk-i", box).forEach(d => d.onmousedown = e => { e.preventDefault(); pick(hits[+d.dataset.i]); });
  };
  const mark = () => $$(".ipk-i", box).forEach((d, i) => { d.classList.toggle("on", i === at); if (i === at) d.scrollIntoView({ block: "nearest" }); });
  inp.addEventListener("input", draw);
  inp.addEventListener("focus", () => { if (inp.value.trim() || o.showAll) draw(); });
  inp.addEventListener("blur", () => setTimeout(close, 150));
  new MutationObserver(() => { if (!document.body.contains(inp)) { box.remove(); } }).observe(document.body, { childList: true, subtree: true });
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (hits.length) { at = (at + 1) % hits.length; mark(); } }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (hits.length) { at = (at - 1 + hits.length) % hits.length; mark(); } }
    else if (e.key === "Enter") { e.preventDefault(); if (!hits.length) draw(); if (hits[at]) pick(hits[at]); }
    else if (e.key === "Escape") close();
  });
}
// كل الأصناف (خامات وتعبئة ومنتجات) لمربع البحث
const allItemsForPick = () => [
  ...Store.list("materials").filter(x => x.active !== false).map(x => ({ code: x.code, name: x.name, add_code: addCodeOf(x.code), sub: typName(x.typ) + " • " + x.unit, kind: "mat" })),
  ...productsSorted().map(x => ({ code: x.code, name: x.name, add_code: x.add_code || "", sub: L("منتج تام", "Finished") + (x.grp ? " • " + x.grp : ""), kind: "fg" }))
];

/* ---------- حقول التاريخ الفارغة ----------
   كروم بالعربي يكتب «يوم/شهر/سنة» بحروف معكوسة داخل حقل التاريخ الفارغ. الحل: الحقل الفارغ يظهر كنص عادي
   بعبارة واضحة، وعند الضغط عليه يتحول لحقل تاريخ ويفتح التقويم مباشرة، وإذا تُرك فارغاً يرجع نصاً. */
function fixDateInputs(root) {
  (root || document).querySelectorAll('input[type="date"]:not([data-dt])').forEach(el => {
    el.dataset.dt = "1";
    if (!el.value) { el.type = "text"; el.placeholder = L("اختر التاريخ 📅", "Pick a date 📅"); el.classList.add("dt-empty"); }
  });
}
document.addEventListener("focusin", e => {
  const el = e.target; if (!el.dataset || !el.dataset.dt || el.type !== "text") return;
  el.type = "date"; el.classList.remove("dt-empty");
  try { el.showPicker && el.showPicker(); } catch (x) {}
});
document.addEventListener("focusout", e => {
  const el = e.target; if (!el.dataset || !el.dataset.dt || el.type !== "date" || el.value) return;
  setTimeout(() => { if (document.activeElement !== el && !el.value) { el.type = "text"; el.classList.add("dt-empty"); } }, 200);
});
new MutationObserver(ms => { for (const m of ms) if (m.addedNodes.length) { fixDateInputs(); break; } }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- توقيع كل مستخدم (يظهر بالأزرق تحت الاسم في الاعتمادات والطباعة والتصدير) ----------
   سجل signatures: {id: email, email, name, img: dataURL PNG شفاف بالأزرق, at} */
const SIG_BLUE = [28, 85, 150];
const emailByName = n => { if (!n) return ""; const u = DB.users.find(x => (x.full_name || "") === n || x.email === n); return u ? u.email : ""; };
const sigOf = email => { const r = email ? Store.get("signatures", String(email).toLowerCase()) : null; return r && r.img ? r.img : ""; };
// خلية توقيع: الاسم ثم صورة التوقيع إن وُجدت
function sigCell(title, name, email) {
  const img = sigOf(email || emailByName(name));
  return `<div>${esc(title)}<br><span class="sg-nm">${esc(name || "")}</span>${img ? `<img class="sg-img" src="${img}" alt="">` : ""}</div>`;
}
/* ---------- اعتمادات النماذج المصدرة (العمولة وقائمة الأسعار): إعداد المحاسب • المراجعة • الرئيس التنفيذي ----------
   السجل settings/approvals: الأسماء وصور التوقيع وإظهار كل مربع لكل نموذج */
const APV_ROLES = () => [["acct", L("إعداد المحاسب", "Prepared by accountant")], ["rev", L("المراجعة", "Reviewed by")], ["ceo", L("الرئيس التنفيذي", "Chief executive officer")]];
const APV_DOCS = () => [["comm", L("العمولة", "Commission")], ["plist", L("قائمة الأسعار", "Price list")]];
function apvCfg() {
  const c = JSON.parse(JSON.stringify(Store.get("settings", "approvals") || {})), pl = (DB.t.plist && Store.get("plist", "cfg")) || {};
  c.roles = c.roles || {}; c.docs = c.docs || {};
  APV_ROLES().forEach(([k]) => { c.roles[k] = { name: "", sig: "", show_sig: true, ...(c.roles[k] || {}) }; });
  if (!Store.get("settings", "approvals")) { c.roles.ceo.name = pl.ceo_name || S().ceo_name || ""; c.roles.ceo.sig = pl.ceo_sig || ""; c.roles.ceo.show_sig = !!pl.show_sig; }
  APV_DOCS().forEach(([d]) => { c.docs[d] = { acct: true, rev: true, ceo: true, ...(c.docs[d] || {}) }; });
  return c;
}
const canApv = () => isAdmin() || can("c.edit") || can("c.approve") || can("s.plist") || can("b.manage");
// people: { acct: {name, email}, ... } أسماء من سير العمل (تُستخدم إن لم يُكتب اسم في الإعدادات)
function apvBoxes(doc, people = {}) {
  const c = apvCfg(), on = APV_ROLES().filter(([k]) => c.docs[doc] && c.docs[doc][k] !== false);
  if (!on.length) return "";
  return `<div class="apv apv-${on.length}">${on.map(([k, t]) => { const r = c.roles[k], p = people[k] || {}, nm = r.name || p.name || "", img = r.show_sig ? (r.sig || (nm ? sigOf(p.email || emailByName(nm)) : "")) : "";
    return `<div class="apv-b"><div class="apv-t">${esc(BI(t))}</div><div class="apv-l"><span>${esc(BI(L("الاسم", "Name")))}:</span><b>${esc(nm)}</b></div><div class="apv-s"><span>${esc(BI(L("التوقيع", "Signature")))}:</span><i>${img ? `<img src="${img}" alt="">` : ""}</i></div></div>`; }).join("")}</div>`;
}
async function apvDlg(after) {
  const c = apvCfg();
  const draw = () => {
    const B = openDlg("✍️ " + L("اعتمادات النماذج المصدرة", "Approval boxes on exported forms"), `
      <p class="note">${L("الأسماء تظهر في مربعات الاعتماد بالعمولة وقائمة الأسعار. إن تُرك الاسم فارغاً يظهر اسم من قام بالخطوة في الموقع (للعمولة). التوقيع يظهر فقط عند تفعيل «إظهار التوقيع».", "Names print in the approval boxes. Signature prints only when enabled.")}</p>
      <div class="tw"><table><thead><tr><th>${L("الخانة", "Box")}</th><th>${L("الاسم", "Name")}</th><th>${L("التوقيع", "Signature")}</th><th>${L("إظهار التوقيع", "Show signature")}</th></tr></thead><tbody>
      ${APV_ROLES().map(([k, t]) => `<tr><td><b>${esc(t)}</b></td><td><input id="apN_${k}" value="${esc(c.roles[k].name)}" placeholder="${L("الاسم", "Name")}"></td>
        <td><div class="row">${c.roles[k].sig ? `<img src="${c.roles[k].sig}" style="max-height:38px;max-width:120px;background:#fff">` : `<span class="note">${L("لا يوجد", "None")}</span>`}<button class="btn sm ghost" data-up="${k}">📤</button>${c.roles[k].sig ? `<button class="btn sm red" data-rm="${k}">🗑️</button>` : ""}</div></td>
        <td class="c"><input type="checkbox" id="apS_${k}" ${c.roles[k].show_sig ? "checked" : ""}></td></tr>`).join("")}
      </tbody></table></div>
      <h4>${L("إظهار المربعات في كل نموذج", "Boxes shown on each form")}</h4>
      <div class="tw"><table><thead><tr><th>${L("النموذج", "Form")}</th>${APV_ROLES().map(([, t]) => `<th class="c">${esc(t)}</th>`).join("")}</tr></thead><tbody>
      ${APV_DOCS().map(([d, t]) => `<tr><td><b>${esc(t)}</b></td>${APV_ROLES().map(([k]) => `<td class="c"><input type="checkbox" id="apD_${d}_${k}" ${c.docs[d][k] !== false ? "checked" : ""}></td>`).join("")}</tr>`).join("")}
      </tbody></table></div>
      <div class="row mt"><button class="btn" id="apOk">💾 ${L("حفظ", "Save")}</button><button class="btn ghost" onclick="closeDlg()">${L("إلغاء", "Cancel")}</button></div>`);
    const grab = () => { APV_ROLES().forEach(([k]) => { c.roles[k].name = $("apN_" + k).value.trim(); c.roles[k].show_sig = $("apS_" + k).checked; }); APV_DOCS().forEach(([d]) => APV_ROLES().forEach(([k]) => c.docs[d][k] = $(`apD_${d}_${k}`).checked)); };
    $$("[data-up]", B).forEach(b => b.onclick = async () => { grab(); const d = await plImgFile("sig"); if (d) { c.roles[b.dataset.up].sig = d; c.roles[b.dataset.up].show_sig = true; } draw(); });
    $$("[data-rm]", B).forEach(b => b.onclick = () => { grab(); c.roles[b.dataset.rm].sig = ""; draw(); });
    $("apOk").onclick = async () => { grab(); await Store.put("settings", { id: "approvals", roles: c.roles, docs: c.docs }); Store.log("edit", "settings", "approvals", L("اعتمادات النماذج", "Approval boxes")); closeDlg(); toast(L("✓ تم الحفظ", "✓ Saved")); if (after) after(); };
  };
  draw();
}
// تحويل أي صورة/رسم إلى توقيع أزرق بخلفية شفافة ومقصوص على حدوده
function sigFromCanvas(src) {
  const w = src.width, h = src.height, cx = src.getContext("2d"), d = cx.getImageData(0, 0, w, h), px = d.data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, a = px[i + 3] / 255, lum = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
    const ink = a * (1 - lum); // الحبر = الأغمق
    const al = ink < 0.18 ? 0 : Math.min(1, (ink - 0.18) / 0.5);
    px[i] = SIG_BLUE[0]; px[i + 1] = SIG_BLUE[1]; px[i + 2] = SIG_BLUE[2]; px[i + 3] = Math.round(al * 255);
    if (al > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return "";
  cx.putImageData(d, 0, 0);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, sc = Math.min(1, 420 / bw, 150 / bh);
  const out = document.createElement("canvas"); out.width = Math.max(1, Math.round(bw * sc)); out.height = Math.max(1, Math.round(bh * sc));
  out.getContext("2d").drawImage(src, x0, y0, bw, bh, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}
function editSignature(email, name) {
  email = String(email || me.email).toLowerCase(); name = name || me.full_name;
  const cur = sigOf(email);
  const b = openDlg(`✍️ ${L("التوقيع", "Signature")} — ${name}`, `
    <p class="note">${L("ارسم توقيعك بالماوس أو بإصبعك على الشاشة، أو ارفع صورة توقيع على ورقة بيضاء. سيظهر باللون الأزرق تحت اسمك عند الاعتماد وفي الطباعة وملفات PDF.", "Draw your signature or upload a photo of it on white paper. It appears in blue under your name on approvals, prints and PDFs.")}</p>
    ${cur ? `<div class="row"><span class="note">${L("التوقيع الحالي", "Current")}:</span><img class="sg-prev" src="${cur}"></div>` : ""}
    <canvas id="sgPad" class="sg-pad mt" width="1040" height="360"></canvas>
    <div class="row mt"><button class="btn sm ghost" id="sgClr">🧽 ${L("مسح", "Clear")}</button><button class="btn sm ghost" id="sgUp">🖼️ ${L("رفع صورة توقيع", "Upload image")}</button>${cur ? `<button class="btn sm red" id="sgDel">🗑️ ${L("حذف التوقيع", "Delete")}</button>` : ""}<span class="sp"></span><img id="sgOut" class="sg-prev" style="display:none"></div>
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="sgSv">💾 ${L("حفظ التوقيع", "Save signature")}</button></div>`, "mid", "dlg2");
  const cv = $("sgPad"), cx = cv.getContext("2d"); let drawing = false, dirty = false, last = null;
  const clear = () => { cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); dirty = false; $("sgOut").style.display = "none"; };
  clear();
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.onpointerdown = e => { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drawing) return; const p = pos(e); cx.strokeStyle = "#1C5596"; cx.lineWidth = 6; cx.lineCap = cx.lineJoin = "round"; cx.beginPath(); cx.moveTo(...last); cx.lineTo(...p); cx.stroke(); last = p; dirty = true; };
  cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
  $("sgClr").onclick = clear;
  $("sgUp").onclick = async () => {
    const f = await pickFile("image/*"); if (!f) return;
    const img = new Image(); img.src = URL.createObjectURL(f); await img.decode();
    clear(); const sc = Math.min(cv.width / img.width, cv.height / img.height); const w = img.width * sc, h = img.height * sc;
    cx.drawImage(img, (cv.width - w) / 2, (cv.height - h) / 2, w, h); dirty = true;
    // معاينة النتيجة الزرقاء
    const tmp = document.createElement("canvas"); tmp.width = cv.width; tmp.height = cv.height; tmp.getContext("2d").drawImage(cv, 0, 0);
    const prev = sigFromCanvas(tmp); if (prev) { $("sgOut").src = prev; $("sgOut").style.display = ""; }
  };
  if ($("sgDel")) $("sgDel").onclick = async () => { if (!await ask(L("حذف التوقيع؟", "Delete signature?"))) return; await Store.del("signatures", email); await Store.log("delete", "signatures", email, L("حذف توقيع", "Signature deleted")); closeDlg("dlg2"); toast(L("✓ تم الحذف", "✓ Deleted")); route(true); };
  $("sgSv").onclick = async () => {
    if (!dirty) return toast(L("ارسم التوقيع أولاً", "Draw your signature first"));
    const tmp = document.createElement("canvas"); tmp.width = cv.width; tmp.height = cv.height; tmp.getContext("2d").drawImage(cv, 0, 0);
    const img = sigFromCanvas(tmp); if (!img) return toast(L("التوقيع فارغ", "Signature is empty"));
    await Store.put("signatures", { id: email, email, name, img, at: nowIso(), by: me.full_name });
    await Store.log("update", "signatures", email, L("حفظ توقيع", "Signature saved"));
    closeDlg("dlg2"); toast(L("✓ تم حفظ التوقيع", "✓ Signature saved")); paintShell(); route(true);
  };
}
