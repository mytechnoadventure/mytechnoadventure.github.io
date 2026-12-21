// Legge solo le intestazioni e gli elenchi usati da eventi.md.
// Nessun contenuto del Markdown viene interpretato come HTML.
function leggiCalendario(markdown) {
  const campi = {
    "Festival": ["Data", "Fine", "Città", "Luogo", "Logo", "Biglietti"],
    "Serate in club": ["Data", "Ora", "Locale", "Foto", "Sconto in DM", "Biglietti"]
  };
  const festivals = [], clubs = [], warnings = [];
  let section, item;

  function linkHttps(value) {
    if (!/^https:\/\/[^\s\\]+$/i.test(value)) return false;
    try {
      const url = new URL(value);
      return !url.username && !url.password;
    } catch { return false; }
  }

  function verificaData(value) {
    const d = new Date(value + "T12:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || isNaN(d) || d.toISOString().slice(0,10) !== value)
      throw Error("Usa una data valida in formato AAAA-MM-GG.");
    return d;
  }

  function addItem({name, fields:f, error}) {
    if (error) throw Error(error);
    for (const key of campi[section]) {
      if (!f[key] && !["Fine","Foto","Biglietti","Ora"].includes(key)) throw Error("Manca il campo " + key + ".");
    }
    const start = verificaData(f.Data);
    const end = f.Fine ? verificaData(f.Fine) : start;
    if (end < start) throw Error("La fine precede l’inizio.");
    const link = f.Biglietti === "-" ? "" : (f.Biglietti || "");
    if (link && !linkHttps(link)) throw Error("Inserisci un link HTTPS completo o un trattino.");
    if (section === "Festival") {
      let image = f.Logo;
      if (/^[^/\\:]+\.(jpg|jpeg|png|svg|webp|avif)$/i.test(image)) {
        image = "assets/" + encodeURIComponent(image);
      } else if (!linkHttps(image)) {
        warnings.push(name + " — per il logo usa un link HTTPS o un nome di file locale.");
        image = "";
      }
      festivals.push({name, start, end, city:f["Città"], venue:f.Luogo, image, link});
    } else {
      const image = f.Foto || "";
      if (image && (!linkHttps(image) || new URL(image).origin !== "https://images.xceed.me"))
        throw Error("Per la foto usa un link HTTPS di images.xceed.me o ometti la riga.");
      const promo = f["Sconto in DM"].toLowerCase();
      if (!["sì","si","no","-"].includes(promo)) throw Error("Per lo sconto usa sì, no o un trattino.");
      if (f.Ora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.Ora)) throw Error("Usa un orario in formato HH:MM.");
      clubs.push({artista:name, data:f.Data, ora:f.Ora, locale:f.Locale, foto:image,
        scontoInDM:promo === "-" ? null : promo !== "no", biglietti:link});
    }
  }

  function finish() {
    if (!item) return;
    try { addItem(item); }
    catch (err) { warnings.push("Riga " + item.line + " (" + item.name + "). " + err.message); }
    item = null;
  }

  let found = false;
  for (const [i,raw] of markdown.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      finish();
      const heading = line.slice(3).trim();
      section = Object.hasOwn(campi,heading) ? heading : null;
      if (section) found = true;
      else warnings.push("Sezione non riconosciuta alla riga " + (i+1) + ".");
    } else if (line.startsWith("### ") && section) {
      finish();
      item = {name:line.slice(4).trim(), line:i+1, fields:Object.create(null)};
    } else if (section) {
      const m = line.match(/^- ([^:]+):\s*(.*)$/);
      if (!item) warnings.push("Manca il titolo della scheda alla riga " + (i+1) + ".");
      else if (!m || !campi[section].includes(m[1]) || m[1] in item.fields)
        item.error = "Campo non valido o duplicato alla riga " + (i+1) + ".";
      else item.fields[m[1]] = m[2];
    }
  }
  finish();
  if (!found) throw Error("Controlla le sezioni di eventi.md.");
  return {festivals, clubs, warnings};
}
