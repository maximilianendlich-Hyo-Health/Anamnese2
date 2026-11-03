// „PDF speichern“ im Formular: Befunddokumentation im HYO-Look (gleicher Baukasten wie die Langdock-Berichte).
// Wird von build.py in index.html eingesetzt – in der Funktion hyoDokuPdf(p, opt) stehen
// davor die Konstante A (Schrift, Logo) und der Baukasten tools/pdf_lib.js.
// p = Payload wie beim Senden (felder, lesbar, screening), e = Ausgabe von langdock/1_code_eingang.js oder null.

const f = p.felder || {}, les = p.lesbar || [], ein = e || {};
const ART = { ERST: "Erstuntersuchung", VERLAUF: "Zwischenuntersuchung", ABSCHL: "Abschlussuntersuchung" };
const art = ART[f.vo_terminart] || ART.ERST;
const name = f.vo_name || "", geb = f.vo_geburtsdatum || "";
const tag = opt.datum || new Date().toISOString().slice(0, 10);
const txt = Object.fromEntries(les.map(z => [z.id, z.wert]));
const modText = (ein.modulnamen || []).join(" und ") || "Logopädie";
const kurz = `Befunddokumentation · ${name || "ohne Namen"}${geb ? ", geb. " + datumDE(geb) : ""}`;

const d = Doc(kurz); d.newPage();
d.text("Logopädische Befunddokumentation", M, d.y, 20, true, C.tief); d.y -= 18;
d.text(`${art} · ${modText} · Diagnosegruppe ${p.diagnosegruppe || "–"}`, M, d.y, 10, false, C.grau); d.y -= 22;
infoBox(d, [
  [["Patient:in", name || "–"], ["Geburtsdatum", datumDE(geb) || "–"], ["tinana-ID", p.tinana_patient_id || "–"], ["Logopäd:in", p.therapeut || "–"]],
  [["Diagnose (ICD-10)", txt["VO-14"] || "–"], ["Diagnosegruppe", txt["VO-15"] || p.diagnosegruppe || "–"],
   ["Verordnung", [f.vo_menge ? `${f.vo_menge} Einheiten` : "", txt["VO-20"] || ""].filter(Boolean).join(" · ") || "–"], [art, datumDE(tag)]],
], C.mintHell);

const kw = (ein.kennwerte || []).map(k => [k.label, k.wert]);
if (kw.length) {
  const half = Math.ceil(kw.length / 2);
  d.text("Auf einen Blick", M, d.y, 9, true, C.tief); d.y -= 8;
  infoBox(d, [kw.slice(0, half), kw.slice(half)], C.violettHell);
}
const hinweise = [...(ein.warnungen || []), ...((ein.arzt_gruende || []).length ? [`Rückmeldung an Ärzt:in empfohlen: ${ein.arzt_gruende.join("; ")}`] : [])];
if (hinweise.length) { d.heading("Hinweise"); d.bullets(hinweise); }

// Feldtabelle: Bezeichnung links (grau), Wert rechts (fett), feine Trennlinie
const LW = MAXW * 0.4, VX = M + LW + 12, VW = MAXW - LW - 12;
function zeile(label, wert) {
  const ll = wrap(label, 8.6, false, LW), vl = wrap(wert, 9.2, true, VW);
  const h = Math.max(ll.length, vl.length) * 11.6 + 6;
  d.need(h + 2);
  ll.forEach((l, i) => d.text(l, M, d.y - i * 11.6, 8.6, false, C.grau));
  vl.forEach((l, i) => d.text(l, VX, d.y - i * 11.6, 9.2, true, C.text));
  d.y -= h; d.line(M, d.y + 8.5, PW - M, d.y + 8.5, C.mintHell, 0.6);
}
const SKIP = new Set(["VO-01", "VO-02"]);
const abschnitte = [];
for (const z of les) {
  if (SKIP.has(z.id)) continue;
  let a = abschnitte[abschnitte.length - 1];
  if (!a || a.name !== z.abschnitt) abschnitte.push(a = { name: z.abschnitt, zeilen: [] });
  a.zeilen.push(z);
}
for (const a of abschnitte) {
  d.need(70); d.heading(String(a.name).replace(/^\d+\s+/, ""));
  let grp = null;
  for (const z of a.zeilen) {
    if (z.gruppe && z.gruppe !== grp) {
      grp = z.gruppe; d.need(48); d.y -= 2;
      d.text(String(grp).toUpperCase(), M, d.y, 7, true, C.violett); d.y -= 13;
    }
    zeile(z.feld, String(z.wert));
  }
  d.y -= 6;
}
const scr = (p.screening || []).filter(s => s.sc_score || s.sc_ergebnis);
if (scr.length) {
  d.heading("Screening-Ergebnisse");
  for (const s of scr) zeile(s.sc_name || s.sc_instrument || "", [s.sc_score, s.sc_ergebnis].filter(Boolean).join(" · "));
}
d.need(56); d.y -= 16;
d.line(M, d.y + 8, M + 180, d.y + 8, C.mint, 0.8);
d.text(`${p.therapeut || ""}, Logopäd:in · HYO Health`, M, d.y - 4, 9.4, true); d.y -= 16;
d.text(`Dokumentiert am ${datumDE(tag)} mit dem HYO-Untersuchungsformular.`, M, d.y - 2, 8, false, C.grau);

const nach = (name.split(",")[0] || "").trim();
const datei = x => x.replace(/[^\w.\-]/g, "_");
return { name: datei(`Befund_${art}_${p.diagnosegruppe || "HYO"}_${nach || p.tinana_patient_id || "ohne_Name"}_${tag}.pdf`), base64: d.finish(PRAXIS.fuss) };
