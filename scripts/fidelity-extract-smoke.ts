import { extractAllText } from "../src/server/import/fidelity";

function main() {
  const doc = {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      { id: "sec", type: "section", title: "Commercial Terms", children: [
        { id: "h", type: "text", role: "heading", content: "Payment Schedule" },
        { id: "t", type: "text", content: "Northstar invoices monthly." },
        { id: "f", type: "field", label: "Representative Name", key: "rep", value: "Raghu" },
        { id: "b", type: "bulletList", items: ["Deliverable A", "Deliverable B"] },
        { id: "tab", type: "table", rows: [["Item", "Amount"], ["MSA", "Rs 100000"]] },
      ]},
      { id: "pb", type: "pageBreak" },
      { id: "sec2", type: "section", title: "Signature", children: [
        { id: "f2", type: "field", label: "SIGNATURE", key: "sig", value: "FOUNDER" },
      ]},
    ],
  } as any;

  const text = extractAllText(doc);
  const up = text.toUpperCase();
  const expected = [
    "COMMERCIAL TERMS", "PAYMENT SCHEDULE", "NORTHSTAR INVOICES MONTHLY",
    "REPRESENTATIVE NAME", "RAGHU", "DELIVERABLE A", "DELIVERABLE B",
    "ITEM", "AMOUNT", "MSA", "RS 100000", "SIGNATURE", "FOUNDER",
  ];
  for (const e of expected) {
    console.assert(up.includes(e), `extractAllText should include "${e}", got:\n${text}`);
  }
  console.assert(!up.includes("PAGEBREAK"), "pageBreak should contribute no text");
  console.log("fidelity-extract-smoke OK");
}

main();
