// Langdock-Workflow „Ersttermin“ – Code-Knoten „tinana_lesen“ (Sprache: JavaScript)
// Holt Stammdaten und die aktuelle Verordnung aus tinana (READ-API, Pull) und
// gleicht sie mit den Formulardaten ab. Die Stammdaten gehen NUR an den PDF-Knoten,
// nicht an den Agenten: Der Agent arbeitet weiter pseudonymisiert mit der tinana-ID.
//
// MODUS
//   "manuell" – solange die tinana-API nicht live ist (Praxisbetrieb): Stammdaten und Verordnung
//               kommen aus dem Formular (Block 1). Name und Geburtsdatum müssen im Sende-Dialog
//               mitgeschickt werden. Die PDFs legt die Therapeut:in nach der Freigabe selbst in tinana ab.
//   "test"    – fiktiver Testpatient (Muster, Erika/Lena) – NUR für die Testfälle, nie mit echten Patient:innen
//   "api"     – tinana READ-API; Pfade und Feldnamen unten (MAPPING) an die tinana-Doku anpassen

const MODUS = "manuell";
const TESTMODUS = MODUS === "test";
const TINANA_BASIS_URL = "https://PLATZHALTER.tinana.de/api/v1";   // aus der tinana-Doku
const TINANA_API_KEY = "";                                         // sicher hinterlegen, siehe Anleitung

const id = eingang.output.patient_id;

async function holen(pfad) {
  const r = await ld.request({
    method: "GET",
    url: TINANA_BASIS_URL + pfad,
    headers: { Authorization: `Bearer ${TINANA_API_KEY}`, Accept: "application/json" },
  });
  if (r.status === 404) throw new Error(`tinana kennt die ID ${id} nicht (404). tinana-ID im Formular prüfen.`);
  if (r.status >= 300) throw new Error(`tinana ${pfad}: Status ${r.status}`);
  return r.json;
}

let patient, vo;
if (TESTMODUS) {
  const kind = (eingang.output.module || []).includes("KIDYS");
  patient = kind
    ? { last_name: "Muster", first_name: "Lena", birth_date: "2025-10-10", street: "Musterstraße 5", zip: "10245", city: "Berlin", insurance_name: "AOK Nordost", insurance_number: "A987654321" }
    : { last_name: "Muster", first_name: "Erika", birth_date: "1948-03-12", street: "Musterstraße 5", zip: "10245", city: "Berlin", insurance_name: "AOK Nordost", insurance_number: "A123456789" };
  vo = { physician_name: kind ? "Dr. K. Beispiel, Kinder- und Jugendmedizin" : "Dr. M. Beispiel, Neurologie", bsnr: "721234500", lanr: "123456701", icd10: [kind ? "R13.9" : "I63.5"], diagnosis_group: eingang.output.diagnosegruppe || "SC", lead_symptom: "a", issued_at: "2026-10-15", remedy: "Schlucktherapie-45", units: 10, frequency: kind ? "1x wöchentlich" : "2x wöchentlich" };
} else if (MODUS === "manuell") {
  const fo = eingang.output.formular || {};
  const [nach, ...vor] = String(fo.name || "").split(",").map(s => s.trim());
  patient = { last_name: nach || null, first_name: vor.join(" ") || null, birth_date: fo.geburtsdatum };
  vo = { icd10: fo.icd10, diagnosis_group: fo.diagnosegruppe, lead_symptom: fo.leitsymptomatik, units: fo.menge, frequency: fo.frequenz };
} else {
  // ---------- MAPPING: Pfade an die tinana-API anpassen ----------
  patient = await holen(`/patients/${encodeURIComponent(id)}`);
  const liste = await holen(`/patients/${encodeURIComponent(id)}/prescriptions?status=active`);
  const items = Array.isArray(liste) ? liste : (liste.items || []);
  vo = items.sort((a, b) => String(b.issued_at || "").localeCompare(String(a.issued_at || "")))[0] || {};
}

// ---------- MAPPING: Feldnamen an die tinana-API anpassen ----------
const stammdaten = {
  name: [patient.last_name, patient.first_name].filter(Boolean).join(", "),
  geburtsdatum: patient.birth_date || null,
  adresse: [patient.street, [patient.zip, patient.city].filter(Boolean).join(" ")].filter(Boolean).join(", "),
  krankenkasse: patient.insurance_name || null,
  versichertennr: patient.insurance_number || null,
};
const verordnung = {
  arzt: vo.physician_name || null,
  bsnr: vo.bsnr || null,
  lanr: vo.lanr || null,
  icd10: Array.isArray(vo.icd10) ? vo.icd10 : (vo.icd10 ? [vo.icd10] : []),
  diagnosegruppe: vo.diagnosis_group || null,
  leitsymptomatik: vo.lead_symptom || null,
  ausgestellt_am: vo.issued_at || null,
  heilmittel: vo.remedy || null,
  menge: vo.units ?? null,
  frequenz: vo.frequency || null,
};

// Abgleich Formular ↔ tinana (landet in den Prüfhinweisen der Freigabe)
const abgleich = [];
if (MODUS === "manuell") {
  abgleich.push("Modus manuell: Stammdaten aus dem Formular, nicht mit tinana abgeglichen. Name, Geburtsdatum und tinana-ID vor der Ablage prüfen; PDFs selbst in tinana ablegen.");
  if (!stammdaten.name || !stammdaten.geburtsdatum) abgleich.push("Name oder Geburtsdatum fehlt – im Sende-Dialog „Name und Geburtsdatum mitsenden“ wählen und neu senden.");
} else if (!stammdaten.name) abgleich.push("tinana liefert keinen Namen zur ID.");
if (MODUS !== "manuell" && !verordnung.diagnosegruppe) abgleich.push("In tinana ist keine aktive Verordnung hinterlegt.");
else if (MODUS !== "manuell" && eingang.output.diagnosegruppe && verordnung.diagnosegruppe !== eingang.output.diagnosegruppe)
  abgleich.push(`Diagnosegruppe im Formular (${eingang.output.diagnosegruppe}) weicht von der Verordnung in tinana (${verordnung.diagnosegruppe}) ab.`);

return { modus: MODUS, testmodus: TESTMODUS, stammdaten, verordnung, abgleich };
