// Langdock-Workflow „Ersttermin“ – Code-Knoten „pdf“ (Sprache: JavaScript)
// Erzeugt den Erst-, Zwischen- bzw. Abschlussbericht (alle Module) im HYO-Branding (Quicksand, Logo, HYO-Violett/Mint) und, falls
// erforderlich, die Arztrückmeldung als Brief. Keine externen Bibliotheken.
// GENERIERT mit tools/build_pdf_node.py – Logik in tools/pdf_node_template.js ändern.

const A = /*__ASSETS__*/null;
/*__PDF_LIB__*/
const e = eingang.output;
const t = (typeof tinana_lesen !== "undefined" && tinana_lesen.output) || { stammdaten: {}, verordnung: {}, abgleich: [] };
let b = befund.output.structured;
if (typeof b === "string") b = JSON.parse(b);

// ---------- Werte aufbereiten ----------
const s = t.stammdaten || {}, vo = t.verordnung || {};
const verlauf = e.terminart === "VERLAUF" || e.terminart === "ABSCHL";
const art = e.terminart === "ABSCHL" ? "Abschlussbericht" : verlauf ? "Zwischenbericht" : "Erstbericht";
const fees = !!(e.fees && e.fees.durchgefuehrt);
const patientName = s.name || `tinana-ID ${e.patient_id}`;
const kurz = `${art} · ${patientName}${s.geburtsdatum ? ", geb. " + datumDE(s.geburtsdatum) : ""}`;
const datei = x => x.replace(/[^\w.\-]/g, "_");
const modText = (e.modulnamen || []).join(" und ") || "Logopädie";

// ---------- Erst- bzw. Zwischenbericht ----------
const d = Doc(kurz); d.newPage();
d.text(`Logopädischer ${art}`, M, d.y, 20, true, C.tief); d.y -= 18;
d.text(`${modText} · Diagnosegruppe ${e.diagnosegruppe || vo.diagnosegruppe || "–"}${fees ? " · mit FEES" : ""}`, M, d.y, 10, false, C.grau); d.y -= 22;
infoBox(d, [
  [["Patient:in", s.name || "–"], ["Geburtsdatum", datumDE(s.geburtsdatum) || "–"], ["Krankenkasse", s.krankenkasse || "–"], ["tinana-ID", e.patient_id]],
  [["Verordnung von", vo.arzt || "–"], ["Ausgestellt am · ICD-10", `${datumDE(vo.ausgestellt_am) || "–"} · ${(vo.icd10 || []).join(", ") || "–"}`], [e.terminart === "ABSCHL" ? "Abschlussuntersuchung" : verlauf ? "Zwischenuntersuchung" : "Erstuntersuchung", datumDE(e.datum) || "–"], ["Logopäd:in", e.therapeut || "–"]],
], C.mintHell);

const kw = (e.kennwerte || []).map(k => [k.label, k.wert]);
if (kw.length) {
  const half = Math.ceil(kw.length / 2);
  d.text("Auf einen Blick", M, d.y, 9, true, C.tief); d.y -= 8;
  infoBox(d, [kw.slice(0, half), kw.slice(half)], C.violettHell);
}

d.heading("Anamnese"); d.para(b.anamnese);
for (const a of b.befund_abschnitte || []) { if (clean(a.text)) { d.heading(a.titel); d.para(a.text); } }
d.heading("Beurteilung"); d.para(b.beurteilung);
if ((b.empfehlungen || []).length) { d.heading("Empfehlungen"); d.bullets(b.empfehlungen); }
if ((b.therapieziele || []).length) { d.heading("Therapieziele"); d.bullets(b.therapieziele); }
d.heading("Weiteres Vorgehen"); d.para(b.weiteres_vorgehen);
d.need(48); d.y -= 10;
d.line(M, d.y + 8, M + 180, d.y + 8, C.mint, 0.8);
d.text(`${e.therapeut || ""}, Logopäd:in · HYO Health`, M, d.y - 4, 9.4, true); d.y -= 16;
d.text("Freigegeben im Vier-Augen-Prinzip vor der Übermittlung.", M, d.y - 2, 8, false, C.grau);
const tag = e.datum || new Date().toISOString().slice(0, 10);
const befundName = datei(`${art}_${e.diagnosegruppe || "Logopaedie"}_${e.patient_id}_${tag}.pdf`);
const befundPdf = d.finish(`${PRAXIS.fuss}`);

// ---------- Arztrückmeldung ----------
let arztPdf = null, arztName = null;
const ar = b.arzt_rueckmeldung || {};
if (e.flags.arzt_rueckmeldung && ar.erforderlich && clean(ar.text)) {
  const a = Doc(`Rückmeldung · ${patientName}`); a.newPage();
  a.text("An", M, a.y, 7.5, false, C.grau); a.y -= 13;
  a.text(vo.arzt || "verordnende Praxis", M, a.y, 10.5, true); a.y -= 13;
  a.text("über tinana / KIM", M, a.y, 8.5, false, C.grau);
  a.text(`Berlin, ${datumDE(new Date().toISOString().slice(0, 10))}`, PW - M, a.y + 26, 9, false, C.grau, "right");
  a.y -= 34;
  for (const l of wrap(ar.betreff || "Rückmeldung zur Heilmittelverordnung", 13, true, MAXW)) { a.text(l, M, a.y, 13, true, C.tief); a.y -= 17; }
  a.y -= 2;
  a.para(`Betrifft: ${patientName}${s.geburtsdatum ? ", geb. " + datumDE(s.geburtsdatum) : ""} · tinana-ID ${e.patient_id} · Verordnung vom ${datumDE(vo.ausgestellt_am) || "–"} (${vo.diagnosegruppe || e.diagnosegruppe || "–"})`, { size: 9, color: C.grau, after: 14 });
  a.para("Sehr geehrte Damen und Herren,", { after: 8 });
  a.para(ar.text, { after: 10 });
  a.para("Für Rückfragen stehen wir Ihnen gern zur Verfügung.", { after: 14 });
  a.para("Mit freundlichen Grüßen", { after: 22 });
  a.text(`${e.therapeut || ""}, Logopäd:in`, M, a.y, 9.8, true); a.y -= 13;
  a.text("HYO Health · Logopädie", M, a.y, 9, false, C.grau);
  arztName = datei(`Rueckmeldung_Arzt_${e.patient_id}_${tag}.pdf`);
  arztPdf = a.finish(PRAXIS.fuss);
}

const files = [{ fileName: befundName, mimeType: "application/pdf", base64: befundPdf }];
if (arztPdf) files.push({ fileName: arztName, mimeType: "application/pdf", base64: arztPdf });

return {
  pdf_befund_name: befundName,
  pdf_befund_base64: befundPdf,
  pdf_arzt_name: arztName,
  pdf_arzt_base64: arztPdf,
  arzt_rueckmeldung: !!arztPdf,
  pruefhinweise: [...(t.testmodus ? ["tinana im TESTMODUS: Stammdaten sind fiktiv."] : []), ...(e.warnungen || []), ...(t.abgleich || []), ...(b.pruefhinweise || [])],
  files,
};
