// The House PTR PDFs' text layer, as positioned items for ptr-core.mjs
// parseHousePtr(): [{ page, x, y, str }] in PDF points. unpdf is pdf.js built
// for serverless runtimes (no canvas, no worker).
import { getDocumentProxy } from "unpdf";

export async function pdfItems(bytes) {
  const pdf = await getDocumentProxy(bytes);
  const out = [];
  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      const tc = await (await pdf.getPage(p)).getTextContent();
      for (const it of tc.items) if (it && typeof it.str === "string" && it.str.trim()) out.push({ page: p, x: it.transform[4], y: it.transform[5], str: it.str });
    }
  } finally {
    try { await pdf.destroy(); } catch (e) {}
  }
  return out;
}
