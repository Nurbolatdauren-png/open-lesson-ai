import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { validateMaterial, MAX_MATERIAL_BYTES } from "../src/lib/material-validation.ts";

function zip(entries) {
  const locals = [], directory = []; let offset = 0;
  for (const { name, text, declaredSize } of entries) {
    const nameBytes = Buffer.from(name), raw = Buffer.from(text), data = deflateRawSync(raw);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(8,8); local.writeUInt32LE(data.length,18); local.writeUInt32LE(declaredSize ?? raw.length,22); local.writeUInt16LE(nameBytes.length,26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(8,10); central.writeUInt32LE(data.length,20); central.writeUInt32LE(declaredSize ?? raw.length,24); central.writeUInt16LE(nameBytes.length,28); central.writeUInt32LE(offset,42);
    locals.push(local,nameBytes,data); directory.push(central,nameBytes); offset += local.length + nameBytes.length + data.length;
  }
  const dir = Buffer.concat(directory), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length,8); end.writeUInt16LE(entries.length,10); end.writeUInt32LE(dir.length,12); end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,dir,end]);
}
const entries = [{ name: "[Content_Types].xml", text: "<Types/>" }, { name: "word/document.xml", text: "<document>Сабақ</document>" }];
test("accepts matching PDF and ordinary Word ZIP signatures", () => {
  assert.equal(validateMaterial(Buffer.from("%PDF-1.7\n"), "lesson.pdf", "application/pdf"), "pdf");
  assert.equal(validateMaterial(zip(entries), "lesson.docx", ""), "docx");
});
test("rejects renamed files, MIME mismatch, oversized files and corrupt archives", () => {
  for (const [bytes,name,mime] of [[Buffer.from("html"),"lesson.pdf","application/pdf"],[Buffer.from("%PDF-1.7"),"lesson.pdf","text/html"],[Buffer.alloc(MAX_MATERIAL_BYTES+1),"lesson.pdf",""],[Buffer.from("PK"),"lesson.docx",""],[zip(entries),"lesson.exe",""]]) assert.throws(() => validateMaterial(bytes,name,mime));
});
test("rejects ZIP bombs even when expansion sizes are falsified", () => {
  const bomb = zip([...entries,{name:"bomb.xml",text:"A".repeat(2000000),declaredSize:100}]);
  assert.throws(() => validateMaterial(bomb,"lesson.docx",""));
});
test("rejects path traversal, duplicate entries and non-Word ZIP files", () => {
  for (const list of [[...entries,{name:"../evil",text:"x"}],[...entries,entries[0]],[{name:"readme.txt",text:"not Word"}]]) assert.throws(() => validateMaterial(zip(list),"lesson.docx",""));
});
