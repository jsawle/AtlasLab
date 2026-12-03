// node tests/csv.test.mjs: reading spreadsheets as downloaded and typed by schools (CSV 3.8)
import assert from "node:assert/strict";
import { readCsv, buildLayerData, toNumber, PALETTE_RGB } from "../lib/csv.js";

let n = 0; const test = (name, fn) => { fn(); n++; console.log("ok -", name); };

test("numbers with thousands separators are numbers", () => {
  assert.equal(toNumber("1,234,567", false), 1234567);
  assert.equal(toNumber("1 234 567", false), 1234567);
  assert.equal(toNumber("1 234 567", false), 1234567, "narrow spaces, as some spreadsheets write them");
  assert.equal(toNumber("1.234.567,5", true), 1234567.5, "a decimal-comma column with dots between thousands");
  assert.equal(toNumber("12,5", true), 12.5);
  assert.equal(toNumber("1,5", false), Number.NaN, "a lone comma in a comma file isn't a thousands separator");
});
test("N/A, dashes and similar cells are empty, not words", () => {
  for (const v of ["N/A", "n/a", "NA", "#N/A", "-", "–", "..", "?", "null", "no data"]) assert.equal(toNumber(v, false), null, v);
  assert.ok(Number.isNaN(toNumber("12 bottles", false)));
  const parsed = readCsv("Site,Latitude,Longitude,Population,Wrappers\nA,51.5,-0.1,\"1,200\",4\nB,51.6,-0.2,N/A,-\nC,51.7,-0.3,\"3,400\",9\n");
  const data = buildLayerData("t.csv", parsed, parsed.latIdx, parsed.lonIdx);
  assert.ok(data.numeric.includes("Population"), "a population column with commas and one N/A is still numbers");
  assert.ok(data.numeric.includes("Wrappers"));
  assert.equal(data.features[0].attributes.Population, 1200);
  assert.equal(data.features[1].attributes.Population, null);
});
test("note rows above the headings (as in downloaded statistics) are skipped", () => {
  const text = '"Data Source","World Development Indicators",\n\n"Last Updated Date","2026-11-20",\n\n"Country Name","Country Code","Indicator Name","2024"\n"Kenya","KEN","Population, total","56,432,944"\n"Ghana","GHA","Population, total","34,427,414"\n';
  const p = readCsv(text);
  assert.equal(p.ok, true);
  assert.deepEqual(p.header, ["Country Name", "Country Code", "Indicator Name", "2024"]);
  assert.equal(p.rows.length, 2); assert.equal(p.skippedTop, 4);
  assert.equal(toNumber(p.rows[0][3], false), 56432944);
});
test("an ordinary file starts at row 1, and blank rows above the headings are skipped", () => {
  const p = readCsv("Name,Lat,Lon\nA,1,2\n");
  assert.equal(p.skippedTop, 0); assert.deepEqual(p.header, ["Name", "Lat", "Lon"]);
  const q = readCsv("\n\nName,Lat,Lon\nA,1,2\n");
  assert.equal(q.ok, true); assert.equal(q.skippedTop, 2);
  const two = readCsv("Name,Value\nA,1\n");   // narrow files aren't mistaken for notes
  assert.equal(two.skippedTop, 0);
});
test("latitude and longitude the wrong way round are not turned round for you", () => {
  // US data swapped: a latitude of -117 can't exist, so the rows are left out (the message asks whether they're the right way round)
  const p = readCsv("Site,Latitude,Longitude\nA,-117.16,32.71\nB,-117.15,32.72\n");
  const d = buildLayerData("t.csv", p, p.latIdx, p.lonIdx);
  assert.equal(d.ok, false); assert.equal(d.code, "csvNoCoords");
  // UK data swapped lands somewhere unexpected, as it is
  const q = readCsv("Site,Latitude,Longitude\nA,-0.12,51.5\n");
  const e = buildLayerData("t.csv", q, q.latIdx, q.lonIdx);
  assert.equal(e.ok, true); assert.equal(e.features.length, 1);
});
test("type and pie colours: eight different colours, none the old ones", () => {
  assert.equal(PALETTE_RGB.length, 8);
  assert.equal(new Set(PALETTE_RGB.map((c) => c.join())).size, 8);
  assert.deepEqual(PALETTE_RGB[0], [0, 114, 178, 255]);
});
console.log(n + " tests passed");
