/* =====================================================================
   🏬 طلبات التحويل من الفروع إلى الإدارة (نموذج طلب شراء فرع / ORDER FORM)
   - كل مستخدم فرع يرى طلبات الفروع المسئول عنها فقط (صلاحيات br:<كود الفرع>)
   - الإدارة (b.all) ترى كل الفروع، و(b.manage) تعتمد وترفض وتشحن
   - الحماية الفعلية على السحابة بملف sql/04_branches_commission.sql
   جداول: branches {id=code, code, name, region, address, phone, delivery, rep, active}
           breq {id=no, no, branch, branch_name, date, status, pay, deliv, address, phone, deliv_addr, notes, lines[], history[]}
   ===================================================================== */
const BR_ST = () => [["draft", L("مسودة", "Draft"), "📝"], ["sent", L("مرسل للإدارة", "Sent to management"), "📨"], ["approved", L("معتمد", "Approved"), "✅"], ["shipped", L("تم الشحن", "Shipped"), "🚚"], ["received", L("تم الاستلام", "Received"), "📦"], ["rejected", L("مرفوض", "Rejected"), "⛔"], ["cancelled", L("ملغي", "Cancelled"), "✖️"]];
const brStName = s => (BR_ST().find(x => x[0] === s) || [s, s])[1];
const brStTag = s => { const x = BR_ST().find(y => y[0] === s) || [s, s, ""]; return `<span class="tag br-${esc(s)}">${x[2]} ${esc(x[1])}</span>`; };
const BR_UNITS = () => [["pack", L("عبوة", "Pack")], ["carton", L("كرتون", "Carton")], ["bag", L("كيس", "Bag")], ["kg", L("كجم", "kg")], ["l", L("لتر", "Liter")], ["t", L("طن", "Tonne")]];
const brUnitName = u => (BR_UNITS().find(x => x[0] === u) || [u, u])[1];
const PAY = () => [["cash", L("نقداً", "Cash")], ["credit", L("آجل", "Credit")]];
const DELIV = () => [["branch", L("التسليم في المصنع / الفرع", "Delivery at factory / branch")], ["site", L("التسليم في موقع العميل", "Delivery at customer site")]];

const isBrMgr = () => isAdmin() || can("b.manage");
const seeAllBr = () => isAdmin() || can("b.all") || can("b.manage");
const myBrCodes = () => seeAllBr() ? Store.list("branches").map(b => String(b.code)) : (me.perms || []).filter(p => p.startsWith("br:")).map(p => p.slice(3));
const myBranches = () => { const c = new Set(myBrCodes()); return Store.list("branches").filter(b => c.has(String(b.code)) && b.active !== false).sort((a, b) => brCmp(a.code, b.code)); };
const canSeeBr = r => seeAllBr() || myBrCodes().includes(String(r.branch));
const brName = code => (Store.get("branches", code) || {}).name || code;
const visibleBR = () => Store.list("breq").filter(canSeeBr);
const isOwnBr = r => !seeAllBr() || (me.perms || []).includes("br:" + r.branch) || isAdmin();

// الكمية بالكيلو واللتر حسب وحدة الطلب
function brKg(l, qty) {
  const p = Store.get("products", l.item) || {}, q = num(qty === undefined ? l.qty : qty);
  if (l.unit === "kg") return q; if (l.unit === "t") return q * 1000;
  if (l.unit === "l") return kgFromLiters(p, q);
  const per = num(l.per_unit) || 1; // عدد العبوات في الكرتون/الكيس
  return q * per * num(p.pack_kg || 0);
}
const lineKg = (l, k) => brKg(l, num(l[k] || 0));
const brTot = (r, k = "qty") => (r.lines || []).reduce((a, l) => a + num(l[k]), 0);

/* ---------- تنبيهات الشارات ---------- */
function branchBadges() {
  if (!me || !can("v.branch")) return;
  const R = visibleBR();
  const mine = isBrMgr() ? R.filter(r => r.status === "sent") : R.filter(r => r.status === "shipped" || (r.status === "draft" && r.returned));
  const pl = typeof plUnseen === "function" && plUnseen() ? 1 : 0, n = mine.length + pl;
  const b = $$('nav.tabs button[data-v="branch"] .badge')[0]; if (b) { b.textContent = n || ""; b.classList.toggle("ring", n > 0); }
  if (pl && !branchBadges.plTold) { branchBadges.plTold = true; setTimeout(() => toast(`💲 ${L("صدرت قائمة أسعار جديدة — افتح «قائمة الأسعار»", "A new price list was published")}`, 6000), 1200); }
  const keys = mine.map(r => r.id + ":" + r.status), seen = branchBadges.seen;
  if (seen && keys.some(k => !seen.has(k))) toast(isBrMgr() ? `🏬 ${L("طلب تحويل جديد من فرع بانتظار الاعتماد", "New branch request awaiting approval")}` : `🚚 ${L("تحديث على طلبات فرعك", "Update on your branch requests")}`, 5000);
  branchBadges.seen = new Set(keys);
}

/* ============================ قائمة الطلبات ============================ */
const BF = { st: "open", q: "", br: "", from: "", to: "" };
VIEW_FN["branch/list"] = (m) => {
  const R = visibleBR(), brs = myBranches();
  const isOpen = r => !["received", "rejected", "cancelled"].includes(r.status);
  const wait = r => isBrMgr() ? r.status === "sent" : r.status === "shipped";
  const chips = [["open", L("المفتوحة", "Open")], ["wait", "🔔 " + (isBrMgr() ? L("بانتظار اعتمادي", "Awaiting me") : L("بانتظار تأكيد الاستلام", "Awaiting receipt"))], ["all", L("الكل", "All")], ...BR_ST().map(s => [s[0], s[2] + " " + s[1]])];
  const cnt = k => k === "all" ? R.length : k === "open" ? R.filter(isOpen).length : k === "wait" ? R.filter(wait).length : R.filter(r => r.status === k).length;
  m.innerHTML = `<div class="card"><h2>🏬 ${L("طلبات التحويل من الفروع", "Branch transfer requests")} <span class="act">${can("b.request") || isBrMgr() ? `<button class="btn sm green" onclick="BRQ=null;go('branch','new')">➕ ${L("طلب جديد", "New request")}</button>` : ""}${exportBar("brl")}</span></h2>
    ${!brs.length ? `<div class="sum warn">⚠ ${isBrMgr() ? L("لم تُضف أي فروع بعد — أضفها من «الفروع»", "No branches yet — add them under Branches") : L("لم يُحدد لك فرع بعد — اطلب من المدير ربط حسابك بفرعك", "No branch assigned to you yet — ask the admin")}</div>` : ""}
    <div class="chips" id="bfCh">${chips.map(c => `<button class="chip ${BF.st === c[0] ? "on" : ""}" data-st="${c[0]}">${esc(c[1])}<span class="n">${cnt(c[0])}</span></button>`).join("")}</div>
    <div class="toolbar mt"><input type="search" class="grow" id="bfQ" placeholder="${L("بحث برقم الطلب أو الصنف أو الفرع…", "Search by no, item or branch…")}" value="${esc(BF.q)}">
      ${brs.length > 1 ? `<select id="bfB"><option value="">${L("كل الفروع", "All branches")}</option>${brs.map(b => `<option value="${esc(b.code)}" ${BF.br === String(b.code) ? "selected" : ""}>${esc(b.code)} • ${esc(b.name)}</option>`).join("")}</select>` : ""}
      <label>${L("من", "From")} <input type="date" id="bfF" value="${esc(BF.from)}"></label><label>${L("إلى", "To")} <input type="date" id="bfT" value="${esc(BF.to)}"></label></div><div id="bfL"></div></div>`;
  const cols = [{ k: "no", t: L("رقم الطلب", "No"), f: r => `<code>${esc(r.no)}</code>` }, { k: "date", t: L("التاريخ", "Date") }, { k: "branch", t: L("كود الفرع", "Branch code") }, { k: "bname", t: L("الفرع", "Branch") }, { k: "n", t: L("الأصناف", "Items"), n: 1, d: 0 }, { k: "items", t: L("الأصناف", "Items list") }, { k: "q", t: L("الكمية المطلوبة", "Qty requested"), n: 1, d: 0, sum: 1 }, { k: "qs", t: L("المشحون", "Shipped"), n: 1, d: 0, sum: 1 }, { k: "by", t: L("بواسطة", "By") }, { k: "stN", t: L("الحالة", "Status"), f: r => brStTag(r.status) + (r.returned && r.status === "draft" ? ` <span class="tag amber">↩️ ${L("مُرجع", "Returned")}</span>` : "") }];
  let rows = [];
  const draw = () => {
    rows = R.filter(r => BF.st === "all" || (BF.st === "open" ? isOpen(r) : BF.st === "wait" ? wait(r) : r.status === BF.st))
      .filter(r => (!BF.br || String(r.branch) === BF.br) && (!BF.from || r.date >= BF.from) && (!BF.to || r.date <= BF.to))
      .filter(r => searchMatch(BF.q, r.no, r.branch, r.branch_name, ...(r.lines || []).map(l => l.item + " " + l.name + " " + (l.add_code || ""))))
      .sort((a, b) => String(b.no).localeCompare(String(a.no)))
      .map(r => ({ ...r, bname: r.branch_name || brName(r.branch), n: (r.lines || []).length, items: (r.lines || []).slice(0, 3).map(l => l.item).join("، ") + ((r.lines || []).length > 3 ? "…" : ""), q: brTot(r), qs: brTot(r, "shipped"), by: r.created_by_name || "", stN: brStName(r.status) }));
    mountTable($("bfL"), cols, rows, { click: r => showBR(r.id), total: 1, empty: L("لا توجد طلبات", "No requests") });
  };
  draw();
  $$("#bfCh .chip").forEach(c => c.onclick = () => { BF.st = c.dataset.st; route(true); });
  $("bfQ").oninput = debounce(() => { BF.q = $("bfQ").value.trim(); draw(); });
  if ($("bfB")) $("bfB").onchange = () => { BF.br = $("bfB").value; draw(); };
  $("bfF").onchange = () => { BF.from = $("bfF").value; draw(); }; $("bfT").onchange = () => { BF.to = $("bfT").value; draw(); };
  wireExport(m, "brl", () => ({ title: L("طلبات التحويل من الفروع", "Branch transfer requests"), sub: `${BF.from || ""} → ${BF.to || ""}`, file: "Branch_Requests", cols: cols.map(c => ({ ...c, f: null })), rows }));
};

/* ============================ طلب جديد / تعديل ============================ */
let BRQ = null;
function brNewState(id) {
  const r0 = id ? Store.get("breq", id) : null;
  if (r0) return { ...r0, lines: (r0.lines || []).map(l => ({ ...l })) };
  const brs = myBranches(), b = brs.length === 1 ? brs[0] : null;
  return { id: null, branch: b ? String(b.code) : "", date: today(), pay: "cash", deliv: "branch", address: b ? b.address || "" : "", phone: b ? b.phone || "" : "", deliv_addr: b ? b.delivery || "" : "", notes: "", status: "draft", lines: [] };
}
VIEW_FN["branch/new"] = (m) => {
  VIEW_LIVE = false;
  if (!can("b.request") && !isBrMgr()) { m.innerHTML = `<div class="card empty">${L("لا تملك صلاحية إنشاء طلبات", "No permission")}</div>`; return; }
  const brs = myBranches();
  if (!brs.length) { m.innerHTML = `<div class="card"><div class="sum warn">⚠ ${L("لا يوجد فرع مرتبط بحسابك. اطلب من المدير تحديد الفرع المسئول عنه من «الإدارة ← المستخدمون».", "No branch linked to your account. Ask the admin.")}</div></div>`; return; }
  if (!BRQ) BRQ = brNewState();
  const r = BRQ;
  const prods = productsSorted().filter(p => p.active !== false).map(p => ({ code: p.code, name: p.name, add_code: p.add_code || "", sub: [p.pack, p.grp].filter(Boolean).join(" • ") }));
  m.innerHTML = `<div class="card"><h2>📝 ${r.id ? `${L("تعديل طلب", "Edit request")} <code>${esc(r.no)}</code>` : L("طلب تحويل / شراء فرع جديد", "New branch transfer / order request")}</h2>
    <div class="form f4">
      <div><label>${L("الفرع (كود العميل)", "Branch (customer code)")}</label><select id="bqB" ${r.id ? "disabled" : ""}>${brs.length > 1 ? `<option value="">— ${L("اختر", "Choose")} —</option>` : ""}${brs.map(b => `<option value="${esc(b.code)}" ${String(r.branch) === String(b.code) ? "selected" : ""}>${esc(b.code)} • ${esc(b.name)}</option>`).join("")}</select></div>
      <div><label>${L("التاريخ", "Date")}</label><input type="date" id="bqD" value="${esc(r.date)}"></div>
      <div><label>${L("طريقة السداد", "Payment")}</label><select id="bqP">${PAY().map(x => `<option value="${x[0]}" ${r.pay === x[0] ? "selected" : ""}>${esc(x[1])}</option>`).join("")}</select></div>
      <div><label>${L("التسليم", "Delivery")}</label><select id="bqV">${DELIV().map(x => `<option value="${x[0]}" ${r.deliv === x[0] ? "selected" : ""}>${esc(x[1])}</option>`).join("")}</select></div>
      <div><label>${L("عنوان المراسلة", "Account address")}</label><input id="bqA" value="${esc(r.address || "")}"></div>
      <div><label>${L("رقم الجوال", "Telephone")}</label><input id="bqT" class="ltr" value="${esc(r.phone || "")}"></div>
      <div class="w2"><label>${L("عنوان التسليم", "Delivery address")}</label><input id="bqDA" value="${esc(r.deliv_addr || "")}"></div>
      <div class="full"><label>${L("ملاحظات", "Notes")}</label><input id="bqN" value="${esc(r.notes || "")}"></div>
    </div></div>
    <div class="card"><h2>📦 ${L("الأصناف المطلوبة", "Requested items")} <span class="tag" id="bqCnt"></span></h2>
      <input id="bqAdd" class="ipk-in fld" style="width:100%" placeholder="➕ ${L("اكتب كود المنتج أو الكود الإضافي أو جزء من الاسم ثم Enter…", "Type product code, extra code or name, then Enter…")}">
      <div class="tw mt"><table class="lines"><thead><tr><th>#</th><th>${L("كود الصنف", "Item code")}</th><th>${L("اسم الصنف", "Description")}</th><th>${L("الوحدة", "Unit")}</th><th>${L("عبوات/وحدة", "Packs/unit")}</th><th>${L("الكمية", "Qty")}</th><th>${L("سعر الوحدة", "Unit price")}</th><th>${L("التغليف / ملاحظات", "Packing / notes")}</th><th class="n">${L("ما يعادل كجم", "≈ kg")}</th><th></th></tr></thead><tbody id="bqL"></tbody></table></div>
      <div class="row mt"><span class="sp"></span>
        <button class="btn ghost" onclick="BRQ=null;go('branch','list')">${L("إلغاء", "Cancel")}</button>
        ${can("x.export") ? `<button class="btn ghost" id="bqPr">🖨️ ${L("طباعة قبل الحفظ", "Print before saving")}</button>` : ""}
        <button class="btn" id="bqSv">💾 ${L("حفظ كمسودة", "Save draft")}</button>
        <button class="btn green" id="bqSend">📨 ${L("حفظ وإرسال للإدارة", "Save & send to management")}</button></div></div>`;
  const syncHead = () => { Object.assign(r, { branch: $("bqB").value, date: $("bqD").value || today(), pay: $("bqP").value, deliv: $("bqV").value, address: $("bqA").value.trim(), phone: $("bqT").value.trim(), deliv_addr: $("bqDA").value.trim(), notes: $("bqN").value.trim() }); };
  $("bqB").onchange = () => { const b = Store.get("branches", $("bqB").value); if (b) { $("bqA").value = b.address || ""; $("bqT").value = b.phone || ""; $("bqDA").value = b.delivery || ""; } syncHead(); };
  ["bqD", "bqP", "bqV", "bqA", "bqT", "bqDA", "bqN"].forEach(id => $(id).onchange = syncHead);
  const drawL = () => {
    $("bqCnt").textContent = r.lines.length || "";
    $("bqL").innerHTML = r.lines.map((l, i) => `<tr><td>${i + 1}</td><td><code>${esc(l.item)}</code>${l.add_code ? ` <span class="tag">${esc(l.add_code)}</span>` : ""}</td><td dir="ltr" style="text-align:start">${esc(l.name)}${l.pack ? ` <small class="note">${esc(l.pack)}</small>` : ""}</td>
      <td><select data-u="${i}">${BR_UNITS().map(u => `<option value="${u[0]}" ${l.unit === u[0] ? "selected" : ""}>${esc(u[1])}</option>`).join("")}</select></td>
      <td>${["carton", "bag"].includes(l.unit) ? `<input class="q" style="width:70px" inputmode="decimal" data-pu="${i}" value="${esc(l.per_unit || 1)}">` : "—"}</td>
      <td><input class="q" style="width:90px" inputmode="decimal" data-q="${i}" value="${esc(l.qty || "")}"></td>
      <td><input class="q" style="width:90px" inputmode="decimal" data-pr="${i}" value="${esc(l.price || "")}"></td>
      <td><input data-n="${i}" value="${esc(l.note || "")}" placeholder="${esc(l.pack || "")}"></td>
      <td class="n" data-kg="${i}">${fmt(brKg(l))}</td><td><button class="btn xs red" data-x="${i}">✕</button></td></tr>`).join("") || `<tr><td colspan="10" class="note">${L("ابحث عن الصنف بالأعلى وأضفه", "Search above to add items")}</td></tr>`;
    const kg = i => { const c = $("bqL").querySelector(`[data-kg="${i}"]`); if (c) c.textContent = fmt(brKg(r.lines[i])); };
    $$("[data-q]", m).forEach(x => x.oninput = () => { r.lines[+x.dataset.q].qty = num(x.value); kg(+x.dataset.q); });
    $$("[data-pu]", m).forEach(x => x.oninput = () => { r.lines[+x.dataset.pu].per_unit = num(x.value) || 1; kg(+x.dataset.pu); });
    $$("[data-pr]", m).forEach(x => x.oninput = () => r.lines[+x.dataset.pr].price = num(x.value));
    $$("[data-n]", m).forEach(x => x.oninput = () => r.lines[+x.dataset.n].note = x.value);
    $$("[data-u]", m).forEach(x => x.onchange = () => { r.lines[+x.dataset.u].unit = x.value; drawL(); });
    $$("[data-x]", m).forEach(x => x.onclick = () => { r.lines.splice(+x.dataset.x, 1); drawL(); });
  };
  drawL();
  itemPicker($("bqAdd"), prods, it => {
    if (r.lines.some(l => l.item === it.code)) { toast(L("الصنف موجود بالفعل", "Already added")); return; }
    const p = Store.get("products", it.code) || {};
    r.lines.push({ item: it.code, add_code: p.add_code || "", name: p.name || it.name, pack: p.pack || "", unit: p.pack_kg ? "pack" : (p.unit === "LITER" ? "l" : "kg"), per_unit: 1, qty: 0, price: 0, note: p.pack || "" });
    drawL(); const q = m.querySelector(`[data-q="${r.lines.length - 1}"]`); if (q) { q.focus(); q.select(); }
  });
  $("bqL").closest(".card").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-q],[data-pr],[data-n],[data-pu]")) { e.preventDefault(); $("bqAdd").focus(); } });
  if ($("bqPr")) $("bqPr").onclick = () => { syncHead(); if (!r.branch) return toast(L("اختر الفرع", "Choose the branch")); printDoc(withDoc(() => brDocHtml({ ...r, no: r.no || L("غير محفوظ", "Not saved"), lines: r.lines.filter(l => num(l.qty) > 0) }))); };
  const save = async (send) => {
    syncHead();
    if (!r.branch) return toast(L("اختر الفرع", "Choose the branch"));
    if (!myBrCodes().includes(String(r.branch))) return toast(L("هذا الفرع غير مسموح لك", "Not your branch"));
    r.lines = r.lines.filter(l => num(l.qty) > 0);
    if (!r.lines.length) { drawL(); return toast(L("أدخل كمية لصنف واحد على الأقل", "Enter a quantity for at least one item")); }
    const isNew = !r.id;
    if (isNew) { const yr = r.date.slice(0, 4), n = await Store.next("breq-" + yr), no = `BR-${yr}-${pad(n, 4)}`; Object.assign(r, { id: no, no, created_by: me.email, created_by_name: me.full_name, created_at: nowIso(), history: [{ st: "draft", at: nowIso(), by: me.full_name }] }); }
    r.branch_name = brName(r.branch);
    if (send && r.status === "draft") { r.status = "sent"; r.sent_at = nowIso(); delete r.returned; r.history = [...(r.history || []), { st: "sent", at: nowIso(), by: me.full_name }]; }
    await Store.put("breq", r);
    await Store.log(isNew ? "create" : "update", "breq", r.no, `${r.branch} • ${r.lines.length} ${L("صنف", "items")} • ${brStName(r.status)}`);
    toast(`✓ ${r.no} — ${brStName(r.status)}`); const id = r.id; BRQ = null; go("branch", "list"); setTimeout(() => showBR(id), 200);
  };
  $("bqSv").onclick = () => save(false); $("bqSend").onclick = () => save(true);
  setTimeout(() => $("bqAdd").focus(), 100);
};

/* ============================ نموذج الطباعة ============================ */
function brDocHtml(r) {
  const s = S(), b = Store.get("branches", r.branch) || {};
  const box = (on, t) => `<span style="display:inline-flex;align-items:center;gap:5px;margin-inline-end:16px"><span style="display:inline-block;width:13px;height:13px;border:1.5px solid #10355f;text-align:center;line-height:12px;font-size:11px;font-weight:800">${on ? "✓" : ""}</span>${esc(t)}</span>`;
  const showShip = ["shipped", "received"].includes(r.status), showAp = r.status !== "draft" && r.status !== "sent" && (r.lines || []).some(l => l.approved != null);
  const anyPrice = (r.lines || []).some(l => num(l.price) > 0);
  const rows = (r.lines || []).map((l, i) => `<tr><td>${i + 1}</td><td style="direction:ltr">${esc(l.item)}${l.add_code ? `<br><small style="color:#1a6f95">${esc(l.add_code)}</small>` : ""}</td><td style="direction:ltr;text-align:start">${esc(l.name)}</td><td>${esc(brUnitName(l.unit))}${["carton", "bag"].includes(l.unit) && num(l.per_unit) > 1 ? ` (${fmt(l.per_unit)})` : ""}</td><td style="direction:ltr;text-align:end;font-weight:800">${fmt(l.qty, 2)}</td>${showAp ? `<td style="direction:ltr;text-align:end">${fmt(l.approved ?? l.qty, 2)}</td>` : ""}${showShip ? `<td style="direction:ltr;text-align:end">${fmt(l.shipped || 0, 2)}</td>` : ""}${anyPrice ? `<td style="direction:ltr;text-align:end">${num(l.price) ? fmt(l.price, 2) : ""}</td>` : ""}<td>${esc(l.note || l.pack || "")}</td></tr>`).join("");
  const empty = Math.max(0, 10 - (r.lines || []).length);
  const cols = 6 + (showAp ? 1 : 0) + (showShip ? 1 : 0) + (anyPrice ? 1 : 0);
  return docHtml(L("طلب شراء / تحويل فرع", "Branch order form"), `
    <div class="kv">
      <div><b>${L("طلب شراء فرع / كود العميل", "Branch / customer code")}</b><b style="font-size:15px;color:#1a6f95">${esc(r.branch)}</b></div><div><b>${L("اسم العميل", "Company name")}</b>${esc(r.branch_name || b.name || "")}</div><div><b>${L("التاريخ", "Date")}</b>${esc(r.date)}</div>
      <div><b>${L("عنوان المراسلة", "Account address")}</b>${esc(r.address || b.address || "")}</div><div><b>${L("رقم الجوال", "Telephone")}</b><span dir="ltr">${esc(r.phone || b.phone || "")}</span></div><div><b>${L("عنوان التسليم", "Delivery address")}</b>${esc(r.deliv_addr || b.delivery || "")}</div>
      <div><b>${L("الحالة", "Status")}</b>${esc(brStName(r.status))}</div>${r.ship_no ? `<div><b>${L("رقم مستند الشحن", "Shipping doc")}</b>${esc(r.ship_no)}</div>` : ""}${r.ship_date ? `<div><b>${L("تاريخ الشحن", "Ship date")}</b>${esc(r.ship_date)}</div>` : ""}
    </div>
    <h3>${L("وبهذا نعمدكم بتوريد الكميات التالية", "Please supply the following quantities")}</h3>
    <table><thead><tr><th>${L("م", "#")}</th><th>${L("كود الصنف", "Item code")}</th><th>${L("اسم الصنف", "Description")}</th><th>${L("الوحدة", "Unit")}</th><th>${L("الكمية", "Qty")}</th>${showAp ? `<th>${L("المعتمد", "Approved")}</th>` : ""}${showShip ? `<th>${L("المشحون", "Shipped")}</th>` : ""}${anyPrice ? `<th>${L("سعر الوحدة", "Unit price")}</th>` : ""}<th>${L("التغليف / ملاحظات", "Packing / notes")}</th></tr></thead>
    <tbody>${rows}${Array.from({ length: empty }, (_, i) => `<tr><td>${(r.lines || []).length + i + 1}</td>${"<td>&nbsp;</td>".repeat(cols - 1)}</tr>`).join("")}</tbody></table>
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:12px;font-size:12px;border:1px solid #cfdcdc;padding:8px 10px;border-radius:6px">
      <div><b style="color:#56707f">${L("طريقة السداد", "Payment")}:</b> ${box(r.pay === "cash", L("نقداً", "Cash"))}${box(r.pay === "credit", L("آجل", "Credit"))}</div>
      <div>${box(r.deliv === "branch", L("التسليم في المصنع / الفرع", "At factory / branch"))}${box(r.deliv === "site", L("التسليم في موقع العميل", "At customer site"))}</div>
    </div>
    ${r.notes ? `<h3>${L("ملاحظات", "Notes")}</h3><div style="font-size:12px">${esc(r.notes)}</div>` : ""}
    ${r.reject_reason ? `<div style="font-size:12px;color:#a3402f;margin-top:6px"><b>${L("سبب الرفض", "Rejection reason")}:</b> ${esc(r.reject_reason)}</div>` : ""}
    <div class="sig">${sigCell(L("اعتماد مندوب الفرع", "Branch representative"), r.created_by_name || "", r.created_by)}${r.approved_by ? sigCell(L("اعتماد المدير العام", "General manager"), r.approved_by, r.approved_email || emailByName(r.approved_by)) : `<div>${L("اعتماد المدير العام", "General manager")}<br>&nbsp;</div>`}${r.shipped_by ? sigCell(L("الشحن / المخزن", "Shipping / store"), r.shipped_by, emailByName(r.shipped_by)) : `<div>${L("الشحن / المخزن", "Shipping / store")}<br>&nbsp;</div>`}${r.received_by ? sigCell(L("استلام الفرع", "Branch receipt"), r.received_by, emailByName(r.received_by)) : `<div>${L("استلام الفرع", "Branch receipt")}<br>&nbsp;</div>`}</div>`, { no: r.no, sub: r.date });
}

/* ============================ عرض الطلب وإجراءاته ============================ */
function showBR(id) {
  const r = Store.get("breq", id); if (!r || !canSeeBr(r)) return toast(L("الطلب غير موجود", "Request not found"));
  const own = can("b.request") && isOwnBr(r), mgr = isBrMgr();
  const acts = [];
  if (r.status === "draft" && (own || mgr)) acts.push(`<button class="btn ghost sm" data-a="edit">✏️ ${L("تعديل", "Edit")}</button><button class="btn green sm" data-a="send">📨 ${L("إرسال للإدارة", "Send")}</button>`);
  if (r.status === "sent" && mgr) acts.push(`<button class="btn green sm" data-a="approve">✅ ${L("اعتماد", "Approve")}</button><button class="btn ghost sm" data-a="return">↩️ ${L("إرجاع للفرع للتعديل", "Return to branch")}</button><button class="btn red sm" data-a="reject">⛔ ${L("رفض", "Reject")}</button>`);
  if (r.status === "approved" && mgr) acts.push(`<button class="btn green sm" data-a="ship">🚚 ${L("تسجيل الشحن", "Record shipment")}</button>`);
  if (r.status === "shipped" && (own || mgr)) acts.push(`<button class="btn green sm" data-a="recv">📦 ${L("تأكيد الاستلام", "Confirm receipt")}</button>`);
  if (["draft", "sent"].includes(r.status) && (own || mgr)) acts.push(`<button class="btn red sm" data-a="cancel">✖️ ${L("إلغاء الطلب", "Cancel")}</button>`);
  if (mgr && ["draft", "cancelled", "rejected"].includes(r.status) && isAdmin()) acts.push(`<button class="btn red sm" data-a="del">🗑️ ${L("حذف", "Delete")}</button>`);
  const b = openDlg(`🏬 ${r.no} — ${esc(r.branch)} ${esc(r.branch_name || brName(r.branch))}`, `<div class="row">${brStTag(r.status)} <span class="note">${esc(r.date)} • ${esc(r.created_by_name || "")} • ${esc((PAY().find(x => x[0] === r.pay) || ["", ""])[1])} • ${esc((DELIV().find(x => x[0] === r.deliv) || ["", ""])[1])}</span><span class="sp"></span>${acts.join("")}
      ${can("x.export") ? `<button class="btn ghost sm" data-a="pdf">📕 PDF</button><button class="btn ghost sm" data-a="xlsx">📗 Excel</button><button class="btn ghost sm" data-a="print">🖨️</button>` : ""}${can("x.whatsapp") ? `<button class="btn wa sm" data-a="wa">🟢 ${L("واتساب", "WhatsApp")}</button>` : ""}</div>
    ${r.returned && r.status === "draft" ? `<div class="sum warn">↩️ ${L("أُرجع للتعديل", "Returned for edit")}: ${esc(r.returned.reason || "")} — ${esc(r.returned.by || "")}</div>` : ""}
    ${r.reject_reason ? `<div class="sum bad">⛔ ${esc(r.reject_reason)}</div>` : ""}
    ${r.notes ? `<div class="sum">📝 ${esc(r.notes)}</div>` : ""}
    <div id="brL" class="mt"></div>
    <details class="mt"><summary style="cursor:pointer;font-weight:800;color:var(--navy)">🕓 ${L("السجل", "History")}</summary>${(r.history || []).map(h => `<div class="sum">${brStTag(h.st)} ${esc(h.by || "")} • ${dt(h.at)} ${h.note ? "— " + esc(h.note) : ""}</div>`).join("")}</details>`, "wide");
  const cols = [{ k: "item", t: L("كود الصنف", "Item"), f: x => `<code>${esc(x.item)}</code>` }, { k: "add_code", t: L("الكود الإضافي", "Extra code") }, { k: "name", t: L("اسم الصنف", "Description"), f: x => `<span dir="ltr">${esc(x.name)}</span>` }, { k: "unitN", t: L("الوحدة", "Unit") }, { k: "qty", t: L("المطلوب", "Requested"), n: 1, d: 2, sum: 1 }, { k: "approved", t: L("المعتمد", "Approved"), n: 1, d: 2, sum: 1 }, { k: "shipped", t: L("المشحون", "Shipped"), n: 1, d: 2, sum: 1 }, { k: "kg", t: L("ما يعادل كجم", "≈ kg"), n: 1, d: 0, sum: 1 }, { k: "price", t: L("سعر الوحدة", "Unit price"), n: 1, d: 2 }, { k: "note", t: L("التغليف / ملاحظات", "Packing / notes") }];
  const rows = (r.lines || []).map(l => ({ ...l, unitN: brUnitName(l.unit), kg: brKg(l) }));
  mountTable($("brL"), cols, rows, { total: 1 });
  const upd = async (n, st, note, log) => {
    n.status = st; n.history = [...(r.history || []), { st, at: nowIso(), by: me.full_name, note: note || "" }];
    await Store.put("breq", n); await Store.log("stage", "breq", r.no, log || `${brStName(r.status)} → ${brStName(st)}${note ? " • " + note : ""}`);
    toast(`✓ ${r.no}: ${brStName(st)}`); closeDlg(); route(true); setTimeout(() => showBR(r.id), 150);
  };
  $$("[data-a]", b).forEach(x => x.onclick = async () => {
    const a = x.dataset.a, n = { ...r, lines: (r.lines || []).map(l => ({ ...l })) };
    if (a === "edit") { closeDlg(); BRQ = brNewState(r.id); go("branch", "new"); }
    else if (a === "send") { delete n.returned; n.sent_at = nowIso(); await upd(n, "sent"); }
    else if (a === "approve") brQtyDlg(r, "approved");
    else if (a === "ship") brQtyDlg(r, "shipped");
    else if (a === "return") { const why = await askText(L("سبب الإرجاع للفرع:", "Reason:"), ""); if (why === null) return; n.returned = { reason: why, by: me.full_name, at: nowIso() }; await upd(n, "draft", "↩️ " + why); }
    else if (a === "reject") { const why = await askText(L("سبب الرفض:", "Rejection reason:"), ""); if (why === null) return; n.reject_reason = why; n.decided_by = me.full_name; await upd(n, "rejected", why); }
    else if (a === "recv") { if (!await ask(L("تأكيد استلام الكميات المشحونة؟", "Confirm receipt?"))) return; n.received_by = me.full_name; n.received_at = nowIso(); await upd(n, "received"); }
    else if (a === "cancel") { const why = await askText(L("سبب الإلغاء:", "Reason:"), ""); if (why === null) return; await upd(n, "cancelled", why); }
    else if (a === "del") { if (!await ask(L("حذف الطلب نهائياً؟", "Delete permanently?"))) return; await Store.del("breq", r.id); await Store.log("delete", "breq", r.no, r.branch); closeDlg(); route(true); }
    else if (a === "pdf") savePdf(withDoc(() => brDocHtml(r)), r.no);
    else if (a === "print") printDoc(withDoc(() => brDocHtml(r)));
    else if (a === "xlsx") exportXlsx(r.no, cols.map(c => ({ ...c, f: null })), rows, `${L("طلب فرع", "Branch request")} ${r.no} — ${r.branch} ${r.branch_name || ""}`);
    else if (a === "wa") sendWhatsApp(withDoc(() => brDocHtml(r)), r.no, `${L("طلب فرع", "Branch request")} ${r.no} — ${r.branch_name || r.branch}\n${(r.lines || []).map(l => `${l.item} ${l.name}: ${fmt(l.qty, 2)} ${brUnitName(l.unit)}`).join("\n")}`, (Store.get("branches", r.branch) || {}).phone || "");
  });
}
// اعتماد الكميات أو تسجيل الشحن (كمية لكل صنف)
function brQtyDlg(r, st) {
  const ship = st === "shipped", k = ship ? "shipped" : "approved";
  const lines = (r.lines || []).map(l => ({ ...l }));
  lines.forEach(l => { if (l[k] == null) l[k] = ship ? num(l.approved ?? l.qty) : num(l.qty); });
  const b = openDlg(`${ship ? "🚚 " + L("تسجيل الشحن", "Record shipment") : "✅ " + L("اعتماد الطلب", "Approve request")} — ${r.no}`, `
    ${ship ? `<div class="form"><div><label>${L("رقم مستند الشحن / التحويل", "Shipping / transfer doc no")}</label><input id="bsNo" class="ltr" value="${esc(r.ship_no || "")}"></div><div><label>${L("تاريخ الشحن", "Ship date")}</label><input type="date" id="bsD" value="${esc(r.ship_date || today())}"></div></div>` : `<p class="note">${L("يمكنك تعديل الكمية المعتمدة لكل صنف قبل الاعتماد.", "You can change the approved quantity per item.")}</p>`}
    <div class="tw mt"><table class="lines"><thead><tr><th>${L("الصنف", "Item")}</th><th>${L("الوحدة", "Unit")}</th><th class="n">${L("المطلوب", "Requested")}</th>${ship ? `<th class="n">${L("المعتمد", "Approved")}</th>` : ""}<th>${ship ? L("المشحون", "Shipped") : L("المعتمد", "Approved")}</th></tr></thead>
    <tbody>${lines.map((l, i) => `<tr><td><code>${esc(l.item)}</code> <small dir="ltr">${esc(l.name)}</small></td><td>${esc(brUnitName(l.unit))}</td><td class="n">${fmt(l.qty, 2)}</td>${ship ? `<td class="n">${fmt(l.approved ?? l.qty, 2)}</td>` : ""}<td><input class="q" inputmode="decimal" data-i="${i}" value="${esc(l[k])}"></td></tr>`).join("")}</tbody></table></div>
    <div class="form mt"><div class="full"><label>${L("ملاحظة", "Note")}</label><input id="bsN"></div></div>
    <div class="foot"><button class="btn ghost" onclick="closeDlg('dlg2')">${L("إلغاء", "Cancel")}</button><button class="btn green" id="bsGo">${ship ? "🚚 " + L("حفظ الشحن", "Save shipment") : "✅ " + L("اعتماد", "Approve")}</button></div>`, "mid", "dlg2");
  $$("[data-i]", b).forEach(x => x.oninput = () => lines[+x.dataset.i][k] = num(x.value));
  $("bsGo").onclick = async () => {
    const note = $("bsN").value.trim();
    const n = { ...r, lines, status: st, history: [...(r.history || []), { st, at: nowIso(), by: me.full_name, note }] };
    if (ship) Object.assign(n, { ship_no: $("bsNo").value.trim(), ship_date: $("bsD").value || today(), shipped_by: me.full_name, shipped_at: nowIso() });
    else Object.assign(n, { approved_by: me.full_name, approved_email: me.email, approved_at: nowIso() });
    await Store.put("breq", n); await Store.log("stage", "breq", r.no, `${brStName(r.status)} → ${brStName(st)} • ${fmt(lines.reduce((a, l) => a + num(l[k]), 0), 2)}`);
    closeDlg("dlg2"); closeDlg(); toast(`✓ ${r.no}: ${brStName(st)}`); route(true); setTimeout(() => showBR(r.id), 150);
  };
}

/* ============================ التقارير ============================ */
const BRP = { p: "7d", from: "", to: "", br: "", st: "" };
function periodRange(p, from, to) {
  const t = today();
  if (p === "today") return [t, t];
  if (p === "yday") { const y = addDays(t, -1); return [y, y]; }
  if (p === "7d") return [addDays(t, -6), t];
  if (p === "30d") return [addDays(t, -29), t];
  if (p === "month") return [monthStart(), t];
  if (p === "lmonth") { const d = new Date(t.slice(0, 8) + "01T12:00:00"); d.setMonth(d.getMonth() - 1); const s = `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-01`; return [s, addDays(monthStart(), -1)]; }
  if (p === "year") return [yearStart(), t];
  return [from || "0000-01-01", to || "9999-12-31"];
}
const PERIODS = () => [["today", L("اليوم", "Today")], ["yday", L("أمس", "Yesterday")], ["7d", L("آخر 7 أيام", "Last 7 days")], ["30d", L("آخر 30 يوم", "Last 30 days")], ["month", L("هذا الشهر", "This month")], ["lmonth", L("الشهر الماضي", "Last month")], ["year", L("هذه السنة", "This year")], ["custom", L("فترة محددة", "Custom")]];
VIEW_FN["branch/rep"] = (m) => {
  const brs = myBranches();
  m.innerHTML = `<div class="card"><h2>📊 ${L("تقارير طلبات الفروع", "Branch request reports")}</h2>
    <div class="chips" id="brpP">${PERIODS().map(p => `<button class="chip ${BRP.p === p[0] ? "on" : ""}" data-p="${p[0]}">${esc(p[1])}</button>`).join("")}</div>
    <div class="toolbar mt"><span id="brpCu" class="${BRP.p === "custom" ? "" : "hidden"}"><label>${L("من", "From")} <input type="date" id="brpF" value="${esc(BRP.from)}"></label> <label>${L("إلى", "To")} <input type="date" id="brpT" value="${esc(BRP.to)}"></label></span>
      ${brs.length > 1 ? `<select id="brpB"><option value="">${L("كل الفروع", "All branches")}</option>${brs.map(b => `<option value="${esc(b.code)}" ${BRP.br === String(b.code) ? "selected" : ""}>${esc(b.code)} • ${esc(b.name)}</option>`).join("")}</select>` : ""}
      <select id="brpS"><option value="">${L("كل الحالات (عدا المسودة والملغي)", "All statuses (excl. draft/cancelled)")}</option>${BR_ST().map(s => `<option value="${s[0]}" ${BRP.st === s[0] ? "selected" : ""}>${s[2]} ${esc(s[1])}</option>`).join("")}</select>
      <span class="note" id="brpR"></span></div>
    <div id="brpK"></div></div>
    <div class="grid"><div class="card"><h2>📈 ${L("الكميات المطلوبة يومياً (كجم)", "Requested per day (kg)")}</h2><div class="chart"><canvas id="brpC1"></canvas></div></div><div class="card"><h2>🏬 ${L("حسب الفرع (كجم)", "By branch (kg)")}</h2><div class="chart"><canvas id="brpC2"></canvas></div></div></div>
    <div class="card"><h2>🏬 ${L("ملخص حسب الفرع", "Summary by branch")} ${exportBar("brp1")}</h2><div id="brp1"></div></div>
    <div class="card"><h2>📦 ${L("الكميات المطلوبة حسب الصنف", "Quantities by item")} ${exportBar("brp2")}</h2><div id="brp2"></div></div>
    <div class="card"><h2>🧾 ${L("تفاصيل الطلبات (سطر لكل صنف)", "Request lines detail")} ${exportBar("brp3")}</h2><div id="brp3"></div></div>`;
  const [f, t] = periodRange(BRP.p, BRP.from, BRP.to);
  $("brpR").textContent = BRP.p === "custom" && !BRP.from && !BRP.to ? "" : `${f} → ${t}`;
  const R = visibleBR().filter(r => r.date >= f && r.date <= t && (!BRP.br || String(r.branch) === BRP.br) && (BRP.st ? r.status === BRP.st : !["draft", "cancelled"].includes(r.status)));
  const L2 = R.flatMap(r => (r.lines || []).map(l => ({ no: r.no, date: r.date, branch: r.branch, bname: r.branch_name || brName(r.branch), status: r.status, stN: brStName(r.status), item: l.item, add_code: l.add_code || "", name: l.name, unitN: brUnitName(l.unit), qty: num(l.qty), approved: ["approved", "shipped", "received"].includes(r.status) ? num(l.approved ?? l.qty) : 0, shipped: num(l.shipped || 0), kg: brKg(l), kg_sh: lineKg(l, "shipped") })));
  const c = st => R.filter(r => r.status === st).length;
  const sum = k => L2.reduce((a, x) => a + num(x[k]), 0);
  $("brpK").innerHTML = `<div class="kpis mt">
    <div class="kpi main"><div class="l">${L("عدد الطلبات", "Requests")}</div><div class="v">${R.length}</div><div class="s">${L2.length} ${L("سطر صنف", "lines")}</div></div>
    <div class="kpi k4"><div class="l">📨 ${L("بانتظار الاعتماد", "Awaiting approval")}</div><div class="v">${c("sent")}</div></div>
    <div class="kpi k5"><div class="l">✅ ${L("معتمد لم يُشحن", "Approved, not shipped")}</div><div class="v">${c("approved")}</div></div>
    <div class="kpi k2"><div class="l">🚚 ${L("مشحون", "Shipped")}</div><div class="v">${c("shipped") + c("received")}</div><div class="s">${L("تم استلام", "received")} ${c("received")}</div></div>
    <div class="kpi k3"><div class="l">⛔ ${L("مرفوض", "Rejected")}</div><div class="v">${c("rejected")}</div></div>
    <div class="kpi k1"><div class="l">${L("الكمية المطلوبة (كجم)", "Requested (kg)")}</div><div class="v">${fmt(sum("kg"))}</div><div class="s">${L("مشحون", "shipped")} ${fmt(sum("kg_sh"))}</div></div></div>`;
  // حسب الفرع
  const byB = new Map();
  R.forEach(r => { const k = String(r.branch); const x = byB.get(k) || { branch: k, bname: r.branch_name || brName(k), n: 0, sent: 0, appr: 0, ship: 0, rej: 0, qty: 0, approved: 0, shipped: 0, kg: 0, kg_sh: 0 }; x.n++; if (r.status === "sent") x.sent++; if (r.status === "approved") x.appr++; if (["shipped", "received"].includes(r.status)) x.ship++; if (r.status === "rejected") x.rej++; byB.set(k, x); });
  L2.forEach(l => { const x = byB.get(String(l.branch)); x.qty += l.qty; x.approved += l.approved; x.shipped += l.shipped; x.kg += l.kg; x.kg_sh += l.kg_sh; });
  const b1 = [...byB.values()].sort((a, b) => brCmp(a.branch, b.branch)).map(x => ({ ...x, remain: Math.max(0, x.approved - x.shipped) }));
  const c1 = [{ k: "branch", t: L("كود الفرع", "Code") }, { k: "bname", t: L("الفرع", "Branch") }, { k: "n", t: L("الطلبات", "Requests"), n: 1, d: 0, sum: 1 }, { k: "sent", t: L("بانتظار الاعتماد", "Awaiting"), n: 1, d: 0, sum: 1 }, { k: "appr", t: L("معتمد", "Approved"), n: 1, d: 0, sum: 1 }, { k: "ship", t: L("مشحون", "Shipped"), n: 1, d: 0, sum: 1 }, { k: "rej", t: L("مرفوض", "Rejected"), n: 1, d: 0, sum: 1 }, { k: "qty", t: L("الكمية المطلوبة", "Qty requested"), n: 1, d: 0, sum: 1 }, { k: "approved", t: L("الكمية المعتمدة", "Qty approved"), n: 1, d: 0, sum: 1 }, { k: "shipped", t: L("الكمية المشحونة", "Qty shipped"), n: 1, d: 0, sum: 1 }, { k: "remain", t: L("معتمد لم يُشحن", "Approved not shipped"), n: 1, d: 0, sum: 1 }, { k: "kg", t: L("المطلوب كجم", "Requested kg"), n: 1, d: 0, sum: 1 }];
  mountTable($("brp1"), c1, b1, { total: 1, empty: L("لا توجد طلبات في هذه الفترة", "No requests in this period") });
  // حسب الصنف
  const byI = new Map();
  L2.forEach(l => { const k = l.item + "|" + l.unitN; const x = byI.get(k) || { item: l.item, add_code: l.add_code, name: l.name, unitN: l.unitN, nb: new Set(), qty: 0, approved: 0, shipped: 0, kg: 0 }; x.nb.add(l.branch); x.qty += l.qty; x.approved += l.approved; x.shipped += l.shipped; x.kg += l.kg; byI.set(k, x); });
  const b2 = [...byI.values()].map(x => ({ ...x, nbr: x.nb.size })).sort((a, b) => b.kg - a.kg);
  const c2 = [{ k: "item", t: L("كود الصنف", "Item"), f: x => `<code>${esc(x.item)}</code>` }, { k: "add_code", t: L("الكود الإضافي", "Extra code") }, { k: "name", t: L("اسم الصنف", "Description"), f: x => `<span dir="ltr">${esc(x.name)}</span>` }, { k: "unitN", t: L("الوحدة", "Unit") }, { k: "nbr", t: L("عدد الفروع", "Branches"), n: 1, d: 0 }, { k: "qty", t: L("المطلوب", "Requested"), n: 1, d: 2, sum: 1 }, { k: "approved", t: L("المعتمد", "Approved"), n: 1, d: 2, sum: 1 }, { k: "shipped", t: L("المشحون", "Shipped"), n: 1, d: 2, sum: 1 }, { k: "kg", t: L("ما يعادل كجم", "≈ kg"), n: 1, d: 0, sum: 1 }];
  mountTable($("brp2"), c2, b2, { total: 1 });
  const c3 = [{ k: "no", t: L("رقم الطلب", "No"), f: x => `<code>${esc(x.no)}</code>` }, { k: "date", t: L("التاريخ", "Date") }, { k: "branch", t: L("كود الفرع", "Branch code") }, { k: "bname", t: L("الفرع", "Branch") }, { k: "item", t: L("كود الصنف", "Item") }, { k: "name", t: L("اسم الصنف", "Description") }, { k: "unitN", t: L("الوحدة", "Unit") }, { k: "qty", t: L("المطلوب", "Requested"), n: 1, d: 2, sum: 1 }, { k: "approved", t: L("المعتمد", "Approved"), n: 1, d: 2, sum: 1 }, { k: "shipped", t: L("المشحون", "Shipped"), n: 1, d: 2, sum: 1 }, { k: "stN", t: L("الحالة", "Status"), f: x => brStTag(x.status) }];
  const L3 = L2.sort((a, b) => String(b.no).localeCompare(String(a.no)));
  mountTable($("brp3"), c3, L3, { total: 1, click: x => showBR(x.no) });
  const sub = `${f} → ${t}${BRP.br ? " • " + BRP.br + " " + brName(BRP.br) : ""}`;
  wireExport(m, "brp1", () => ({ title: L("طلبات الفروع — ملخص حسب الفرع", "Branch requests — by branch"), sub, file: "Branch_Requests_By_Branch", cols: c1, rows: b1 }));
  wireExport(m, "brp2", () => ({ title: L("طلبات الفروع — الكميات حسب الصنف", "Branch requests — by item"), sub, file: "Branch_Requests_By_Item", cols: c2.map(x => ({ ...x, f: null })), rows: b2 }));
  wireExport(m, "brp3", () => ({ title: L("طلبات الفروع — التفاصيل", "Branch requests — detail"), sub, file: "Branch_Requests_Detail", cols: c3.map(x => ({ ...x, f: null })), rows: L3 }));
  $$("#brpP .chip").forEach(x => x.onclick = () => { BRP.p = x.dataset.p; route(true); });
  $("brpF").onchange = () => { BRP.from = $("brpF").value; route(true); }; $("brpT").onchange = () => { BRP.to = $("brpT").value; route(true); };
  if ($("brpB")) $("brpB").onchange = () => { BRP.br = $("brpB").value; route(true); };
  $("brpS").onchange = () => { BRP.st = $("brpS").value; route(true); };
  if (window.Chart) {
    const days = []; if (f > "0000-01-01" && t < "9999-12-31") { for (let d = f; d <= t && days.length < 400; d = addDays(d, 1)) days.push(d); } else { [...new Set(L2.map(x => x.date))].sort().forEach(d => days.push(d)); }
    new Chart($("brpC1"), { type: "bar", data: { labels: days.map(d => d.slice(5)), datasets: [{ label: L("مطلوب كجم", "Requested kg"), backgroundColor: "#2f6fb5", borderRadius: 5, data: days.map(d => L2.filter(x => x.date === d).reduce((a, x) => a + x.kg, 0)) }, { label: L("مشحون كجم", "Shipped kg"), backgroundColor: "#3aa56b", borderRadius: 5, data: days.map(d => L2.filter(x => x.date === d).reduce((a, x) => a + x.kg_sh, 0)) }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { x: { grid: { display: false } } } } });
    new Chart($("brpC2"), { type: "bar", data: { labels: b1.map(x => x.bname), datasets: [{ label: L("مطلوب كجم", "Requested kg"), backgroundColor: "#12C2C2", borderRadius: 5, data: b1.map(x => x.kg) }, { label: L("مشحون كجم", "Shipped kg"), backgroundColor: "#F2B33D", borderRadius: 5, data: b1.map(x => x.kg_sh) }] }, options: { indexAxis: "y", maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } } });
  }
};

/* ============================ الفروع ============================ */
VIEW_FN["branch/setup"] = (m) => {
  if (!isBrMgr()) { m.innerHTML = `<div class="card empty">${L("غير مسموح", "Not allowed")}</div>`; return; }
  const B = branchesSorted();
  const users = code => DB.users.filter(u => (u.perms || []).includes("br:" + code)).map(u => u.full_name || u.email).join("، ");
  m.innerHTML = `<div class="card"><h2>🏬 ${L("الفروع", "Branches")} <span class="act">${BR_DEFAULT.some(x => !Store.get("branches", x[0])) ? `<button class="btn sm" id="bsDef">📋 ${L("تحميل قائمة الفروع الرسمية (17 فرع)", "Load official branch list (17)")}</button>` : ""}<button class="btn sm green" id="bsNew">➕ ${L("فرع جديد", "New branch")}</button>${exportBar("bss")}</span></h2>
    <p class="note">${L("كود الفرع هو «كود العميل» في نموذج طلب الشراء. لربط مستخدم بفرعه: الإدارة ← المستخدمون ← تعديل ← «الفروع المسئول عنها» (واضغط «قالب مستخدم فرع» لتحديد صلاحياته تلقائياً).", "The branch code is the customer code on the order form. Link users under Admin → Users → Branches in charge.")}</p><div id="bsL"></div></div>`;
  const cols = [{ k: "code", t: L("كود الفرع / العميل", "Code"), f: r => `<code>${esc(r.code)}</code>` }, { k: "name", t: L("اسم الفرع", "Name") }, { k: "region", t: L("المنطقة", "Region") }, { k: "phone", t: L("الجوال", "Phone") }, { k: "address", t: L("عنوان المراسلة", "Address") }, { k: "delivery", t: L("عنوان التسليم", "Delivery address") }, { k: "users", t: L("المستخدمون", "Users") }, { k: "st", t: L("الحالة", "Status"), f: r => r.active === false ? `<span class="tag red">${L("موقوف", "Inactive")}</span>` : "✓" }];
  const rows = B.map(b => ({ ...b, users: users(b.code), st: b.active === false ? L("موقوف", "Inactive") : L("نشط", "Active") }));
  mountTable($("bsL"), cols, rows, { click: r => editBranch(r.code), empty: L("لا توجد فروع — أضف أول فرع", "No branches yet") });
  $("bsNew").onclick = () => editBranch(null);
  if ($("bsDef")) $("bsDef").onclick = async () => { const add = BR_DEFAULT.filter(x => !Store.get("branches", x[0])).map(x => ({ id: x[0], code: x[0], name: x[1], active: true })); await Store.putMany("branches", add); await Store.log("create", "branches", "", `${add.length} ${L("فرع", "branches")}`); toast(`✓ ${add.length} ${L("فرع", "branches")}`); route(true); };
  wireExport(m, "bss", () => ({ title: L("الفروع", "Branches"), file: "Branches", cols: cols.map(c => ({ ...c, f: null })), rows }));
};
function editBranch(code) {
  const b0 = code ? Store.get("branches", code) : null, b = b0 ? { ...b0 } : { code: "", name: "", region: "", phone: "", address: "", delivery: "", active: true };
  const d = openDlg(b0 ? `✏️ ${b.name}` : `➕ ${L("فرع جديد", "New branch")}`, `<div class="form">
    <div><label>${L("كود الفرع / العميل", "Branch / customer code")}</label><input id="ebC" class="ltr" value="${esc(b.code)}" ${b0 ? "disabled" : ""}></div>
    <div><label>${L("اسم الفرع", "Branch name")}</label><input id="ebN" value="${esc(b.name)}"></div>
    <div><label>${L("المنطقة", "Region")}</label><input id="ebR" value="${esc(b.region || "")}"></div>
    <div><label>${L("رقم الجوال", "Phone")}</label><input id="ebP" class="ltr" value="${esc(b.phone || "")}"></div>
    <div class="full"><label>${L("عنوان المراسلة", "Account address")}</label><input id="ebA" value="${esc(b.address || "")}"></div>
    <div class="full"><label>${L("عنوان التسليم", "Delivery address")}</label><input id="ebD" value="${esc(b.delivery || "")}"></div>
    <div><label>${L("الحالة", "Status")}</label><select id="ebS"><option value="1">${L("نشط", "Active")}</option><option value="0" ${b.active === false ? "selected" : ""}>${L("موقوف", "Inactive")}</option></select></div></div>
    <div class="foot">${b0 && !Store.list("breq").some(r => String(r.branch) === String(b.code)) ? `<button class="btn red" id="ebX">🗑️ ${L("حذف", "Delete")}</button><span class="sp"></span>` : ""}<button class="btn ghost" onclick="closeDlg()">${L("إلغاء", "Cancel")}</button><button class="btn green" id="ebSv">💾 ${L("حفظ", "Save")}</button></div>`, "mid");
  if ($("ebX")) $("ebX").onclick = async () => { if (!await ask(L("حذف الفرع؟", "Delete branch?"))) return; await Store.del("branches", b.code); await Store.log("delete", "branches", b.code, b.name); closeDlg(); route(true); };
  $("ebSv").onclick = async () => {
    const n = { ...b, id: b0 ? b.code : codeKey($("ebC").value), code: b0 ? b.code : codeKey($("ebC").value), name: $("ebN").value.trim(), region: $("ebR").value.trim(), phone: $("ebP").value.trim(), address: $("ebA").value.trim(), delivery: $("ebD").value.trim(), active: $("ebS").value === "1" };
    if (!n.code || !n.name) return toast(L("أدخل الكود والاسم", "Enter code and name"));
    if (!b0 && Store.get("branches", n.code)) return toast(L("الكود موجود", "Code exists"));
    await Store.put("branches", n); await Store.log(b0 ? "update" : "create", "branches", n.code, n.name);
    toast(L("✓ تم الحفظ", "✓ Saved")); closeDlg(); route(true);
  };
}
