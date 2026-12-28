// Tes hitungan lembur, payroll, dan antrean. Jalankan: node --test
// Fungsi diambil langsung dari index.html; jadwal dan nama di sini buatan.
process.env.TZ = "Asia/Jakarta";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const cut = (from, to) => { const i = html.indexOf(from), j = html.indexOf(to, i); assert.ok(i >= 0 && j > i, `penanda hilang di index.html: ${from}`); return html.slice(i, j); };
const line = from => cut(from, "\n") + "\n";

const app = vm.createContext({ console });
vm.runInContext(`const st = { sched: {}, byU: {}, schedVer: 0 }; const A = (d, u) => (st.sched[d] || {})[u];`
  + cut("const pad = n =>", "\n  const dow = ") + "\n" + line("const dow = ") + line("const wkStart = ")
  + cut("const H8 = ", "const OT3 = ") + line("const OT3 = ")
  + cut("const LIBUR = {", "// ---------- backend ----------")
  + cut("let PGI = null", "const worked = ") + line("const worked = ")
  + cut("function sundayComp(", "const STAT_DEF = ")
  + cut("function obMerge(", "// true = boleh dikirim")
  + `globalThis.t = { st, otMinutes, fmtJam, stats, payCode, payCodeX, startAt, obMerge, obConflicts, PAY };`, app);
const { st, otMinutes, stats, payCode, payCodeX, startAt, obMerge, obConflicts, PAY } = app.t;

const OP = { username: "op", surname: "Op", tim: "BD", kode: "M", jabatan: "Operator" };
const LD = { username: "ld", surname: "Ld", tim: "SL", kode: "SL", jabatan: "Shift Leader", modeSabtu: "Normal" };
const S = (s, x, o = "") => ({ s, st: x, o, pg: "", pgn: "" });
// Senin 11 – Minggu 24 Jan 2027 masuk biasa Shift 1, lalu ditimpa `ubah`
function jadwal(ubah, m = OP) {
  st.sched = {}; st.schedVer++; st.byU = { [m.username]: m };
  for (let i = 4; i <= 24; i++) st.sched["2027-01-" + String(i).padStart(2, "0")] = { [m.username]: S(1, "N") };
  ["10", "17", "24"].forEach(d => st.sched["2027-01-" + d][m.username] = S(1, "O"));   // Minggu off
  Object.keys(ubah).forEach(d => st.sched[d][m.username] = ubah[d]);
}
const lembur = (m = OP, dari = "2027-01-10", sampai = "2027-01-23") => { const o = stats(m.username, dari, sampai); return { ot: o.ot, wd: o.wd, wdMin: o.wdMin, sat: o.sat, satMin: o.satMin || 0, sun: o.sun }; };
const NOL = { ot: 0, wd: 0, wdMin: 0, sat: 0, satMin: 0, sun: 0 };

test("menit lembur Shift 1 di hari biasa, istirahat 17.30–18.30 tidak dihitung", () => {
  for (const [o, menit] of [["|16.30", 30], ["|17.30", 90], ["|18.30", 90], ["|19.30", 150], ["|21.00", 240], ["|00.00", 420], ["|01.00", 480], ["05.30|", 120], ["07.00|", 30], ["05.30|19.30", 270]])
    assert.equal(otMinutes("2027-01-13", S(1, "L", o)), menit, o);
});
test("tanpa jam lembur = s/d 19.30; Shift 2 long 3 jam; Shift 2, masuk biasa, dan Sabtu 0", () => {
  assert.equal(otMinutes("2027-01-13", S(1, "L")), 150);
  assert.equal(otMinutes("2027-01-13", S(1, "P")), 90);
  assert.equal(otMinutes("2027-01-13", S(3, "L")), 180);
  assert.equal(otMinutes("2027-01-13", S(2, "L")), 0);
  assert.equal(otMinutes("2027-01-13", S(1, "N", "|19.30")), 0);
  assert.equal(otMinutes("2027-01-16", S(1, "L", "|19.30")), 0);
});
test("masuk biasa, off, dan cuti tidak menambah lembur", () => {
  jadwal({ "2027-01-12": S(1, "C"), "2027-01-13": S(1, "O") });
  assert.deepEqual(lembur(), NOL);
});
test("lembur hari biasa dijumlahkan", () => {
  jadwal({ "2027-01-12": S(1, "L", "|19.30"), "2027-01-13": S(3, "L") });
  assert.deepEqual(lembur(), { ...NOL, ot: 2, wd: 2, wdMin: 330 });
});
test("overtime Sabtu: Shift 1 = 2 jam, Shift 2 = 3 jam; leader grup tidak dihitung", () => {
  const sabtu = { "2027-01-16": S(1, "S"), "2027-01-23": S(2, "S") }, dua = { ...NOL, ot: 2, sat: 2, satMin: 300 };
  jadwal(sabtu); assert.deepEqual(lembur(), dua);
  jadwal(sabtu, LD); assert.deepEqual(lembur(LD), dua);
  const grup = { ...LD, modeSabtu: "Grup", grupSabtu: vm.runInContext("GRUP[0]", app) };
  jadwal(sabtu, grup); assert.deepEqual(lembur(grup), NOL);
});
test("masuk Minggu: lembur hari libur, kecuali ada off pengganti", () => {
  jadwal({ "2027-01-10": S(1, "N") }); assert.deepEqual(lembur(), { ...NOL, ot: 1, sun: 1 });
  jadwal({ "2027-01-10": S(1, "N"), "2027-01-13": S(1, "O") }); assert.deepEqual(lembur(), NOL);
  jadwal({ "2027-01-10": S(1, "N") }); for (let i = 11; i <= 15; i++) delete st.sched["2027-01-" + i];
  assert.deepEqual(lembur(), NOL, "Senin–Jumat belum dijadwalkan: penggantinya belum diketahui");
});
test("masuk tanggal merah (5 Jan 2027): lembur, kecuali ditukar off", () => {
  jadwal({}); assert.deepEqual(lembur(OP, "2027-01-04", "2027-01-09"), { ...NOL, ot: 1, sun: 1 });
  jadwal({ "2027-01-07": { ...S(1, "O"), pg: "2027-01-05" } }); assert.deepEqual(lembur(OP, "2027-01-04", "2027-01-09"), NOL);
  jadwal({ "2027-01-05": S(1, "L", "|19.30"), "2027-01-07": { ...S(1, "O"), pg: "2027-01-05" } });
  assert.deepEqual(lembur(OP, "2027-01-04", "2027-01-09"), { ...NOL, ot: 1, wd: 1, wdMin: 150 });
});
test("Minggu ditukar off Sabtu memakai aturan Sabtu", () => {
  const off = { ...S(1, "O"), pg: "2027-01-10" };
  jadwal({ "2027-01-10": S(1, "N"), "2027-01-16": off }); assert.deepEqual(lembur(), NOL);
  jadwal({ "2027-01-10": S(2, "S"), "2027-01-16": off }); assert.deepEqual(lembur(), { ...NOL, ot: 1, sat: 1, satMin: 180 });
  jadwal({ "2027-01-10": S(1, "L", "|19.30"), "2027-01-16": off }); assert.deepEqual(lembur(), { ...NOL, ot: 1, sat: 1, satMin: 120 });
  assert.deepEqual({ ...payCode("2027-01-10", st.sched["2027-01-10"].op, OP) }, { v: 1, f: PAY.ot });
  jadwal({ "2027-01-10": S(2, "N"), "2027-01-16": off });
  assert.equal(startAt("2027-01-10", st.sched["2027-01-10"].op, OP).toTimeString().slice(0, 5), "12:30");
});
test("Sabtu ditukar off hari biasa memakai aturan hari biasa", () => {
  jadwal({ "2027-01-16": S(1, "S"), "2027-01-13": { ...S(1, "O"), pg: "2027-01-16" } });
  assert.deepEqual(lembur(), NOL);
});
test("berkas payroll: cuti memakai nomor shift aslinya, off = ●", () => {
  jadwal({});
  assert.equal(payCodeX("2027-01-13", S(3, "C"), OP).v, 3);
  assert.equal(payCodeX("2027-01-13", S(1, "O"), OP).v, "●");
});
test("antrean: hanya sel yang diubah orang lain sesudah kita yang dianggap bentrok", () => {
  const at = Date.parse("2027-01-13T10:00:00+07:00"), q = [{ at, cells: [{ d: "2027-01-20", u: "op" }, { d: "2027-01-21", u: "op" }] }];
  const log = (Waktu, x) => ({ Waktu, Oleh: "Lain", Tanggal: "2027-01-20", Username: "op", Ke: "S2", ...x }), kunci = rows => Object.keys(obConflicts(q, rows, "Saya"));
  assert.deepEqual(kunci([log("2027-01-13 10:05:00")]), ["2027-01-20|op"]);
  assert.deepEqual(kunci([log("2027-01-13 09:55:00")]), []);
  assert.deepEqual(kunci([log("2027-01-13 10:05:00", { Oleh: "Saya" })]), []);
  assert.deepEqual(kunci([log("2027-01-13 10:05:00", { Tanggal: "2027-01-22" })]), []);
  assert.deepEqual(kunci([log("2027-01-13 10:05:00", { Username: "*", Tanggal: "2027-01-01" })]), ["2027-01-20|op", "2027-01-21|op"]);
});
test("antrean: perubahan terakhir di sel yang sama yang dikirim", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(obMerge([{ cells: [{ d: "a", u: "op", s: 1, st: "N" }] }, { cells: [{ d: "a", u: "op", s: 2, st: "N" }] }]))), [{ d: "a", u: "op", s: 2, st: "N" }]);
});
