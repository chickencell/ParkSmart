// ParkSmart - final implementation
// Screens: Campus Map (+ lot preview card) -> Find a Building -> Best Lots -> Lot Info

const params = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);

// ---------- App state ----------
const state = {
  dest: null,              // building the student is going to
  permit: "Any permit",    // permit filter
  previewLot: null,        // lot shown in the map preview card
  infoLot: null,           // lot shown on Lot Info
  tick: 0,                 // bumps every refresh so numbers drift a little
  updatedAt: new Date(),
  hourOverride: params.has("hour") ? Number(params.get("hour")) % 24 : null,
  event: params.get("event") === "arena",
};

// ---------- Small storage helper (falls back to memory if storage is blocked) ----------
const memoryStore = {};
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return key in memoryStore ? memoryStore[key] : fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { memoryStore[key] = value; }
  },
};

// ---------- Simulated availability ----------
function currentHour() {
  return state.hourOverride !== null ? state.hourOverride : new Date().getHours();
}

// Small repeatable wobble (-0.03 .. +0.03) so numbers change a little at each refresh
function jitter(lot) {
  const x = Math.sin((lot.id.charCodeAt(0) * 97 + state.tick * 13) * 12.9898) * 43758.5453;
  return ((x - Math.floor(x)) - 0.5) * 0.06;
}

function openSpots(lot) {
  if (state.event && EVENT_FULL_LOTS.includes(lot.id)) return 0;
  const base = HOURLY_FULLNESS[currentHour()] * LOT_BUSYNESS[lot.id];
  const fullness = Math.min(1, Math.max(0, base + (base >= 1 ? 0 : jitter(lot))));
  return Math.round(lot.capacity * (1 - fullness));
}

const SHAPES = { open: "&#9679;", almost: "&#9650;", full: "&#9632;" };
const COLORS = { open: "#3fae55", almost: "#f2c200", full: "#d9534f" };

function status(lot) {
  const open = openSpots(lot);
  let css = "open", label = "Open";
  if (open === 0) { css = "full"; label = "Full"; }
  else if (open / lot.capacity < 0.25) { css = "almost"; label = "Almost full"; }
  return { css, label, open, color: COLORS[css], shape: SHAPES[css] };
}

function badgeHTML(st) {
  return `<span class="badge ${st.css}">${st.shape} ${st.label}</span>`;
}

function barHTML(lot, st) {
  return `<div class="bar" aria-hidden="true"><div style="width:${st.open / lot.capacity * 100}%;background:${st.color}"></div></div>`;
}

function allowed(lot) {
  return state.permit === "Any permit" || lot.permits.includes(state.permit);
}

// ---------- Walking time ----------
function distance(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// About 80 meters per minute walking; at least 1 minute
function walkMinutes(a, b) {
  return Math.max(1, Math.round(distance(a, b) / 80));
}

function closestBuilding(lot) {
  return [...BUILDINGS].sort((a, b) => distance(lot, a) - distance(lot, b))[0];
}

// ---------- Recommendations ----------
// Lots the student can use that have space, ranked by walk time.
// Lots with only a few spots left drop below lots with room, because they may fill first.
function recommend(building) {
  const usable = LOTS.filter(l => allowed(l) && openSpots(l) > 0);
  usable.sort((a, b) => {
    const lowA = openSpots(a) < LOW_SPOTS, lowB = openSpots(b) < LOW_SPOTS;
    if (lowA !== lowB) return lowA ? 1 : -1;
    return walkMinutes(a, building) - walkMinutes(b, building) || openSpots(b) - openSpots(a);
  });
  return usable;
}

function listNames(names) {
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

// ---------- Screen navigation ----------
const navStack = [];

function activeScreen() { return document.querySelector(".screen.active").id; }

function setScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
  log("screen", "→ " + $(id).dataset.name);
  if (id === "screen-map") { map.invalidateSize(); drawMarkers(); }
}

function show(id) {
  const current = activeScreen();
  if (current !== id) navStack.push(current);
  setScreen(id);
}

function goBack() {
  setScreen(navStack.pop() || "screen-map");
}

function goHome() {
  navStack.length = 0;
  setScreen("screen-map");
}

document.querySelectorAll(".back").forEach(btn => btn.addEventListener("click", goBack));

// ---------- Screen 1: Campus Map ----------
const map = L.map("map", { zoomControl: true }).setView(CAMPUS_CENTER, START_ZOOM);

// Esri's free World Street Map tiles (no API key, and they load from a double-clicked file)
L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
  maxZoom: 19,
  attribution: "Tiles &copy; Esri &mdash; Sources: Esri, HERE, Garmin, USGS, OpenStreetMap contributors"
}).on("tileerror", () => { $("tile-note").hidden = false; })
  .on("tileload", () => { $("tile-note").hidden = true; })
  .addTo(map);

const buildingLayer = L.layerGroup().addTo(map);
const lotLayer = L.layerGroup().addTo(map);

function drawBuildings() {
  buildingLayer.clearLayers();
  BUILDINGS.forEach(b => {
    const isDest = state.dest === b;
    const icon = L.divIcon({
      className: "",
      html: `<div class="bldg-label${isDest ? " dest" : ""}" data-log="Building label: ${b.name}">${isDest ? "&#9733; " : ""}${b.name}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 10],
    });
    // Tapping a building on the map is a shortcut for picking it in Find a Building
    L.marker([b.lat, b.lng], { icon, title: "Find parking near " + b.name, zIndexOffset: isDest ? 500 : -500 })
      .on("click", () => selectBuilding(b))
      .addTo(buildingLayer);
  });
}

function drawMarkers() {
  lotLayer.clearLayers();
  LOTS.forEach(lot => {
    const st = status(lot);
    const cls = ["lot-marker", st.css];
    if (!allowed(lot)) cls.push("noperm");
    if (state.previewLot === lot) cls.push("selected");
    const text = st.open === 0 ? "FULL" : st.open;
    const icon = L.divIcon({
      className: "",
      html: `<div class="${cls.join(" ")}" data-log="Lot marker ${lot.id}"><span class="s">${st.shape}</span>${lot.id} ${text}</div>`,
      iconSize: [70, 28],
      iconAnchor: [35, 14],
    });
    L.marker([lot.lat, lot.lng], { icon, title: `${lot.name}: ${st.label}, ${st.open} open` })
      .on("click", () => openPreview(lot))
      .addTo(lotLayer);
  });
  drawBuildings();
}

map.on("click", () => closePreview());

function fitCampus() {
  map.fitBounds([...LOTS, ...BUILDINGS].map(p => [p.lat, p.lng]), { padding: [30, 30] });
}

// Lot preview card
function openPreview(lot) {
  state.previewLot = lot;
  renderPreview();
  $("preview").hidden = false;
  drawMarkers();
}

function renderPreview() {
  const lot = state.previewLot;
  if (!lot) return;
  const st = status(lot);
  $("pv-name").textContent = lot.name;
  $("pv-badge").outerHTML = `<span id="pv-badge" class="badge ${st.css}">${st.shape} ${st.label}</span>`;
  $("pv-count").textContent = st.open;
  $("pv-cap").textContent = lot.capacity;
  $("pv-bar").style.width = (st.open / lot.capacity * 100) + "%";
  $("pv-bar").style.background = st.color;
  const to = state.dest || closestBuilding(lot);
  const walk = `${walkMinutes(lot, to)} min walk to ${to.name}`;
  const permit = allowed(lot)
    ? lot.permits.join(" or ") + " permit"
    : `<span class="warn">Needs a ${lot.permits.join(" or ")} permit</span>`;
  $("pv-meta").innerHTML = `${permit} &middot; ${walk}`;
}

function closePreview() {
  if (!state.previewLot) return;
  state.previewLot = null;
  $("preview").hidden = true;
  drawMarkers();
}

$("preview-close").addEventListener("click", closePreview);
$("pv-details").addEventListener("click", () => showLotInfo(state.previewLot));

$("search-bar").addEventListener("click", () => {
  closePreview();
  const input = $("search-input");
  input.value = "";
  renderBuildings("");
  show("screen-search");
  input.focus();
});

// Destination chip
function renderDestChip() {
  $("dest-chip").hidden = !state.dest;
  $("dest-name").textContent = state.dest ? state.dest.name : "";
}

$("dest-clear").addEventListener("click", () => {
  state.dest = null;
  renderDestChip();
  drawMarkers();
  renderPreview();
});

// Permit filter
PERMITS.forEach(p => {
  const o = document.createElement("option");
  o.value = p;
  o.textContent = p === "Any permit" ? "Permit: Any" : "Permit: " + p;
  $("permit-select").appendChild(o);
});

function setPermit(p) {
  state.permit = p;
  $("permit-select").value = p;
  store.set("ps_permit", p);
}

$("permit-select").addEventListener("change", e => {
  setPermit(e.target.value);
  log("change", "Permit set to " + e.target.value);
  drawMarkers();
  renderPreview();
});

// ---------- Screen 2: Find a Building ----------
function buildingItem(b) {
  const li = document.createElement("li");
  li.tabIndex = 0;
  li.dataset.log = "Building: " + b.name;
  li.innerHTML = `<span>${b.name}</span>`;
  li.addEventListener("click", () => selectBuilding(b));
  li.addEventListener("keydown", e => { if (e.key === "Enter") selectBuilding(b); });
  return li;
}

function renderBuildings(query) {
  const q = query.trim().toLowerCase();
  const list = $("building-list");
  list.innerHTML = "";
  BUILDINGS.filter(b => b.name.toLowerCase().includes(q)).forEach(b => list.appendChild(buildingItem(b)));
  if (!list.children.length) list.innerHTML = '<li class="empty">No buildings match. Try a shorter name.</li>';

  // Recent buildings (only when the search box is empty)
  const recent = store.get("ps_recent", []).map(n => BUILDINGS.find(b => b.name === n)).filter(Boolean);
  $("recent-wrap").hidden = q !== "" || !recent.length;
  const rl = $("recent-list");
  rl.innerHTML = "";
  recent.forEach(b => {
    const li = buildingItem(b);
    li.dataset.log = "Recent: " + b.name;
    li.insertAdjacentHTML("beforeend", '<span class="sub">recent</span>');
    rl.appendChild(li);
  });
}

let typeTimer;
$("search-input").addEventListener("input", e => {
  renderBuildings(e.target.value);
  clearTimeout(typeTimer);
  typeTimer = setTimeout(() => log("type", `Typed "${e.target.value}"`), 700);
});

function addRecent(b) {
  const names = store.get("ps_recent", []).filter(n => n !== b.name);
  names.unshift(b.name);
  store.set("ps_recent", names.slice(0, 3));
}

function selectBuilding(b) {
  state.dest = b;
  addRecent(b);
  renderDestChip();
  closePreview();
  renderBestLots();
  show("screen-lots");
}

// ---------- Screen 3: Best Lots ----------
function renderBestLots() {
  const b = state.dest;
  if (!b) return;
  $("lots-title").textContent = "Parking near " + b.name;

  const ranked = recommend(b);
  const top = ranked.slice(0, 3);
  const nearLots = LOTS.filter(l => allowed(l) && walkMinutes(l, b) <= NEAR_MINUTES);
  const nearOpen = nearLots.filter(l => openSpots(l) > 0);
  const banner = $("full-banner");

  if (!ranked.length) {
    banner.hidden = false;
    banner.innerHTML = state.permit === "Any permit"
      ? "<b>Every lot is full right now.</b>Try again in a few minutes."
      : `<b>No lot for your ${state.permit} permit has space.</b>Change the permit filter on the map to see other lots.`;
  } else if (!nearOpen.length && nearLots.length) {
    const best = ranked[0];
    banner.hidden = false;
    banner.innerHTML = `<b>All lots near the ${b.name} are full.</b>` +
      `${listNames(nearLots.map(l => l.name))} ${nearLots.length > 1 ? "have" : "has"} no open spots. ` +
      `The closest lot with space is <b style="display:inline">${best.name}</b>, a ${walkMinutes(best, b)}-minute walk.`;
  } else {
    banner.hidden = true;
  }

  $("lots-hint").hidden = !top.length;
  const cards = $("lot-cards");
  cards.innerHTML = "";
  top.forEach((lot, i) => {
    const st = status(lot);
    const card = document.createElement("div");
    card.className = "card tap" + (i === 0 ? " best" : "");
    card.tabIndex = 0;
    card.dataset.log = "Lot card " + lot.id;
    card.innerHTML = `
      ${i === 0 ? '<div class="pick">Best pick</div>' : ""}
      <h2>${i + 1}. ${lot.name} ${badgeHTML(st)}</h2>
      <p><b>${st.open}</b> of ${lot.capacity} spots open</p>
      ${barHTML(lot, st)}
      <div class="row"><span>${walkMinutes(lot, b)} min walk</span><span class="muted">${lot.permits.join(" / ")}</span></div>
      ${st.open < LOW_SPOTS ? '<p class="warn">Only a few spots left. It may fill before you arrive.</p>' : ""}`;
    card.addEventListener("click", () => showLotInfo(lot));
    card.addEventListener("keydown", e => { if (e.key === "Enter") showLotInfo(lot); });
    cards.appendChild(card);
  });

  const foot = [];
  const fullNames = LOTS.filter(l => allowed(l) && openSpots(l) === 0).map(l => l.name);
  if (fullNames.length && banner.hidden) foot.push(`Full lots are not shown (${listNames(fullNames)}).`);
  if (state.permit !== "Any permit") foot.push(`Showing lots for a ${state.permit} permit.`);
  $("lots-foot").textContent = foot.join(" ");
  $("lots-foot").hidden = !foot.length;
}

$("lots-map").addEventListener("click", () => {
  goHome();
  const top = recommend(state.dest).slice(0, 3);
  map.fitBounds([state.dest, ...top].map(p => [p.lat, p.lng]), { padding: [50, 50], maxZoom: 18 });
});

// ---------- Screen 4: Lot Info ----------
function showLotInfo(lot) {
  state.infoLot = lot;
  renderLotInfo();
  show("screen-info");
}

function renderLotInfo() {
  const lot = state.infoLot;
  if (!lot) return;
  const st = status(lot);
  $("info-title").textContent = lot.name;
  $("info-dest").hidden = !state.dest;
  if (state.dest) $("info-dest").innerHTML = `Going to <b>${state.dest.name}</b> &middot; ${walkMinutes(lot, state.dest)} min walk`;
  $("info-status").outerHTML = `<span id="info-status" class="badge ${st.css}">${st.shape} ${st.label}</span>`;
  $("info-count").textContent = `${st.open} / ${lot.capacity}`;
  $("info-bar").style.width = (st.open / lot.capacity * 100) + "%";
  $("info-bar").style.background = st.color;
  $("info-permit").innerHTML = lot.permits.join(" or ") +
    (allowed(lot) ? "" : `<br><span class="warn">Your ${state.permit} permit can't park here</span>`);

  // Walk times to the two closest buildings, plus the destination if it isn't one of them
  const nearby = [...BUILDINGS].sort((a, b) => distance(lot, a) - distance(lot, b)).slice(0, 2);
  if (state.dest && !nearby.includes(state.dest)) nearby.unshift(state.dest);
  $("info-walk").innerHTML = nearby
    .map(b => `${b === state.dest ? "<b>" : ""}${b.name}: ${walkMinutes(lot, b)} min${b === state.dest ? "</b>" : ""}`)
    .join("<br>");

  // Hand off to the phone's maps app (Google Maps link works on Android, iPhone and desktop)
  $("info-directions").href = `https://www.google.com/maps/dir/?api=1&destination=${lot.lat},${lot.lng}&travelmode=driving`;
}

$("info-home").addEventListener("click", goHome);

// ---------- Live refresh ("Updated x min ago") ----------
function renderUpdated() {
  const mins = Math.floor((Date.now() - state.updatedAt) / 60000);
  const text = mins < 1 ? "Updated just now" : `Updated ${mins} min ago`;
  document.querySelectorAll(".updated").forEach(el => (el.textContent = text));
}

function refresh() {
  state.tick++;
  state.updatedAt = new Date();
  drawMarkers();
  renderPreview();
  if (activeScreen() === "screen-lots") renderBestLots();
  if (activeScreen() === "screen-info") renderLotInfo();
  renderUpdated();
}

setInterval(refresh, 60000);       // new simulated numbers every minute
setInterval(renderUpdated, 15000);

function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $("toast").classList.remove("on"), 2600);
}

// ---------- Usability test support (?test=1) ----------
// Records every tap with a timestamp, and flags taps on things that aren't controls.
const testLog = [];
let testStart = Date.now();
let participant = 1;

function log(kind, label) {
  const s = Math.round((Date.now() - testStart) / 1000);
  const t = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  testLog.push({ t, kind, label });
  if (!$("facilitator").hidden) {
    const li = document.createElement("li");
    li.textContent = `${t}  ${label}`;
    if (kind === "dead") li.className = "dead";
    $("fac-log").appendChild(li);
    $("fac-log").scrollTop = $("fac-log").scrollHeight;
    $("fac-count").textContent = `(P${participant}, ${testLog.length})`;
  }
}

document.addEventListener("click", e => {
  if (e.target.closest("#facilitator")) return;
  const el = e.target.closest("[data-log], button, a, select, input, li, .card.tap");
  if (el) {
    log("tap", "Tap: " + (el.dataset.log || el.getAttribute("aria-label") || el.textContent.trim().slice(0, 30)));
  } else if (e.target.closest("#map")) {
    log("tap", "Tap: empty map area");
  } else {
    const what = e.target.textContent.trim().replace(/\s+/g, " ").slice(0, 35) || e.target.className || e.target.tagName;
    log("dead", `NOT CLICKABLE: "${what}" on ${$(activeScreen()).dataset.name}`);
  }
}, true);

function initFacilitator() {
  if (params.get("test") !== "1") return;
  $("facilitator").hidden = false;
  if (window.innerWidth < 800) $("facilitator").classList.add("collapsed"); // start folded on phones
  const hourSel = $("fac-hour");
  hourSel.innerHTML = '<option value="">Real time (now)</option>' +
    Array.from({ length: 24 }, (_, h) => `<option value="${h}">${(h % 12) || 12}:00 ${h < 12 ? "AM" : "PM"}</option>`).join("");
  hourSel.value = state.hourOverride === null ? "" : state.hourOverride;
  $("fac-event").checked = state.event;

  hourSel.addEventListener("change", () => {
    state.hourOverride = hourSel.value === "" ? null : Number(hourSel.value);
    refresh();
  });
  $("fac-event").addEventListener("change", e => { state.event = e.target.checked; refresh(); });
  $("fac-toggle").addEventListener("click", () => $("facilitator").classList.toggle("collapsed"));

  $("fac-download").addEventListener("click", () => {
    const text = [`ParkSmart usability test log - participant P${participant}`, `Started ${new Date(testStart).toLocaleString()}`, ""]
      .concat(testLog.map(r => `${r.t}  ${r.label}`)).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = `parksmart-test-log-P${participant}.txt`;
    a.click();
  });

  $("fac-reset").addEventListener("click", () => {
    participant++;
    testLog.length = 0;
    $("fac-log").innerHTML = "";
    testStart = Date.now();
    store.set("ps_recent", []);
    setPermit("Any permit");
    state.dest = null;
    renderDestChip();
    closePreview();
    goHome();
    fitCampus();
    log("screen", `New participant P${participant}`);
  });
}

// ---------- Start ----------
setPermit(store.get("ps_permit", "Any permit"));
initFacilitator();
renderDestChip();
drawMarkers();
fitCampus();
renderUpdated();
log("screen", "App opened on Campus Map");
