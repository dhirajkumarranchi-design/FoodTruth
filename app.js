/* FoodTruth app logic. Works inside claude.ai (AI + private records built in)
   and on any static host (GitHub Pages) through the proxy set in config.js. */
{
const $ = id => document.getElementById(id), R = document.documentElement;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tn = x => ["good", "warn", "bad"].includes(x) ? x : "";
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const r0 = v => Math.round(num(v));
const dayKey = d => { const x = new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
const CFG = window.FOODTRUTH_CONFIG || {};
const IN_FRAME = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

/* ---------- state ---------- */
const DEF_PROFILE = { name: "", age: "", sex: "", height: "", weight: "", act: "m", goal: "keep", diet: "veg", health: [], allergy: [], often: "daily" };
const S = {
  lang: ls.get("ft_lang", "en"), ui: null, mode: "pack", ph: { pack: [], meal: [] }, profile: Object.assign({}, DEF_PROFILE, ls.get("ft_profile", {})),
  style: ls.get("ft_style", "full"), report: null, kind: "pack", cur: null, isSample: false, busy: 0, step: 0, view: "scan", device: "phone",
  ai: null, db: null, uid: null, store: "local", records: [], day: dayKey(Date.now()), rcache: {}, hq: ""
};
const t = k => (S.ui && S.ui[k]) ?? FT_TEXT.en[k] ?? k;
const LANG = c => FT_LANGS.find(l => l.c === c) || FT_LANGS[0];
const langName = c => LANG(c).n.split("· ").pop();
function toast(msg) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }

/* ---------- samples ---------- */
const SAMPLE_PACK = { kind: "pack", product: { brand: "Two Brothers", name: "Amlaprash", size: "300 g", type: "Ayurvedic sweet tonic" }, readable: true, missing: "",
  verdict: { label: "Treat only", tone: "warn", score: 5.5, line: "Not a health food. One level spoon a day is fine as a sweet.", health: "No", treat: "Yes", limit: "1 spoon (15 g)" }, allergy_alert: "",
  why: ["Almost half is sugar. One spoon has 5 g added sugar, 10% of your daily limit.", "Real amla is the main item (52%). That is good.", "It has 40+ herbs, but each is only 0.1–0.2%. That is too small to help much."],
  serving: { size: "15 g (1 tbsp)", headline: { value: "6.8 g", what: "sugar", note: "about 1.5 teaspoons" }, bars: [{ name: "Added sugar", value: "5 g", pct: 20, tone: "bad" }, { name: "Total sugar", value: "6.8 g", pct: 14, tone: "bad" }, { name: "Fiber", value: "1.3 g", pct: 4, tone: "good" }, { name: "Sodium", value: "23 mg", pct: 1, tone: "neutral" }] },
  numbers: { kcal: 51, protein_g: 0, carbs_g: 12.4, fat_g: 0.2, sat_fat_g: 0, fiber_g: 1.3, sugar_g: 6.8, added_sugar_g: 5, sodium_mg: 23 },
  shifa: { score: 2339, band: "bad" }, shifa_inputs: { kcal_100g: 343, gi: 60, protein_100g: 0.2, fiber_100g: 8.6, gi_note: "Estimate: sugar-sweetened amla jam" },
  indexes: { nutri_score: "D", nova: 3, gl: "medium", gl_value: 8, note: "High sugar pulls the Nutri-Score down. Traditional recipe, so NOVA 3, not 4." },
  who: [{ group: "Healthy adult", answer: "Treat only", tone: "warn", match: true }, { group: "60+, normal sugar", answer: "Small yes", tone: "warn" }, { group: "Child 3–12", answer: "1 tsp, not daily", tone: "warn" }, { group: "Diabetes / prediabetes", answer: "No", tone: "bad" }, { group: "Losing weight", answer: "No", tone: "bad" }, { group: "Pregnant / feeding", answer: "Ask doctor", tone: "bad" }, { group: "Milk allergy", answer: "No, has ghee", tone: "bad" }],
  scores: [{ name: "Health value", score: 4 }, { name: "Ingredient quality", score: 7 }, { name: "Value for money", score: 4 }, { name: "Label honesty", score: 6 }, { name: "Fair to buyer", score: 5 }],
  truth: { true: ["Added sugar matches misri (33%).", "Energy math is correct.", "Every ingredient has a %."], smart: ["\"No preservatives\" — the sugar is the preservative.", "40+ herb names look strong, but doses are tiny."], wrong: ["Fat says 1.4 g, but ghee + oil = about 5 g.", "Saturated fat 0 g is not possible with ghee.", "2 herbs are listed twice."] },
  front_back: [{ front: "\"Sweetened with misri\"", back: "Misri is sugar. 33% of the jar.", tone: "warn" }, { front: "\"Made with cultured ghee\"", back: "Ghee is 2.5% of the jar.", tone: "warn" }, { front: "Kesar, chandan, tulsi", back: "Each about 0.1–0.2%.", tone: "warn" }, { front: "\"52% amla\"", back: "True. Main ingredient.", tone: "good" }],
  marketing: "Farm story, folk art, premium words. No direct health claim, so you assume one.", better: ["1 raw amla a day, or plain amla powder in water. Same benefit, no added sugar, about ₹5."] };
const SAMPLE_MEAL = { kind: "meal", readable: true, missing: "", dish: { name: "Dal, rice, roti and aloo sabzi", type: "lunch", cuisine: "North Indian home meal" }, confidence: "medium",
  items: [{ name: "Toor dal", shifa: { name: "Dal Tadka", score: 326 }, portion: "1 katori (~150 g)", kcal: 165, protein_g: 9, carbs_g: 24, fat_g: 4, sugar_g: 2, sodium_mg: 380 }, { name: "White rice", shifa: { name: "White Rice", score: 3120 }, portion: "1 cup cooked (~150 g)", kcal: 195, protein_g: 4, carbs_g: 42, fat_g: 0.5, sugar_g: 0, sodium_mg: 2 }, { name: "Roti", shifa: { name: "Roti (Chapati)", score: 643 }, portion: "2 medium (~80 g)", kcal: 220, protein_g: 7, carbs_g: 40, fat_g: 3, sugar_g: 1, sodium_mg: 300 }, { name: "Aloo sabzi", portion: "1 katori (~120 g)", kcal: 160, protein_g: 2, carbs_g: 20, fat_g: 8, sugar_g: 2, sodium_mg: 420 }],
  totals: { kcal: 740, protein_g: 22, carbs_g: 126, fat_g: 15.5, sat_fat_g: 4, fiber_g: 11, sugar_g: 5, added_sugar_g: 0, sodium_mg: 1100 },
  verdict: { label: "Good, but heavy", tone: "warn", score: 6.5, line: "A balanced home meal. It has two carb sources and little protein." },
  fit: "This is 37% of your 2000 kcal day. Fine for lunch. Keep dinner light.",
  why: ["Rice and roti together double the carbs.", "Protein is low for one meal (22 g).", "Salt is over half a day's limit."],
  good: ["Home cooked, low added sugar.", "Dal gives protein and fiber."], watch: ["Aloo sabzi adds oil and more carbs.", "1,100 mg sodium in one meal."],
  improve: ["Choose rice or roti, not both.", "Add a bowl of salad or curd.", "Swap aloo for a green sabzi."],
  shifa: { score: 1345, band: "warn" }, shifa_inputs: { kcal_100g: 148, gi: 60, protein_100g: 4.4, fiber_100g: 2.2, gi_note: "Carb-weighted: rice 72, roti 62, dal 30, potato 78" },
  indexes: { nutri_score: "B", nova: 1, gl: "high", gl_value: 32, note: "Whole foods, but the carb load is high." },
  who: [{ group: "Healthy adult", answer: "Yes", tone: "good", match: true }, { group: "Losing weight", answer: "Smaller portion", tone: "warn" }, { group: "Diabetes", answer: "Drop rice, add salad", tone: "warn" }, { group: "High BP", answer: "Less salt", tone: "warn" }, { group: "Child 3–12", answer: "Half portion", tone: "good" }] };

const SAMPLE_QUICK = { kind: "pack", quick: true, readable: true, missing: "", product: { brand: "Two Brothers", name: "Amlaprash", size: "300 g", type: "Ayurvedic sweet tonic" },
  decision: "no", decision_label: "No, skip it", verdict: { label: "No", tone: "bad", score: 5.5 },
  reason: "You pay ₹849 mostly for sugar. Raw amla gives the same benefit for about ₹5.",
  evidence: [{ fact: "33% of the jar is misri (sugar)", source: "ingredients", why: "One spoon = 5 g added sugar, 20% of your daily limit." }, { fact: "45 g sugar in 100 g", source: "nutrition", why: "Almost half the jar is sugar." }, { fact: "40+ herbs at 0.1–0.2% each", source: "ingredients", why: "Too small to give a real effect." }, { fact: "\"Sweetened with misri\" on the front", source: "front", why: "Sounds healthy, but misri is plain sugar." }],
  shifa: { score: 2339, band: "bad" }, reconsider: [{ when: "As a once-a-week treat", answer: "yes", detail: "1 level spoon is fine as a sweet." }, { when: "For your child (3–12)", answer: "limited", detail: "1 small teaspoon, not every day." }, { when: "For someone with diabetes", answer: "no", detail: "The sugar spike gives no benefit." }, { when: "If you want amla for health", answer: "no", detail: "Buy raw amla or plain amla powder instead." }, { when: "If you already like it and eat 1 spoon a day", answer: "limited", detail: "OK if the rest of your day is low in sugar." }],
  numbers: { kcal: 51, protein_g: 0, carbs_g: 12.4, fat_g: 0.2, sat_fat_g: 0, fiber_g: 1.3, sugar_g: 6.8, added_sugar_g: 5, sodium_mg: 23 } };

/* ---------- profile and targets ---------- */
const OPT = { health: ["hDia", "hBP", "hChol", "hPreg", "hThy", "hPcos", "hKid"], allergy: ["aMilk", "aNuts", "aGluten", "aSoy", "aEgg", "aSea"] };
const EN = { hDia: "diabetes or prediabetes", hBP: "high blood pressure", hChol: "high cholesterol", hPreg: "pregnant or breastfeeding", hThy: "thyroid condition", hPcos: "PCOS", hKid: "kidney disease", aMilk: "milk", aNuts: "nuts", aGluten: "gluten", aSoy: "soy", aEgg: "egg", aSea: "seafood", lose: "lose weight", keep: "stay the same weight", gain: "gain weight", health: "manage a health condition", veg: "vegetarian", egg: "eggetarian", non: "non-vegetarian", vegan: "vegan", jain: "Jain (no root vegetables, onion, garlic)" };
function persona(p) { const a = num(p.age); return !a ? "adult" : a < 13 ? "child" : a < 18 ? "teen" : a >= 60 ? "old" : "adult"; }
function targets(p) {
  const a = num(p.age), h = num(p.height), w = num(p.weight), bp = p.health.includes("hBP") || p.health.includes("hKid");
  const T = { kcal: 2000, protein: 50, sugar: 25, sodium: bp ? 1500 : 2000, fat: 67, fiber: 30, est: true, kid: a && a < 18 };
  if (a >= 18 && h && w) {
    const bmr = 10 * w + 6.25 * h - 5 * a + (p.sex === "m" ? 5 : p.sex === "f" ? -161 : -78);
    let k = bmr * ({ l: 1.2, m: 1.45, h: 1.7 }[p.act] || 1.45);
    if (p.goal === "lose") k = Math.max(k - 500, p.sex === "m" ? 1500 : 1200); else if (p.goal === "gain") k += 300;
    T.kcal = Math.round(k / 10) * 10; T.protein = Math.round(w * (p.goal === "lose" || p.goal === "gain" ? 1.2 : 1)); T.fat = Math.round(T.kcal * .3 / 9); T.fiber = Math.round(T.kcal / 1000 * 14); T.est = false;
  }
  return T;
}
function whoText() {
  const p = S.profile, a = [p.name || t(persona(p) === "old" ? "old" : persona(p))];
  if (p.age) a.push(p.age + "y");
  a.push(t({ lose: "gLose", keep: "gKeep", gain: "gGain", health: "gHealth" }[p.goal]));
  a.push(p.health.length ? p.health.map(t).join(", ") : t("none"));
  if (p.allergy.length) a.push(t("pAllergy") + ": " + p.allergy.map(t).join(", "));
  return a.join(" · ");
}
function profileForPrompt() {
  const p = S.profile, T = targets(p);
  return `${p.age ? p.age + " years old" : "age not given (assume adult)"}${p.sex ? ", " + { m: "male", f: "female", o: "other" }[p.sex] : ""}${p.height ? ", " + p.height + " cm" : ""}${p.weight ? ", " + p.weight + " kg" : ""}; activity ${{ l: "low", m: "moderate", h: "high" }[p.act]}; goal: ${EN[p.goal]}; diet: ${EN[p.diet]}; health: ${p.health.map(h => EN[h]).join(", ") || "none"}; allergies: ${p.allergy.map(x => EN[x]).join(", ") || "none"}; eats this kind of food ${p.often === "daily" ? "every day" : "sometimes"}. Daily targets: ${T.kcal} kcal, protein ${T.protein} g, added sugar under ${T.sugar} g, sodium under ${T.sodium} mg, fat about ${T.fat} g.`;
}

/* ---------- storage: claude.ai private db, else this device ---------- */
const Store = {
  coll() { return S.db.doc("data/users/" + S.uid + "/profile").collection("records"); },
  async init() {
    try {
      const db = await window.claude?.use?.("db"), user = await window.claude?.use?.("user");
      const id = user ? await user.id() : null;
      if (db && id) { S.db = db; S.uid = id; S.store = "cloud"; }
    } catch (e) { }
    if (S.store === "cloud") {
      try {
        const timeout = new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 10000));
        const [pf, rs] = await Promise.race([Promise.all([S.db.doc("data/users/" + S.uid + "/profile").get(), this.coll().orderBy("ts", "desc").limit(400).get()]), timeout]);
        if (pf.exists) S.profile = Object.assign({}, DEF_PROFILE, pf.data());
        S.records = rs.docs.map(d => d.data());
        return;
      } catch (e) { S.store = "local"; }
    }
    S.records = ls.get("ft_records", []);
  },
  async saveProfile() {
    ls.set("ft_profile", S.profile);
    if (S.store === "cloud") { try { await S.db.doc("data/users/" + S.uid + "/profile").set(JSON.parse(JSON.stringify(S.profile))); } catch (e) { if (e?.code !== "invalid_argument" && e?.code !== "revoked") throw e; S.store = "local"; } }
  },
  async put(rec) {
    const i = S.records.findIndex(r => r.id === rec.id); if (i >= 0) S.records[i] = rec; else S.records.unshift(rec);
    if (S.store === "cloud") { try { await this.coll().doc(rec.id).set(JSON.parse(JSON.stringify(rec))); return; } catch (e) { if (e?.code !== "invalid_argument" && e?.code !== "revoked") throw e; S.store = "local"; } }
    { S.records = S.records.slice(0, 150); if (!ls.set("ft_records", S.records)) { S.records.forEach((r, k) => { if (k > 40) delete r.thumb; }); ls.set("ft_records", S.records); } }
  },
  async del(id) {
    S.records = S.records.filter(r => r.id !== id);
    if (S.store === "cloud") await this.coll().doc(id).delete(); else ls.set("ft_records", S.records);
  }
};

/* ---------- AI: claude.ai (built-in) or FoodTruth server (free quota, then your own key) ---------- */
const b64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(",")[1]); f.onerror = rej; f.readAsDataURL(blob); });
const P_ = () => window.FT_PROMPTS;
const SERVER = () => String(CFG.proxyUrl || "").replace(/\/+$/, "");
/* where this visitor came from (?utm_source=instagram …), first touch kept for the session */
const VISIT_SRC = (() => { let s = ""; try { s = (new URLSearchParams(location.search).get("utm_source") || sessionStorage.getItem("ft_src") || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 32); if (s) sessionStorage.setItem("ft_src", s); } catch (e) { } return s || (document.referrer && !document.referrer.includes(location.host) ? (() => { try { return new URL(document.referrer).hostname.replace(/^www\./, "").replace(/[^a-z0-9_.-]/g, "").slice(0, 32); } catch (e) { return ""; } })() : "") || "direct"; })();
const DEVICE = (() => { let d = ls.get("ft_dev", ""); if (!/^[a-z0-9-]{8,64}$/i.test(d)) { d = "d-" + (crypto.randomUUID ? crypto.randomUUID() : newId() + newId()); ls.set("ft_dev", d); } return d; })();
S.byok = ls.get("ft_byok", null); S.srv = null; S.byokToday = ls.get("ft_byok_day", "") === dayKey(Date.now());
const localAI = () => !!(S.ai && P_());
const aiReady = () => localAI() || !!SERVER();
const parse = x => { const a = x.indexOf("{"), b = x.lastIndexOf("}"); if (a < 0 || b < a) throw { code: "failed" }; return JSON.parse(x.slice(a, b + 1)); };
const emsg = e => ({ rate_limited: "rate", not_granted: "denied", no_ai: "noAI", bad_key: "badKey", bot_check: "botFail", bad_model: "badKey", slow_down: "rate" }[e?.code] ? t({ rate_limited: "rate", not_granted: "denied", no_ai: "noAI", bad_key: "badKey", bot_check: "botFail", bad_model: "badKey", slow_down: "rate" }[e.code]) : t("fail"));

/* Turnstile (invisible bot check), only on your own site */
let tsWidget = null, tsWait = null;
function loadTurnstile() {
  if (!CFG.turnstileSiteKey || window.turnstile || document.getElementById("ts-js")) return;
  const s = document.createElement("script"); s.id = "ts-js"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; document.head.appendChild(s);
}
async function turnstileToken() {
  if (!CFG.turnstileSiteKey) return "";
  for (let i = 0; i < 50 && !window.turnstile; i++) await new Promise(r => setTimeout(r, 100));
  if (!window.turnstile) return "";
  return await new Promise(res => {
    tsWait = res;
    if (tsWidget == null) { let box = document.getElementById("ts-box"); if (!box) { box = document.createElement("div"); box.id = "ts-box"; document.body.appendChild(box); }
      tsWidget = turnstile.render(box, { sitekey: CFG.turnstileSiteKey, execution: "execute", appearance: "interaction-only", callback: tok => { tsWait?.(tok); tsWait = null; }, "error-callback": () => { tsWait?.(""); tsWait = null; } }); }
    else turnstile.reset(tsWidget);
    turnstile.execute(tsWidget);
  });
}
async function serverConfig() {
  if (!SERVER()) return;
  try { const r = await fetch(SERVER() + "/config?src=" + encodeURIComponent(VISIT_SRC), { headers: { "x-ft-device": DEVICE } }); if (r.ok) { S.srv = await r.json(); renderQuota(); } } catch (e) { }
}
async function callServer(task, payload, blobs, forceKey) {
  const images = await Promise.all((blobs || []).map(async b => ({ media_type: b.type === "image/png" || b.type === "image/webp" ? b.type : "image/jpeg", data: await b64(b) })));
  const useKey = S.byok?.key && (forceKey || S.byok.always || S.byokToday);
  const body = { task, device: DEVICE, src: VISIT_SRC, turnstile: await turnstileToken(), images, ...payload, ...(useKey ? { byok: { provider: S.byok.provider, model: S.byok.model, key: S.byok.key } } : {}) };
  const r = await fetch(SERVER() + "/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (j.remaining != null && S.srv) { S.srv.remaining = j.remaining; renderQuota(); }
  if (r.ok) return j.result;
  if (j.error === "quota" && task === "scan" && S.byok?.key && !useKey) { S.byokToday = true; ls.set("ft_byok_day", dayKey(Date.now())); toast(t("usingKey")); return callServer(task, payload, blobs, true); }
  throw { code: j.error || "failed", scope: j.scope };
}
function scanInput() {
  return { mode: S.mode, style: S.style, lang: S.lang, langName: langName(S.lang), profileText: profileForPrompt(), eaten: eatenOn(dayKey(Date.now())), note: S.mode === "meal" ? $("note").value.trim().slice(0, 300) : "" };
}
async function runScan(blobs) {
  const I = scanInput();
  if (localAI()) { const r = await S.ai(P_().build(I), { images: blobs, modelTier: "default" }); return P_().postProcess(parse(r.text), I); }
  if (SERVER()) return await callServer("scan", { input: I }, blobs);
  throw { code: "no_ai" };
}
async function translateObj(kind, c, obj) {
  if (localAI()) { const p = kind === "ui" ? P_().translateUI(langName(c), obj) : P_().translateReport(langName(c), obj); return parse((await S.ai(p, { modelTier: "quick" })).text); }
  if (SERVER()) return await callServer(kind === "ui" ? "translate_ui" : "translate_report", { langName: langName(c), obj });
  throw { code: "no_ai" };
}
function renderQuota() {
  const el = $("quota"); if (!el) return;
  if (localAI() || !SERVER()) { el.textContent = ""; return; }
  if (S.byok?.key && (S.byok.always || S.byokToday)) { el.textContent = t("usingKey") + " · " + (S.byok.label || S.byok.model); return; }
  if (S.srv) el.textContent = t("freeLeft").replace("{n}", S.srv.remaining).replace("{m}", S.srv.freeDaily);
}

/* ---------- language ---------- */
function fillLangs() {
  const og = g => `<optgroup label="${esc(t(g === "in" ? "groupIn" : "groupWorld"))}">${FT_LANGS.filter(l => l.g === g).map(l => `<option value="${l.c}"${l.c === S.lang ? " selected" : ""}>${esc(l.n)}</option>`).join("")}</optgroup>`;
  $("lang").innerHTML = og("in") + og("world");
}
function applyScript(c) {
  const L = LANG(c); R.lang = c; R.dir = L.rtl ? "rtl" : "ltr";
  if (L.f && !document.querySelector(`link[data-f="${L.f}"]`)) { const k = document.createElement("link"); k.rel = "stylesheet"; k.dataset.f = L.f; k.href = "https://fonts.googleapis.com/css2?family=" + L.f.replace(/ /g, "+") + ":wght@400;600&display=swap"; document.head.appendChild(k); }
  R.style.setProperty("--script", L.f ? `"${L.f}","Noto Sans Devanagari"` : `"Noto Sans Devanagari"`);
}
async function setLang(c, first) {
  S.lang = c; ls.set("ft_lang", c); applyScript(c);
  if (FT_TEXT[c]) S.ui = FT_TEXT[c];
  else {
    const cached = ls.get("ft_ui_" + c, null);
    if (cached) S.ui = cached;
    else if (aiReady()) {
      S.ui = FT_TEXT.en; if (!first) toast(t("uiTrans"));
      try { S.ui = Object.assign({}, FT_TEXT.en, await translateObj("ui", c, FT_TEXT.en)); ls.set("ft_ui_" + c, S.ui); }
      catch (e) { S.ui = FT_TEXT.en; toast(t("uiFail")); }
    } else S.ui = FT_TEXT.en;
  }
  fillLangs(); renderStatic(); renderAll();
  if (S.report && !S.isSample) translateReport();
  else if (S.report && S.isSample && c !== "en") translateReport();
}
async function translateReport() {
  const key = (S.cur?.id || (S.isSample ? "sample-" + S.kind : "x")) + ":" + S.lang;
  if (S.report._lang === S.lang) return;
  if (S.rcache[key]) { S.report = S.rcache[key]; renderReport(); return; }
  if (S.lang === "en" && S.isSample) { S.report = S.report?.quick ? SAMPLE_QUICK : S.kind === "meal" ? SAMPLE_MEAL : SAMPLE_PACK; renderReport(); return; }
  if (!aiReady()) return;
  const src = S.report; S.busy = 2; renderReport();
  try {
    const out = await translateObj("report", S.lang, src);
    out._lang = S.lang; S.rcache[key] = out; S.report = out;
  } catch (e) { toast(emsg(e)); }
  S.busy = 0; renderReport();
}

/* ---------- device ---------- */
function detect() {
  const w = innerWidth, h = innerHeight, fine = matchMedia("(pointer:fine)").matches;
  const d = w < 640 ? "phone" : w < 1100 ? "tablet" : "desktop", o = w >= h ? "landscape" : "portrait";
  R.dataset.device = d; R.dataset.orient = o; S.device = d;
  R.style.setProperty("--slot", S.mode === "meal" ? (d === "phone" ? "4/3" : "1/1") : d === "phone" ? (o === "landscape" ? "4/3" : "3/4") : d === "tablet" ? (o === "portrait" ? "1/1" : "4/5") : "4/5");
  S.desktopPick = d === "desktop" && fine;
  const noCam = S.desktopPick && (IN_FRAME || !navigator.mediaDevices?.getUserMedia);
  $("bCam").classList.toggle("hide", noCam); $("acts").style.gridTemplateColumns = noCam ? "1fr" : "";
  $("pickT").textContent = S.desktopPick ? t("pickD") : t("pick");
  $("devnote").textContent = t("layout") + ": " + t(d) + " · " + t(o) + " · " + w + "×" + h;
}
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { detect(); renderSlots(); }, 120); });
const twoPane = () => S.device === "desktop" || (S.device === "tablet" && R.dataset.orient === "landscape");

/* ---------- navigation ---------- */
function setView(v) {
  S.view = v; R.dataset.view = v;
  const nv = v === "report" ? "scan" : v;
  document.querySelectorAll("[data-nav]").forEach(b => b.setAttribute("aria-current", b.dataset.nav === nv ? "page" : "false"));
  if (v === "today") renderToday(); if (v === "history") renderHistory(); if (v === "me") renderMe();
  if (!twoPane() || v !== "report") scrollTo({ top: 0 });
}
document.querySelectorAll("[data-nav]").forEach(b => b.addEventListener("click", () => setView(b.dataset.nav === "scan" && S.report && twoPane() ? "scan" : b.dataset.nav)));
$("logo").onclick = () => setView("scan");
$("editWho").onclick = () => setView("me");

/* ---------- static text ---------- */
function renderStatic() {
  $("langLbl").textContent = t("langLabel");
  ["scan", "today", "history", "me"].forEach(k => { const lbl = t({ scan: "nScan", today: "nToday", history: "nHistory", me: "nMe" }[k]); $("tn-" + k).textContent = lbl; $("tb-" + k).textContent = lbl; });
  $("mPack").textContent = t("mPack"); $("mMeal").textContent = t("mMeal");
  $("mPack").setAttribute("aria-pressed", S.mode === "pack"); $("mMeal").setAttribute("aria-pressed", S.mode === "meal");
  $("aQuick").textContent = t("aQuick"); $("aFull").textContent = t("aFull");
  $("aQuick").setAttribute("aria-pressed", S.style === "quick"); $("aFull").setAttribute("aria-pressed", S.style !== "quick");
  $("h1").textContent = t(S.mode === "meal" ? "h1Meal" : "h1Pack"); $("lead").textContent = t(S.mode === "meal" ? "leadMeal" : "leadPack");
  $("camT").textContent = t("cam"); $("forL").textContent = t("forL"); $("editWho").textContent = t("edit"); $("seeEx").textContent = t("ex");
  $("noteL").textContent = t("noteL"); $("note").placeholder = t("noteP"); $("noteWrap").classList.toggle("hide", S.mode !== "meal");
  $("whoTxt").textContent = whoText(); $("camClose").textContent = t("close"); $("camFlip").textContent = t("camFlip"); $("camShot").setAttribute("aria-label", t("camCap"));
  detect(); renderSlots(); renderGo();
}
const goLabel = () => S.style === "quick" ? t(S.mode === "meal" ? "goQuickMeal" : "goQuick") : t(S.mode === "meal" ? "goMeal" : "go");
function renderGo() { const n = S.ph[S.mode].filter(Boolean).length; $("go").textContent = n ? goLabel() : t("goNeed"); $("go").disabled = !!S.busy; renderQuota(); }
function setStyle(v) { S.style = v; ls.set("ft_style", v); renderStatic(); }
$("aQuick").onclick = () => setStyle("quick"); $("aFull").onclick = () => setStyle("full");
function setMode(m) { S.mode = m; $("err").textContent = ""; renderStatic(); }
$("mPack").onclick = () => setMode("pack"); $("mMeal").onclick = () => setMode("meal");

/* ---------- photos ---------- */
async function shrink(f, max = 1600, q = .85) {
  const u = URL.createObjectURL(f);
  try {
    const im = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u; });
    const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, "image/jpeg", q)); URL.revokeObjectURL(u); return b || f;
  } catch (e) { URL.revokeObjectURL(u); return f; }
}
async function thumbOf(blob) { const b = await shrink(blob, 160, .7); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(""); f.readAsDataURL(b); }); }
async function addFiles(list, slot) {
  $("err").textContent = ""; const P = S.ph[S.mode];
  for (const f of [...list]) {
    if (!f.type.startsWith("image/")) continue;
    const b = await shrink(f), ph = { blob: b, url: URL.createObjectURL(b) };
    if (slot != null && slot < 2 && !P[slot]) { P[slot] = ph; slot = null; continue; }
    const i = [0, 1].find(k => !P[k]); if (i != null) { P[i] = ph; continue; }
    if (P.filter(Boolean).length >= 4) { $("err").textContent = t("max"); URL.revokeObjectURL(ph.url); break; }
    P.push(ph);
  }
  renderSlots(); renderGo();
}
function renderSlots() {
  const P = S.ph[S.mode], defs = S.mode === "meal" ? [["plate", "plateS", 0], ["plate", "extraS", 1]] : [["front", "frontS", 0], ["back", "backS", 0]];
  $("slots").innerHTML = defs.map(([k, s, opt], i) => {
    const p = P[i], name = opt ? "+" : t(k);
    return p ? `<div class="slot has"><img src="${p.url}" alt="${esc(t(k))}"><span class="tagp">${esc(opt ? t(s).split("(")[0] : t(k))}</span><button class="rm" data-rm="${i}" aria-label="${esc(t("tRemove"))}">×</button></div>`
      : `<button class="slot gl${opt ? " opt" : ""}" data-s="${i}"><span class="ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>${opt ? "" : `<b>${esc(name)}</b>`}<small>${esc(t(s))}</small>${S.desktopPick ? `<small>${esc(t("dropD"))}</small>` : ""}</button>`;
  }).join("");
  const ex = P.slice(2).filter(Boolean);
  $("extra").innerHTML = ex.map(p => `<div class="mini"><img src="${p.url}" alt=""></div>`).join("") + (ex.length ? `<span>+${ex.length}</span><button class="lnk" data-rmx="1" aria-label="${esc(t("tRemove"))}">×</button>` : "");
  $("extra").classList.toggle("hide", !ex.length);
  const any = P.some(Boolean); let cl = $("clearPh");
  if (!cl) { cl = document.createElement("button"); cl.id = "clearPh"; cl.className = "lnk"; cl.style.alignSelf = "flex-start"; $("extra").after(cl); cl.onclick = () => { S.ph[S.mode].forEach(p => p && URL.revokeObjectURL(p.url)); S.ph[S.mode] = []; renderSlots(); renderGo(); }; }
  cl.textContent = t("clearPh"); cl.classList.toggle("hide", !any);
}
let pendingSlot = null;
$("slots").addEventListener("click", e => {
  const rm = e.target.closest("[data-rm]"), P = S.ph[S.mode];
  if (rm) { const i = +rm.dataset.rm; URL.revokeObjectURL(P[i].url); P[i] = null; if (!P.some(Boolean)) S.ph[S.mode] = []; renderSlots(); renderGo(); return; }
  const s = e.target.closest("button.slot"); if (s) { pendingSlot = +s.dataset.s; $("iPick").click(); }
});
$("extra").addEventListener("click", e => { if (e.target.closest("[data-rmx]")) { S.ph[S.mode] = S.ph[S.mode].slice(0, 2); renderSlots(); } });
$("slots").addEventListener("dragover", e => { const s = e.target.closest(".slot"); if (s) { e.preventDefault(); s.classList.add("drag"); } });
$("slots").addEventListener("dragleave", e => e.target.closest(".slot")?.classList.remove("drag"));
$("slots").addEventListener("drop", e => { const s = e.target.closest(".slot"); if (!s) return; e.preventDefault(); addFiles(e.dataTransfer.files, s.dataset.s != null ? +s.dataset.s : null); });
$("iCam").addEventListener("change", e => { addFiles(e.target.files); e.target.value = ""; });
$("iPick").addEventListener("change", e => { addFiles(e.target.files, pendingSlot); pendingSlot = null; e.target.value = ""; });
addEventListener("paste", e => { const f = [...(e.clipboardData?.files || [])]; if (f.length && S.view === "scan") addFiles(f); });

/* live camera where the browser allows it (own site); phone camera picker otherwise */
let stream = null, facing = "environment";
async function openCam() {
  if (IN_FRAME || !navigator.mediaDevices?.getUserMedia) { $("iCam").click(); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 } }, audio: false });
    $("vid").srcObject = stream; await $("vid").play(); $("camDlg").showModal();
  } catch (e) { toast(t("camErr")); $("iCam").click(); }
}
function closeCam() { stream?.getTracks().forEach(x => x.stop()); stream = null; if ($("camDlg").open) $("camDlg").close(); }
$("bCam").onclick = openCam; $("camClose").onclick = closeCam; $("camDlg").addEventListener("close", closeCam);
$("camFlip").onclick = async () => { facing = facing === "environment" ? "user" : "environment"; closeCam(); openCam(); };
$("camShot").onclick = () => {
  const v = $("vid"), c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d").drawImage(v, 0, 0);
  c.toBlob(b => { if (b) addFiles([new File([b], "camera.jpg", { type: "image/jpeg" })]); closeCam(); }, "image/jpeg", .9);
};

/* ---------- prompts live in prompts.js (claude.ai build) or on the server ---------- */
function eatenOn(day) { const s = { kcal: 0, protein_g: 0, added_sugar_g: 0, sodium_mg: 0, fat_g: 0, fiber_g: 0 }; S.records.filter(r => r.day === day && num(r.eaten) > 0).forEach(r => Object.keys(s).forEach(k => s[k] += num(r.nut?.[k] ?? (k === "added_sugar_g" ? r.nut?.sugar_g : 0)) * num(r.eaten))); return s; }
/* ---------- analyse ---------- */
let timer;
async function analyze() {
  $("err").textContent = ""; const imgs = S.ph[S.mode].filter(Boolean).map(p => p.blob);
  if (!imgs.length) { $("err").textContent = t("noPhoto"); return; }
  if (!aiReady()) { $("err").textContent = t("noAI"); return; }
  if (localAI()) { try { const l = await S.ai.limits?.(); if (l && !l.images) { $("err").textContent = t("noImg"); return; } } catch (e) { } }
  S.busy = 1; S.step = 0; S.kind = S.mode; renderGo(); renderReport(); setView("report");
  timer = setInterval(() => { if (S.step < 2) { S.step++; renderReport(); } }, 4500);
  try {
    const rep = await runScan(imgs); rep.kind = S.mode; rep._lang = S.lang;
    S.report = rep; S.isSample = false;
    if (rep.readable !== false) {
      const isMeal = S.mode === "meal";
      const rec = { id: newId(), ts: Date.now(), day: dayKey(Date.now()), kind: S.mode, lang: S.lang,
        name: isMeal ? rep.dish?.name : rep.product?.name, brand: isMeal ? "" : rep.product?.brand || "",
        verdict: { label: rep.verdict?.label, tone: rep.verdict?.tone, score: rep.verdict?.score },
        nut: isMeal ? rep.totals : rep.numbers, eaten: isMeal ? 1 : 0, thumb: await thumbOf(imgs[0]), report: rep };
      S.cur = rec;
      try { await Store.put(rec); toast(t("saved")); } catch (e) { toast(e?.code === "quota_exceeded" ? e.message : t("fail")); }
    } else S.cur = null;
  } catch (e) {
    clearInterval(timer); S.busy = 0; renderGo();
    if (e?.code === "quota") { S.quotaHit = e.scope || "you"; renderReport(); return; }
    $("err").textContent = emsg(e); setView("scan");
  }
  clearInterval(timer); S.busy = 0; renderGo(); renderReport();
}
$("go").onclick = analyze;
$("seeEx").onclick = () => { S.kind = S.mode; S.report = S.style === "quick" && S.mode === "pack" ? SAMPLE_QUICK : S.mode === "meal" ? SAMPLE_MEAL : SAMPLE_PACK; S.isSample = true; S.cur = null; renderReport(); setView("report"); if (S.lang !== "en") translateReport(); };

/* ---------- report ---------- */
function order(kind) {
  const p = S.profile;
  if (kind === "meal") { let o = ["items", "totals", "fit", "why", "improve", "idx", "gw", "who"]; if (p.goal === "lose" || p.goal === "gain" || p.health.includes("hDia")) { o = o.filter(x => x !== "fit"); o.splice(1, 0, "fit"); } return o; }
  let o = ["why", "serving", "idx", "who", "scores", "truth", "fb", "better"];
  const front = k => { o = o.filter(x => x !== k); o.unshift(k); };
  if (persona(p) !== "adult" || p.health.includes("hPreg")) front("who");
  if (p.health.some(h => ["hDia", "hBP", "hChol", "hKid"].includes(h)) || p.goal === "lose") front("serving");
  return o;
}
const JMAP = { why: ["s-why", "j1"], serving: ["s-serv", "j2"], who: ["s-who", "j3"], scores: ["s-sc", "j4"], truth: ["s-truth", "j5"], fb: ["s-fb", "j6"], better: ["s-better", "j7"], idx: ["s-idx", "j8"], items: ["s-items", "j9"], totals: ["s-tot", "j10"], fit: ["s-fit", "sFit"], improve: ["s-imp", "sImprove"], gw: ["s-gw", "sWatch"] };
const list = (a, cls = "why", tag = "ul") => `<${tag} class="${cls}">${a.map(x => `<li>${esc(x)}</li>`).join("")}</${tag}>`;
function shifaTile(sh) {
  if (!sh) return "";
  const src = sh.book ? `${t("shBook")} · #${sh.rank} · p.${sh.page}` : t("shCalc");
  return `<div><b class="${tn(sh.band)}">${esc(Number(sh.score).toLocaleString("en-IN"))}</b><span>${esc(t("iShifa"))}</span><small>${esc(t(sh.band === "good" ? "shG" : sh.band === "warn" ? "shY" : "shR"))}</small><small>${esc(src)}</small></div>`;
}
function idxCard(x, sh) {
  if (!x && !sh) return ""; x = x || {};
  const ns = String(x.nutri_score || "").toUpperCase().slice(0, 1), nv = r0(x.nova), gl = String(x.gl || "").toLowerCase();
  return `<section class="gl" id="s-idx"><h2 class="h2">${esc(t("sIdx"))}</h2><div class="idx">
  <div><b class="ns-${"ABCDE".includes(ns) && ns ? ns : "C"}">${esc(ns || "–")}</b><span>${esc(t("iNutri"))}</span><small>${esc(t("iNutriS"))}</small></div>
  <div><b class="${nv >= 4 ? "bad" : nv === 3 ? "warn" : "good"}">${esc(nv || "–")}</b><span>${esc(t("iNova"))}</span><small>${esc(t("iNovaS"))}</small></div>
  <div><b class="${gl === "high" ? "bad" : gl === "medium" ? "warn" : "good"}">${esc(x.gl_value != null && x.gl_value !== "" ? r0(x.gl_value) : "–")}</b><span>${esc(t("iGL"))} · ${esc(x.gl || "")}</span><small>${esc(t("iGLS"))}</small></div>
  ${shifaTile(sh)}</div>${x.note ? `<p class="note">${esc(x.note)}</p>` : ""}<p class="note">${esc(t("idxNote"))}</p>${sh?.book && sh.better?.length ? `<p class="note"><b>${esc(t("shBetter"))} (${esc(sh.cat)}):</b> ${sh.better.map(b => esc(b.name) + " " + esc(b.score)).join(" · ")}</p>` : ""}${sh ? `<p class="note">${esc(t("shSrc"))}</p>` : ""}</section>`;
}
function sec(k, r) {
  const T = targets(S.profile);
  switch (k) {
    case "why": return r.why?.length ? `<section class="gl" id="s-why"><h2 class="h2">${esc(t("sWhy"))}</h2>${list(r.why, "why", "ol")}</section>` : "";
    case "serving": { const s = r.serving || {}; if (!s.bars?.length) return ""; return `<section class="gl" id="s-serv"><h2 class="h2">${esc(t("sServ"))} · ${esc(s.size)}</h2>${s.headline ? `<div class="hl"><b class="bad">${esc(s.headline.value)}</b><span>${esc(s.headline.what)} · ${esc(s.headline.note)}</span></div>` : ""}${s.bars.map(b => `<div class="bar"><div class="l"><span>${esc(b.name)}</span><span>${esc(b.value)}${b.pct != null && b.pct !== "" ? " · " + esc(r0(b.pct)) + "%" : ""}</span></div><div class="trk"><i class="${tn(b.tone)}" style="width:${Math.max(3, Math.min(100, num(b.pct)))}%"></i></div></div>`).join("")}<p class="note">${esc(t("pct"))}</p></section>`; }
    case "who": return r.who?.length ? `<section class="gl" id="s-who"><h2 class="h2">${esc(t("sWho"))}</h2>${r.who.map(w => `<div class="row${w.match ? " me" : ""}"><span>${esc(w.group)}${w.match ? `<span class="you">${esc(t("me"))}</span>` : ""}</span><span class="r ${tn(w.tone)}">${esc(w.answer)}</span></div>`).join("")}</section>` : "";
    case "scores": return r.scores?.length ? `<section class="gl" id="s-sc"><h2 class="h2">${esc(t("sScores"))}</h2>${r.scores.map(s => { const v = Math.max(0, Math.min(10, num(s.score))); return `<div class="sc_"><span>${esc(s.name)}</span><div class="trk"><i class="${v >= 7 ? "good" : v >= 5 ? "warn" : "bad"}" style="width:${v * 10}%"></i></div><b>${esc(s.score)}</b></div>`; }).join("")}</section>` : "";
    case "truth": { const x = r.truth || {}, g = (h, c, a) => a?.length ? `<h3 class="${c}">${esc(h)}</h3>${list(a, "")}` : ""; const b = g(t("tTrue"), "good", x.true) + g(t("tSmart"), "warn", x.smart) + g(t("tWrong"), "bad", x.wrong); return b ? `<section class="gl tc" id="s-truth"><h2 class="h2">${esc(t("sTruth"))}</h2>${b}</section>` : ""; }
    case "fb": return r.front_back?.length ? `<section class="gl" id="s-fb"><h2 class="h2">${esc(t("sFB"))}</h2>${r.front_back.map(f => `<div class="fb"><span>${esc(f.front)}</span><span class="${f.tone === "good" ? "good" : ""}">${esc(f.back)}</span></div>`).join("")}${r.marketing ? `<p class="note">${esc(r.marketing)}</p>` : ""}</section>` : "";
    case "better": return r.better?.length ? `<section class="gl better" id="s-better"><h2 class="h2 good">${esc(t("sBetter"))}</h2>${r.better.map(b => `<p style="margin:0">${esc(b)}</p>`).join("")}</section>` : "";
    case "idx": return idxCard(r.indexes, r.shifa);
    case "items": return r.items?.length ? `<section class="gl" id="s-items"><h2 class="h2">${esc(t("sItems"))}</h2>${r.items.map(i => `<div class="it"><b>${esc(i.name)}</b><span class="k">${esc(r0(i.kcal))} kcal</span><small>${esc(i.portion)} · P ${esc(r0(i.protein_g))} g · C ${esc(r0(i.carbs_g))} g · F ${esc(r0(i.fat_g))} g${i.shifa ? ` · <span class="${tn(i.shifa.score < 1000 ? "good" : i.shifa.score <= 2000 ? "warn" : "bad")}">${esc(t("iShifa"))} ${esc(i.shifa.score)}</span>` : ""}</small></div>`).join("")}${r.confidence ? `<p class="note">${esc(t("conf"))}: ${esc(r.confidence)}</p>` : ""}</section>` : "";
    case "totals": { const x = r.totals || {}; const rows = [["kcal", x.kcal, T.kcal, " kcal"], ["protein", x.protein_g, T.protein, " g", 1], ["sugar", x.added_sugar_g ?? x.sugar_g, T.sugar, " g"], ["sodium", x.sodium_mg, T.sodium, " mg"], ["fat", x.fat_g, T.fat, " g"], ["fiber", x.fiber_g, T.fiber, " g", 1]];
      return `<section class="gl" id="s-tot"><h2 class="h2">${esc(t("sTotals"))}</h2>${rows.map(([k, v, tg, u, up]) => { const p = tg ? num(v) / tg * 100 : 0; return `<div class="bar"><div class="l"><span>${esc(t(k))}</span><span>${esc(r0(v))}${u} · ${esc(r0(p))}%</span></div><div class="trk"><i class="${up ? "good" : p > 50 ? "bad" : p > 33 ? "warn" : "acc"}" style="width:${Math.max(3, Math.min(100, p))}%"></i></div></div>`; }).join("")}<p class="note">${esc(t("pct"))}</p></section>`; }
    case "fit": return r.fit ? `<section class="gl" id="s-fit"><h2 class="h2">${esc(t("sFit"))}</h2><p style="margin:0">${esc(r.fit)}</p></section>` : "";
    case "improve": return r.improve?.length ? `<section class="gl better" id="s-imp"><h2 class="h2 good">${esc(t("sImprove"))}</h2>${list(r.improve)}</section>` : "";
    case "gw": return (r.good?.length || r.watch?.length) ? `<section class="gl tc" id="s-gw"><h2 class="h2">${esc(t("sGood"))} · ${esc(t("sWatch"))}</h2>${r.good?.length ? `<h3 class="good">${esc(t("sGood"))}</h3>${list(r.good, "")}` : ""}${r.watch?.length ? `<h3 class="warn">${esc(t("sWatch"))}</h3>${list(r.watch, "")}` : ""}</section>` : "";
  }
  return "";
}
function logBox() {
  const c = S.cur; if (!c || S.isSample) return "";
  if (c.kind === "meal") return `<div class="gl logbox"><span>${esc(num(c.eaten) ? t("logged") : t("logQ"))}</span><button class="btn sm${num(c.eaten) ? "" : " pri"}" id="lgToggle">${esc(num(c.eaten) ? t("tRemove") : t("ate"))}</button></div>`;
  const n = num(c.eaten) || 1;
  return `<div class="gl logbox"><span>${esc(num(c.eaten) ? t("logged") + " · " + c.eaten + " " + t("servings") : t("logQ"))}</span><div class="step_"><button id="lgMinus" aria-label="−">−</button><output id="lgN">${n}</output><button id="lgPlus" aria-label="+">+</button><span>${esc(t("servings"))}</span></div><button class="btn sm pri" id="lgAdd">${esc(num(c.eaten) ? t("save") : t("logAdd"))}</button></div>`;
}
function renderReport() {
  const el = $("report"), top = `<div class="rtop"><button class="back" id="bk"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>${esc(t("scanAnother"))}</button>`;
  if (S.busy) { const st = S.busy === 2 ? [t("trans")] : [t("l1"), t("l2"), t("l3")]; el.innerHTML = top + `</div><div class="gl load"><h2 class="h2" style="margin:0">${esc(S.busy === 2 ? t("trans") : t(S.kind === "meal" ? "goMeal" : "go"))}</h2><ul>${st.map((s, i) => `<li class="${i < S.step ? "done" : i === S.step ? "on" : ""}"><span class="dot" aria-hidden="true"></span>${esc(s)}</li>`).join("")}</ul></div>`; bindTop(); return; }
  if (S.quotaHit) {
    const sc = S.quotaHit; el.innerHTML = top + `</div><div class="gl card" style="padding:24px"><h2 class="h2" style="font-size:24px">${esc(t(sc === "all" ? "quotaAllH" : "quotaH"))}</h2><p style="margin:0 0 16px">${esc(t(sc === "all" ? "quotaAllP" : "quotaP").replace("{m}", S.srv?.freeDaily ?? 7))}</p>
    <div class="acts" style="grid-template-columns:1fr"><button class="btn pri big" id="qKey">${esc(t("useOwnKey"))}</button><button class="btn" id="qLater">${esc(t("tomorrow"))}</button></div>${CFG.claudeLink ? `<p class="note"><a href="${esc(CFG.claudeLink)}">${esc(t("openClaude"))}</a></p>` : ""}</div>`;
    bindTop(); $("qKey").onclick = () => { S.quotaHit = null; setView("me"); setTimeout(() => $("ai")?.scrollIntoView({ behavior: "smooth" }), 60); }; $("qLater").onclick = () => { S.quotaHit = null; resetScan(); }; return;
  }
  const r = S.report;
  if (!r) { el.innerHTML = `<div class="gl empty" id="empty"><h2>${esc(t("emptyH"))}</h2><ol class="steps">${[["e1", "e1s", "M4 8h3l2-3h6l2 3h3v11H4z"], ["e2", "e2s", "M5 12l4 4L19 6"], ["e3", "e3s", "M12 3v18M3 12h18"]].map(([a, b, d]) => `<li><span class="d" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg></span><div><b>${esc(t(a))}</b><span>${esc(t(b))}</span></div></li>`).join("")}</ol><button class="btn" id="ex2">${esc(t("ex"))}</button></div>`; $("ex2").onclick = () => $("seeEx").click(); return; }
  if (r.readable === false) { el.innerHTML = top + `</div><div class="gl vd v-bad"><div class="lab" style="font-size:32px">${esc(t("unread"))}</div><p class="line">${esc(r.missing)}</p></div>${actions()}`; bindTop(); return; }
  if (r.quick) { renderQuick(el, top, r); return; }
  const v = r.verdict || {}, meal = r.kind === "meal", T = targets(S.profile), o = order(r.kind);
  const thumb = S.cur?.thumb ? `<img src="${esc(S.cur.thumb)}" alt="">` : esc(((meal ? r.dish?.name : r.product?.name) || "?").slice(0, 1));
  const head = meal ? `<div class="prod"><div class="pi">${thumb}</div><div><div class="b_">${esc((r.dish?.type || "").toUpperCase())}</div><div class="n">${esc(r.dish?.name)}</div><div class="t">${esc(r.dish?.cuisine)}</div></div></div>`
    : `<div class="prod"><div class="pi">${thumb}</div><div><div class="b_">${esc((r.product?.brand || "").toUpperCase())}</div><div class="n">${esc(r.product?.name)}${r.product?.size ? " · " + esc(r.product.size) : ""}</div><div class="t">${esc(r.product?.type)}</div></div></div>`;
  const trio = meal ? `<div class="trio"><div><span>${esc(t("kcal"))}</span><b>${esc(r0(r.totals?.kcal))}</b></div><div><span>% ${esc(t("tH"))}</span><b>${esc(r0(num(r.totals?.kcal) / T.kcal * 100))}%</b></div><div><span>${esc(t("protein"))}</span><b>${esc(r0(r.totals?.protein_g))} g</b></div></div>`
    : `<div class="trio"><div><span>${esc(t("forH"))}</span><b class="${/^(yes)/i.test(v.health || "") || v.tone === "good" ? "good" : "bad"}">${esc(v.health)}</b></div><div><span>${esc(t("asT"))}</span><b>${esc(v.treat)}</b></div><div><span>${esc(t("lim"))}</span><b>${esc(v.limit)}</b></div></div>`;
  const shown = o.filter(k => sec(k, r));
  el.innerHTML = top + `<span class="pill gl">${esc(S.isSample ? t("sample") : t("yours"))}</span><button class="btn sm" id="cp">${esc(t("copy"))}</button></div>${head}
  <div class="gl vd v-${tn(v.tone) || "warn"}"><div class="for">${esc(t("you"))} · ${esc(whoText())}</div><div class="main"><div class="lab">${esc(v.label)}</div><div class="sc"><b>${esc(v.score)}</b><span>${esc(t("of10"))}</span></div></div><div class="line">${esc(v.line)}</div>${trio}</div>
  ${r.allergy_alert ? `<div class="gl alert"><h2 class="h2 bad" style="margin-bottom:4px">${esc(t("sAlert"))}</h2>${esc(r.allergy_alert)}</div>` : ""}
  ${logBox()}
  <nav class="jump" aria-label="Sections">${shown.map(k => `<a class="gl" href="#${JMAP[k][0]}">${esc(t(JMAP[k][1]))}</a>`).join("")}</nav>
  <div class="cols">${shown.map(k => sec(k, r)).join("")}</div>${actions()}${r.missing ? `<p class="foot">${esc(r.missing)}</p>` : ""}<p class="foot">${esc(t("foot"))}</p>`;
  bindTop(); bindLog();
  $("cp").onclick = async () => { const nm = meal ? r.dish?.name : (r.product?.brand || "") + " " + (r.product?.name || ""); const txt = `FoodTruth — ${nm}\n${v.label} (${v.score}/10): ${v.line}\n${(r.why || []).map(x => "• " + x).join("\n")}`; try { await navigator.clipboard.writeText(txt); $("cp").textContent = t("copied"); } catch (e) { } };
  el.querySelectorAll(".jump a").forEach(a => a.onclick = e => { e.preventDefault(); document.getElementById(a.getAttribute("href").slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }); });
}
const SRC = { nutrition: "srcNut", ingredients: "srcIng", front: "srcFront", photo: "srcPhoto", calc: "srcCalc" };
const ANS = { yes: ["good", "qYes"], no: ["bad", "qNo"], limited: ["warn", "qLim"] };
function renderQuick(el, top, r) {
  const meal = r.kind === "meal", yes = r.decision === "yes", tone = yes ? "good" : "bad";
  const thumb = S.cur?.thumb ? `<img src="${esc(S.cur.thumb)}" alt="">` : esc(((meal ? r.dish?.name : r.product?.name) || "?").slice(0, 1));
  const head = meal ? `<div class="prod"><div class="pi">${thumb}</div><div><div class="b_">${esc((r.dish?.type || "").toUpperCase())}</div><div class="n">${esc(r.dish?.name)}</div></div></div>`
    : `<div class="prod"><div class="pi">${thumb}</div><div><div class="b_">${esc((r.product?.brand || "").toUpperCase())}</div><div class="n">${esc(r.product?.name)}${r.product?.size ? " · " + esc(r.product.size) : ""}</div><div class="t">${esc(r.product?.type)}</div></div></div>`;
  const canFull = !S.isSample && S.ph[r.kind]?.some(Boolean);
  el.innerHTML = top + `<span class="pill gl">${esc(S.isSample ? t("sample") : t("yours"))}</span><button class="btn sm" id="cp">${esc(t("copy"))}</button></div>${head}
  <div class="gl qd v-${tone}"><div class="for" style="color:var(--mut);font-size:14px">${esc(t("you"))} · ${esc(whoText())}</div><div class="yn">${esc(yes ? t("qYes") : t("qNo"))}</div><div class="dl">${esc(r.decision_label || "")}</div><p class="rs"><b>${esc(t("qReason"))}:</b> ${esc(r.reason)}</p>${r.shifa ? `<span class="shc ${tn(r.shifa.band)}">${esc(t("iShifa"))}: ${esc(Number(r.shifa.score).toLocaleString("en-IN"))}${r.shifa.book ? " · " + esc(t("shBook")) : ""}</span>` : ""}</div>
  ${r.allergy_alert ? `<div class="gl alert"><h2 class="h2 bad" style="margin-bottom:4px">${esc(t("sAlert"))}</h2>${esc(r.allergy_alert)}</div>` : ""}
  ${logBox()}
  <div class="cols">
   ${r.evidence?.length ? `<section class="gl"><h2 class="h2">${esc(t("qEvid"))}</h2>${r.evidence.map(e => `<div class="ev"><b>${esc(e.fact)}</b><span>${esc(e.why)}</span>${SRC[e.source] ? `<span class="src">${esc(t(SRC[e.source]))}</span>` : ""}</div>`).join("")}</section>` : ""}
   ${r.reconsider?.length ? `<section class="gl"><h2 class="h2">${esc(t("qRecon"))}</h2>${r.reconsider.map(c => { const [cl, lb] = ANS[c.answer] || ANS.limited; return `<div class="rc"><b>${esc(c.when)}</b><span class="ans ${cl}">${esc(t(lb))}</span><small>${esc(c.detail)}</small></div>`; }).join("")}</section>` : ""}
  </div>
  ${canFull ? `<button class="btn" id="toFull">${esc(t("qFull"))}</button>` : ""}${actions()}
  ${r.missing ? `<p class="foot">${esc(r.missing)}</p>` : ""}<p class="foot">${esc(t("foot"))}</p>`;
  bindTop(); bindLog();
  $("cp").onclick = async () => { const nm = meal ? r.dish?.name : (r.product?.brand || "") + " " + (r.product?.name || ""); const txt = `FoodTruth — ${nm}\n${yes ? t("qYes") : t("qNo")}: ${r.reason}\n${(r.evidence || []).map(x => "• " + x.fact).join("\n")}\n${t("qRecon")}\n${(r.reconsider || []).map(x => "• " + x.when + ": " + x.detail).join("\n")}`; try { await navigator.clipboard.writeText(txt); $("cp").textContent = t("copied"); } catch (e) { } };
  if ($("toFull")) $("toFull").onclick = () => { S.mode = r.kind; setStyle("full"); analyze(); };
}
function resetScan() {
  S.quotaHit = null;
  ["pack", "meal"].forEach(m => { S.ph[m].forEach(p => p && URL.revokeObjectURL(p.url)); S.ph[m] = []; });
  $("note").value = ""; $("err").textContent = ""; S.report = null; S.cur = null; S.isSample = false;
  renderSlots(); renderGo(); renderReport(); setView("scan");
}
function actions() {
  const again = !S.isSample && S.ph[S.kind]?.some(Boolean);
  return `<div class="acts" style="grid-template-columns:${again ? "repeat(2,minmax(0,1fr))" : "1fr"}"><button class="btn pri big" data-act="another">${esc(t("scanAnother"))}</button>${again ? `<button class="btn big" data-act="again">${esc(t("checkAgain"))}</button>` : ""}</div>`;
}
function bindTop() {
  const b = $("bk"); if (b) b.onclick = resetScan;
  $("report").querySelectorAll("[data-act]").forEach(x => x.onclick = () => { if (x.dataset.act === "another") resetScan(); else { S.mode = S.kind; renderStatic(); analyze(); } });
}
function bindLog() {
  const c = S.cur; if (!c) return;
  const save = async () => { try { await Store.put(c); toast(t("savedOk")); } catch (e) { toast(t("fail")); } renderReport(); };
  if ($("lgToggle")) $("lgToggle").onclick = () => { c.eaten = num(c.eaten) ? 0 : 1; save(); };
  if ($("lgAdd")) {
    let n = num(c.eaten) || 1; const set = d => { n = Math.max(.5, Math.min(20, n + d)); $("lgN").textContent = n; };
    $("lgMinus").onclick = () => set(-.5); $("lgPlus").onclick = () => set(.5);
    $("lgAdd").onclick = () => { c.eaten = n; if (!c.day) c.day = dayKey(Date.now()); save(); };
  }
}

/* ---------- today + week ---------- */
const fmtDay = k => { const d = new Date(k + "T12:00:00"); try { return d.toLocaleDateString(S.lang, { weekday: "short", day: "numeric", month: "short" }); } catch (e) { return k; } };
function renderToday() {
  const T = targets(S.profile), e = eatenOn(S.day), ents = S.records.filter(r => r.day === S.day && num(r.eaten) > 0);
  const left = T.kcal - e.kcal, pc = Math.min(100, e.kcal / T.kcal * 100);
  const bar = (k, v, tg, u, good) => { const p = tg ? v / tg * 100 : 0; return `<div class="bar"><div class="l"><span>${esc(t(k))}</span><span>${esc(r0(v))} / ${esc(tg)}${u}</span></div><div class="trk"><i class="${good ? "good" : p > 100 ? "bad" : p > 80 ? "warn" : "acc"}" style="width:${Math.max(2, Math.min(100, p))}%"></i></div></div>`; };
  const days = [...Array(7)].map((_, i) => dayKey(Date.now() - (6 - i) * 864e5)), wk = days.map(d => eatenOn(d).kcal), mx = Math.max(T.kcal * 1.3, ...wk, 1);
  const wr = S.records.filter(r => days.includes(r.day)), cnt = { good: 0, warn: 0, bad: 0 }; wr.forEach(r => { const k = tn(r.verdict?.tone) || "warn"; cnt[k]++; }); const tot = wr.length || 1;
  const logged = wk.filter(x => x > 0), avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : 0;
  $("v-today").innerHTML = `<div class="rtop" style="margin-bottom:12px"><h1 class="vh">${esc(S.day === dayKey(Date.now()) ? t("tH") : fmtDay(S.day))}</h1><div class="daynav"><button id="dPrev" aria-label="Previous day">‹</button><span>${esc(fmtDay(S.day))}</span><button id="dNext" aria-label="Next day"${S.day === dayKey(Date.now()) ? " disabled" : ""}>›</button></div></div>
  <div class="grid2">
   <section class="gl card"><div class="k" style="color:var(--mut);font-size:14px">${esc(t("kcal"))} · ${esc(t("tEaten"))}</div><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="big">${esc(r0(e.kcal))}</span><span style="color:var(--mut)">/ ${esc(T.kcal)} kcal</span></div>
    <div class="trk" style="height:12px;margin:10px 0"><i class="${left < 0 ? "bad" : "acc"}" style="width:${Math.max(2, pc)}%"></i></div><b class="${left < 0 ? "bad" : "good"}">${esc(Math.abs(r0(left)))} kcal ${esc(left < 0 ? t("tOver") : t("tLeft"))}</b>
    ${bar("protein", e.protein_g, T.protein, " g", 1)}${bar("sugar", e.added_sugar_g, T.sugar, " g")}${bar("sodium", e.sodium_mg, T.sodium, " mg")}${bar("fat", e.fat_g, T.fat, " g")}${T.est ? `<p class="note">${esc(t("tgtNote"))}</p>` : ""}</section>
   <section class="gl card"><h2 class="h2">${esc(t("tLog"))}</h2>${ents.length ? ents.map(r => `<div class="ent">${r.thumb ? `<img src="${esc(r.thumb)}" alt="">` : `<span class="ph">${esc((r.name || "?").slice(0, 1))}</span>`}<div><b>${esc(r.name)}</b><small>${esc(r.kind === "pack" ? r.eaten + " " + t("servings") : t("mMeal"))} · <span class="${tn(r.verdict?.tone)}">${esc(r.verdict?.label)}</span></small></div><div class="r">${esc(r0(num(r.nut?.kcal) * num(r.eaten)))} kcal<br><button class="lnk" data-un="${esc(r.id)}">${esc(t("tRemove"))}</button></div></div>`).join("") : `<p style="color:var(--mut);margin:0">${esc(t("tNone"))}</p>`}</section>
   <section class="gl card"><h2 class="h2">${esc(t("tWeek"))} · ${esc(t("kcal"))}</h2><div class="week"><span class="tl" style="bottom:${T.kcal / mx * 150 + 22}px" aria-hidden="true"></span>${days.map((d, i) => `<div class="c"><i class="${wk[i] ? (wk[i] > T.kcal ? "over" : "") : "z"}" style="height:${Math.max(4, wk[i] / mx * 150)}px" title="${esc(r0(wk[i]))} kcal"></i><span>${esc(fmtDay(d).split(/[ ,]/)[0])}</span></div>`).join("")}</div><p class="note">${esc(t("wAvg"))}: ${esc(r0(avg))} kcal · ${esc(t("wTarget"))} ${esc(T.kcal)} kcal</p></section>
   <section class="gl card"><h2 class="h2">${esc(t("wMix"))}</h2><div class="mix" role="img" aria-label="${cnt.good} ${esc(t("wGood"))}, ${cnt.warn} ${esc(t("wWarn"))}, ${cnt.bad} ${esc(t("wBad"))}"><i style="width:${cnt.good / tot * 100}%;background:var(--good)"></i><i style="width:${cnt.warn / tot * 100}%;background:var(--warn)"></i><i style="width:${cnt.bad / tot * 100}%;background:var(--bad)"></i></div>
    <div class="row" style="border:0"><span class="good">● ${esc(t("wGood"))}</span><b>${cnt.good}</b></div><div class="row"><span class="warn">● ${esc(t("wWarn"))}</span><b>${cnt.warn}</b></div><div class="row"><span class="bad">● ${esc(t("wBad"))}</span><b>${cnt.bad}</b></div></section>
  </div>`;
  $("dPrev").onclick = () => { S.day = dayKey(new Date(S.day + "T12:00:00").getTime() - 864e5); renderToday(); };
  $("dNext").onclick = () => { if (S.day !== dayKey(Date.now())) { S.day = dayKey(new Date(S.day + "T12:00:00").getTime() + 864e5); renderToday(); } };
  $("v-today").querySelectorAll("[data-un]").forEach(b => b.onclick = async () => { const r = S.records.find(x => x.id === b.dataset.un); if (!r) return; r.eaten = 0; try { await Store.put(r); } catch (e) { } renderToday(); });
}

/* ---------- history ---------- */
function renderHistory() {
  const q = S.hq.toLowerCase(), rs = S.records.filter(r => !q || ((r.name || "") + " " + (r.brand || "")).toLowerCase().includes(q));
  $("v-history").innerHTML = `<h1 class="vh">${esc(t("hH"))}</h1><label class="fld" style="margin:12px 0 16px"><span class="hide">${esc(t("hSearch"))}</span><input id="hq" type="search" placeholder="${esc(t("hSearch"))}" value="${esc(S.hq)}"></label>
  ${rs.length ? `<div class="hist">${rs.map(r => `<div style="position:relative"><button class="gl hi_" data-open="${esc(r.id)}">${r.thumb ? `<img src="${esc(r.thumb)}" alt="">` : `<span class="ph">${esc((r.name || "?").slice(0, 1))}</span>`}<span><b>${esc(r.name)}</b><small>${esc(r.brand ? r.brand + " · " : "")}${esc(t(r.kind === "meal" ? "mMeal" : "mPack"))} · ${esc(fmtDay(r.day))}</small></span><span class="vp ${tn(r.verdict?.tone)}">${esc(r.verdict?.score ?? "")} · ${esc(r.verdict?.label)}</span></button></div>`).join("")}</div>`
    : `<div class="gl card"><p style="margin:0;color:var(--mut)">${esc(t("hNone"))}</p></div>`}<p class="note">${esc(t(S.store === "cloud" ? "storeCloud" : "storeLocal"))}</p>`;
  const hq = $("hq"); hq.oninput = () => { S.hq = hq.value; const pos = hq.selectionStart; renderHistory(); const n = $("hq"); n.focus(); n.setSelectionRange(pos, pos); };
  $("v-history").querySelectorAll("[data-open]").forEach(b => b.onclick = () => { const r = S.records.find(x => x.id === b.dataset.open); if (!r) return; S.cur = r; S.report = r.report; S.kind = r.kind; S.isSample = false; renderReport(); setView("report"); if (r.report?._lang && r.report._lang !== S.lang) translateReport(); });
}

/* ---------- AI settings (own key) ---------- */
function aiCard() {
  if (localAI() || !SERVER()) return "";
  const M = S.srv?.models || [], PR = S.srv?.providers || {}, k = S.byok || {}, prov = k.provider || "anthropic";
  return `<section class="gl card full" id="ai" style="grid-column:1/-1"><h2 class="h2">${esc(t("aiH"))}</h2>
  <p style="margin:0 0 8px">${esc(S.srv ? t("freeLeft").replace("{n}", S.srv.remaining).replace("{m}", S.srv.freeDaily) : "")}</p>
  <p class="note" style="margin:0 0 14px">${esc(t("aiP"))}</p>
  <div class="form">
   <label class="fld"><span>${esc(t("aiProv"))}</span><select id="k-prov">${Object.entries(PR).map(([v, l]) => `<option value="${esc(v)}"${v === prov ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
   <label class="fld"><span>${esc(t("aiModel"))}</span><select id="k-model">${M.filter(m => m.provider === prov).map(m => `<option value="${esc(m.id)}"${m.id === k.model ? " selected" : ""}>${esc(m.label)}${m.note ? " · " + esc(m.note) : ""}</option>`).join("")}</select></label>
   <label class="fld full"><span>${esc(t("aiKey"))}</span><input id="k-key" type="password" autocomplete="off" spellcheck="false" placeholder="${esc(k.key ? "••••••••" + k.key.slice(-4) : "")}"></label>
   <label class="full" style="display:flex;gap:10px;align-items:center;min-height:44px"><input id="k-always" type="checkbox" style="width:22px;height:22px"${k.always ? " checked" : ""}><span>${esc(t("aiAlways"))}</span></label>
   <button class="btn pri" id="k-save">${esc(t("save"))}</button><button class="btn" id="k-del"${k.key ? "" : " disabled"}>${esc(t("aiRemove"))}</button>
  </div><p class="note">${esc(t("aiSafe"))}</p></section>`;
}
function bindAiCard() {
  if (!$("k-prov")) return;
  $("k-prov").onchange = () => { const M = (S.srv?.models || []).filter(m => m.provider === $("k-prov").value); $("k-model").innerHTML = M.map(m => `<option value="${esc(m.id)}">${esc(m.label)}${m.note ? " · " + esc(m.note) : ""}</option>`).join(""); };
  $("k-save").onclick = () => {
    const key = $("k-key").value.trim() || S.byok?.key || ""; if (!key) { toast(t("aiNeedKey")); return; }
    const m = (S.srv?.models || []).find(x => x.id === $("k-model").value);
    S.byok = { provider: $("k-prov").value, model: $("k-model").value, label: m?.label || "", key, always: $("k-always").checked };
    ls.set("ft_byok", S.byok); toast(t("savedOk")); renderMe(); renderQuota();
  };
  $("k-del").onclick = () => { S.byok = null; S.byokToday = false; try { localStorage.removeItem("ft_byok"); localStorage.removeItem("ft_byok_day"); } catch (e) { } toast(t("savedOk")); renderMe(); renderQuota(); };
}

/* ---------- me ---------- */
function renderMe() {
  const p = S.profile, T = targets(p);
  const sel = (id, k, opts) => `<label class="fld"><span>${esc(t(k))}</span><select id="${id}">${opts.map(([v, l]) => `<option value="${v}"${p[id.slice(2)] === v ? " selected" : ""}>${esc(t(l))}</option>`).join("")}</select></label>`;
  const chips = k => `<div class="grp full"><div>${esc(t(k === "health" ? "pHealth" : "pAllergy"))}</div><div class="chips">${OPT[k].map(o => `<button class="chip" data-k="${k}" data-o="${o}" aria-pressed="${p[k].includes(o)}">${esc(t(o))}</button>`).join("")}</div></div>`;
  $("v-me").innerHTML = `<h1 class="vh">${esc(t("meH"))}</h1><p class="lead" style="margin-bottom:16px">${esc(t("meS"))}</p><div class="grid2">
  <section class="gl card"><div class="form">
   <label class="fld full"><span>${esc(t("pName"))}</span><input id="p-name" maxlength="40" value="${esc(p.name)}" autocomplete="given-name"></label>
   <label class="fld"><span>${esc(t("pAge"))}</span><input id="p-age" type="number" inputmode="numeric" min="2" max="110" value="${esc(p.age)}"></label>
   ${sel("p-sex", "pSex", [["", "—"], ["m", "sexM"], ["f", "sexF"], ["o", "sexO"]])}
   <label class="fld"><span>${esc(t("pHeight"))}</span><input id="p-height" type="number" inputmode="decimal" min="50" max="250" value="${esc(p.height)}"></label>
   <label class="fld"><span>${esc(t("pWeight"))}</span><input id="p-weight" type="number" inputmode="decimal" min="10" max="300" value="${esc(p.weight)}"></label>
   ${sel("p-act", "pAct", [["l", "actL"], ["m", "actM"], ["h", "actH"]])}
   ${sel("p-goal", "pGoal", [["lose", "gLose"], ["keep", "gKeep"], ["gain", "gGain"], ["health", "gHealth"]])}
   ${sel("p-diet", "pDiet", [["veg", "dVeg"], ["egg", "dEgg"], ["non", "dNon"], ["vegan", "dVegan"], ["jain", "dJain"]])}
   ${sel("p-often", "pOften", [["daily", "oDaily"], ["some", "oSome"]])}
   ${chips("health")}${chips("allergy")}
   <button class="btn pri full" id="pSave">${esc(t("save"))}</button></div><p class="note">${esc(t(S.store === "cloud" ? "storeCloud" : "storeLocal"))}</p></section>
  ${aiCard()}
  <section class="gl card"><h2 class="h2">${esc(t("targets"))}</h2><div class="tg"><div><span>${esc(t("kcal"))}</span><b>${T.kcal}</b></div><div><span>${esc(t("protein"))}</span><b>${T.protein} g</b></div><div><span>${esc(t("sugar"))}</span><b>&lt; ${T.sugar} g</b></div><div><span>${esc(t("sodium"))}</span><b>&lt; ${T.sodium} mg</b></div><div><span>${esc(t("fat"))}</span><b>${T.fat} g</b></div><div><span>${esc(t("fiber"))}</span><b>${T.fiber} g</b></div></div><p class="note">${esc(t(T.kid ? "tgtKid" : "tgtNote"))}</p></section></div>`;
  $("v-me").querySelectorAll(".chip").forEach(b => b.onclick = () => { const k = b.dataset.k, o = b.dataset.o; b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); });
  bindAiCard();
  $("pSave").onclick = async () => {
    const g = id => $(id).value.trim();
    Object.assign(p, { name: g("p-name"), age: g("p-age"), sex: g("p-sex"), height: g("p-height"), weight: g("p-weight"), act: g("p-act"), goal: g("p-goal"), diet: g("p-diet"), often: g("p-often"),
      health: [...$("v-me").querySelectorAll('.chip[data-k=health][aria-pressed=true]')].map(b => b.dataset.o), allergy: [...$("v-me").querySelectorAll('.chip[data-k=allergy][aria-pressed=true]')].map(b => b.dataset.o) });
    try { await Store.saveProfile(); toast(t("savedOk")); } catch (e) { toast(t("fail")); }
    renderMe(); $("whoTxt").textContent = whoText();
  };
}

/* ---------- start ---------- */
function renderAll() { renderReport(); if (S.view === "today") renderToday(); if (S.view === "history") renderHistory(); if (S.view === "me") renderMe(); }
S.ui = FT_TEXT[S.lang] || ls.get("ft_ui_" + S.lang, null) || FT_TEXT.en; applyScript(S.lang);
fillLangs(); $("lang").onchange = e => setLang(e.target.value);
setView("scan"); renderStatic(); renderReport();
(async () => {
  try { S.ai = await window.claude?.use?.("sample"); } catch (e) { S.ai = null; }
  if (!localAI() && SERVER()) { loadTurnstile(); await serverConfig(); }
  await Store.init(); $("whoTxt").textContent = whoText(); renderAll(); renderQuota();
  if (!FT_TEXT[S.lang] && !ls.get("ft_ui_" + S.lang, null)) setLang(S.lang, true);
})();
}
