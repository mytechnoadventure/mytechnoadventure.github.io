const modal = document.querySelector("dialog");
function explain(title, description) {
  modal.querySelector("strong").textContent = title;
  modal.querySelector("p").textContent = description;
  modal.showModal();
}
modal.onclick = e => { if(e.target === modal) modal.close(); };
let timer;
async function copyText(value, msg) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const field = document.createElement("textarea");
    field.value = value;
    field.style = "position:fixed;top:0;opacity:0";
    document.body.append(field);
    field.select();
    let done = false;
    try {done = document.execCommand("copy");} catch {}
    field.remove();
    if (!done) return explain("Copia manualmente", value);
  }
  clearTimeout(timer);
  const toast = document.querySelector("#toast");
  toast.textContent = msg;
  timer = setTimeout(()=>toast.textContent="",2300);
}
document.querySelector("#copyEmail").onclick = () => copyText(document.querySelector(".email a").textContent, "Indirizzo email copiato");
const events = document.querySelector(".events");
const formatDate = new Intl.DateTimeFormat("it-IT", {weekday:"short",day:"2-digit",month:"short"});
const festivals = document.querySelector(".festivals");
const statusBox = document.querySelector("#calendar-status");
const local = ["127.0.0.1","localhost","[::1]"].includes(location.hostname);
const fromFile = location.protocol === "file:";
function rangeText(start, end, month) {
  const format = d => d.toLocaleDateString("it-IT", {timeZone:"UTC",day:"2-digit",month,year:"numeric"}).replaceAll(".","");
  if (+start === +end) return format(start);
  const sameMonth = start.toISOString().slice(0,7) === end.toISOString().slice(0,7);
  return (sameMonth ? start.toISOString().slice(8,10) : format(start)) + "–" + format(end);
}
function renderFestivals(data) {
  const cards = data.map(e => {
    const card = document.createElement(e.link ? "a" : "button");
    card.className = "festival";
    card.append(document.querySelector("#festival-card").content.cloneNode(true));
    if (e.link) {
      card.href = e.link;
      card.target = "_blank";
      card.rel = "noopener noreferrer";
    } else {
      card.type = "button";
      card.querySelector(".fest-action").firstChild.textContent = "Dettagli";
      card.setAttribute("aria-haspopup","dialog");
      card.onclick = () => explain(e.name, rangeText(e.start,e.end,"long")+" · "+e.venue+", "+e.city+". Il link per i biglietti sarà disponibile qui.");
    }
    const img = card.querySelector("img");
    const kappa = /^Kappa\s+FuturFestival\b/i.test(e.name);
    const humming = /^Hummingfields\b/i.test(e.name);
    img.className = kappa ? "kappa" : humming ? "humming" : "";
    img.referrerPolicy = "no-referrer";
    function showBrand() {
      img.onerror = () => img.replaceWith("mta.");
      img.className = "";
      img.src = "assets/mta_watermark_light.png";
    }
    img.onerror = showBrand;
    if (e.image) img.src = e.image;
    else showBrand();
    card.querySelector(".date").textContent = rangeText(e.start,e.end,"short");
    const [first,...rest] = e.name.split(" ");
    const name = card.querySelector(".fest-name");
    name.append(first);
    if (rest.length) name.append(" ", document.createElement("br"), rest.join(" "));
    card.querySelector(".place span").textContent = e.city;
    return card;
  });
  festivals.replaceChildren(...cards);
  document.querySelector("#festival").hidden = festivals.hidden = !cards.length;
  festivals.removeAttribute("aria-busy");
}
const template = document.querySelector("#ticket").content.firstElementChild;
function showLoading() {
  document.querySelector("#festival").hidden = festivals.hidden = false;
  events.setAttribute("aria-busy","true");
  events.setAttribute("aria-label","Caricamento eventi");
  festivals.setAttribute("aria-busy","true");
  festivals.replaceChildren(...Array.from({length:2}, () => {
    const card = document.createElement("div");
    card.className = "festival skeleton";
    card.setAttribute("aria-hidden","true");
    card.append(document.querySelector("#festival-card").content.cloneNode(true));
    card.querySelector(".fest-logo").replaceChildren();
    card.querySelector(".date").textContent = "\u00a0";
    return card;
  }));
  const placeholders = Array.from({length:3}, () => {
    const shell = template.cloneNode(true);
    shell.classList.add("skeleton");
    shell.setAttribute("aria-hidden","true");
    shell.setAttribute("inert","");
    shell.querySelectorAll("a").forEach(a => a.removeAttribute("href"));
    shell.querySelectorAll(".date,.name,.place,.promo").forEach(el => el.textContent = "\u00a0");
    shell.querySelector(".photo").replaceChildren();
    return shell;
  });
  events.replaceChildren(...placeholders);
}
function finishLoading(...content) {
  events.replaceChildren(...content);
  events.removeAttribute("aria-label");
  events.setAttribute("aria-busy","false");
}
function showError(message) {
  if (previous === null) {
    renderFestivals([]);
    finishLoading();
  }
  const retry = document.createElement("button");
  retry.className = "social";
  retry.textContent = "Riprova";
  retry.onclick = () => loadEvents();
  statusBox.hidden = false;
  statusBox.replaceChildren(message, retry);
}
function renderEvents(data) {
  if (!Array.isArray(data)) return showError();
  if (!data.length) return finishLoading("Nuove date in arrivo.");
  const items = document.createDocumentFragment();
  for (const [index,e] of data.entries()) {
    const ticket = template.cloneNode(true);
    ticket.style.setProperty("--order",Math.min(index,4));
    const date = ticket.querySelector("time");
    date.dateTime = e.data + (e.ora ? "T"+e.ora : "");
    date.textContent = formatDate.format(new Date(e.data+"T12:00:00")).replaceAll(".","");
    if (e.ora) date.textContent += " · " + e.ora;
    ticket.querySelector(".name").textContent = e.artista;
    ticket.querySelector(".place span").textContent = e.locale;
    const picture = ticket.querySelector("img");
    if (e.foto) {
      picture.onload = () => picture.classList.add("loaded");
      picture.onerror = () => picture.remove();
      picture.src = e.foto;
    } else picture.remove();
    const promo = ticket.querySelector(".promo");
    if (e.scontoInDM === true) {
      promo.setAttribute("aria-label","Chiedi il codice sconto per "+e.artista+" in DM su Instagram");
    } else if (e.scontoInDM === false) {
      promo.outerHTML = '<span class="no-code">Nessuno sconto</span>';
    } else {
      promo.remove();
    }
    const link = ticket.querySelector(".stub");
    link.setAttribute("aria-label","Biglietti per "+e.artista);
    if (/^https:\/\//i.test(e.biglietti)) link.href = e.biglietti;
    else {
      link.setAttribute("role","button");
      link.lastChild.textContent = "Info";
      link.setAttribute("aria-label","Informazioni sui biglietti per "+e.artista);
      link.tabIndex = 0;
      link.onclick = () => explain(e.artista,"Il link per i biglietti non è ancora disponibile.");
      link.onkeydown = ev => { if (["Enter"," "].includes(ev.key)) {ev.preventDefault();link.click();} };
    }
    items.append(ticket);
  }
  finishLoading(items);
}

let previous = null;
let loading = false;
let renderedDay = "";
const romeDate = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit"
});

function todayInRome() {
  const parts = Object.fromEntries(romeDate.formatToParts(new Date()).map(p => [p.type, p.value]));
  return parts.year + "-" + parts.month + "-" + parts.day;
}

function renderCalendar(fest, clubs, today) {
  // Le date ISO si confrontano in ordine cronologico. L'ultimo giorno è incluso.
  renderFestivals(fest.filter(e => e.end.toISOString().slice(0,10) >= today));
  renderEvents(clubs.filter(e => e.data >= today));
  renderedDay = today;
}

function checkDay() {
  if (previous === null || document.hidden) return;
  const today = todayInRome();
  if (today !== renderedDay) {
    const {festivals:fest, clubs} = leggiCalendario(previous);
    renderCalendar(fest, clubs, today);
  }
}

// La mezzanotte italiana cade sempre allo scoccare di un'ora UTC, anche con l'ora legale.
function scheduleDayCheck() {
  const hour = 60 * 60 * 1000;
  setTimeout(() => {
    checkDay();
    scheduleDayCheck();
  }, hour - Date.now() % hour);
}
scheduleDayCheck();
document.addEventListener("visibilitychange", checkDay);
window.addEventListener("pageshow", checkDay);

function updateCalendar(text) {
  const {festivals:fest, clubs, warnings} = leggiCalendario(text);
  if (warnings.length && !fest.length && !clubs.length) throw Error(warnings[0]);
  const today = todayInRome();
  if (text !== previous || today !== renderedDay) {
    renderCalendar(fest, clubs, today);
    previous = text;
  }
  statusBox.textContent = local || fromFile ? warnings.join(" ") : "";
  statusBox.hidden = !statusBox.textContent;
}

async function loadEvents() {
  if (loading) return;
  loading = true;
  if (previous === null) showLoading();
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(),12000);
  try {
    const response = await fetch("./eventi.md",{cache:"no-store",signal:controller.signal});
    if (!response.ok) throw Error("eventi.md non disponibile (" + response.status + ").");
    const text = await response.text();
    if (text !== previous || !statusBox.hidden) updateCalendar(text);
  } catch (error) {
    if (previous === null || local) showError(local ? error.message : "Calendario non disponibile.");
  } finally {
    clearTimeout(deadline);
    loading = false;
  }
}

if (fromFile) {
  // Con file:// il browser richiede la selezione esplicita del file locale.
  renderFestivals([]);
  finishLoading();
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".md,text/markdown";
  picker.setAttribute("aria-label","Seleziona eventi.md");
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    try { updateCalendar(await file.text()); }
    catch (error) {statusBox.hidden = false;statusBox.textContent = error.message;}
    picker.value = "";
  };
  const row = document.createElement("div");
  row.className = "local-picker";
  row.append("Anteprima locale · Seleziona eventi.md oppure apri il sito da localhost.",picker);
  statusBox.before(row);
} else {
  loadEvents();
  const refresh = () => { if (!document.hidden) loadEvents(); };
  document.addEventListener("visibilitychange",refresh);
  window.addEventListener("pageshow",e=>{ if(e.persisted) refresh(); });
  if (local) setInterval(refresh,2000);
}
