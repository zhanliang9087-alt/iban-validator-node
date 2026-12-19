// Fastest Bulk IBAN Checksum Validator in Node (make.fun program/v1).
// One pass over the input bytes: spaces skipped, a-z upper-cased through a
// value table (digits 0-9, letters 10-35, anything else -1), the mod-97
// remainder accumulated for characters from position 4 on and reduced every
// six characters, then the first four characters appended at end of line.
// A line that is already certainly invalid (bad leading letters, a letter in
// the check digits, punctuation or a non-ASCII byte inside, or more than 34
// characters) is skipped to its newline with Buffer.indexOf, since its
// country code is already decided by then.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const table = new Int8Array(256).fill(-1);
for (let d = 0; d < 10; d++) table[48 + d] = d;
for (let c = 0; c < 26; c++) {
  table[65 + c] = 10 + c;
  table[97 + c] = 10 + c;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

for (const name of readdirSync(inDir)) {
  if (!name.endsWith(".in")) continue;
  let data = readFileSync(inDir + "/" + name);
  // Graded inputs end every line with LF; tolerate a missing final LF by
  // appending one, so the last line still gets its answer.
  if (data.length > 0 && data[data.length - 1] !== 10) {
    data = Buffer.concat([data, Buffer.from([10])]);
  }
  const len = data.length;
  let out = Buffer.allocUnsafe(len * 2 + 1024);
  let p = 0;
  let pos = 0; // non-space characters seen on this line
  let c0 = 0; // upper-cased first leading letter, 0 if none
  let c1 = 0; // upper-cased second leading letter, 0 if none
  let f0 = 0;
  let f1 = 0;
  let f2 = 0;
  let f3 = 0;
  let rem = 0;
  let since = 0; // accumulations since the last mod-97 reduction
  let i = 0;
  while (i < len) {
    const b = data[i++];
    if (b === 10) {
      if (p + 11 > out.length) {
        // Many short or empty lines can outgrow the first allocation.
        const bigger = Buffer.allocUnsafe(out.length * 2 + 1024);
        out.copy(bigger, 0, 0, p);
        out = bigger;
      }
      let ok = false;
      if (pos >= 15 && pos <= 34) {
        rem %= 97;
        rem = rem * 100 + f0;
        rem = rem * 100 + f1;
        rem = rem * 10 + f2;
        rem = rem * 10 + f3;
        ok = rem % 97 === 1;
      }
      if (c0 !== 0 && c1 !== 0) {
        out[p++] = c0;
        out[p++] = c1;
      } else {
        out[p++] = 88;
        out[p++] = 88;
      }
      out[p++] = 32;
      if (ok) {
        out[p++] = 86;
        out[p++] = 65;
        out[p++] = 76;
        out[p++] = 73;
        out[p++] = 68;
      } else {
        out[p++] = 73;
        out[p++] = 78;
        out[p++] = 86;
        out[p++] = 65;
        out[p++] = 76;
        out[p++] = 73;
        out[p++] = 68;
      }
      out[p++] = 10;
      pos = 0;
      c0 = 0;
      c1 = 0;
      rem = 0;
      since = 0;
      continue;
    }
    if (b === 32) continue;
    const v = table[b];
    if (pos > 3) {
      if (v < 0 || pos > 33) {
        // Bad character inside, or already longer than 34: INVALID.
        i = data.indexOf(10, i);
        if (i === -1) i = len;
        pos = 99;
        continue;
      }
      rem = v > 9 ? rem * 100 + v : rem * 10 + v;
      if (++since === 6) {
        rem %= 97;
        since = 0;
      }
    } else if (pos === 0) {
      if (v < 10) {
        // No leading letter: XX INVALID whatever follows.
        i = data.indexOf(10, i);
        if (i === -1) i = len;
        pos = 1;
        continue;
      }
      c0 = b & 223;
      f0 = v;
    } else if (pos === 1) {
      if (v < 10) {
        c0 = 0;
        i = data.indexOf(10, i);
        if (i === -1) i = len;
        pos = 2;
        continue;
      }
      c1 = b & 223;
      f1 = v;
    } else if (pos === 2) {
      if (v < 0 || v > 9) {
        i = data.indexOf(10, i);
        if (i === -1) i = len;
        pos = 3;
        continue;
      }
      f2 = v;
    } else if (pos === 3) {
      if (v < 0 || v > 9) {
        i = data.indexOf(10, i);
        if (i === -1) i = len;
        pos = 4;
        continue;
      }
      f3 = v;
    }
    pos++;
  }
  const outPath = outDir + "/" + name.slice(0, -3) + ".out";
  try {
    writeFileSync(outPath, out.subarray(0, p));
  } catch {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(outPath, out.subarray(0, p));
  }
}
