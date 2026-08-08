import { htmlToPdf } from "../src/server/renderer/pdf";

async function main() {
  const bytes = await htmlToPdf("<html><body><h1>Hi</h1></body></html>");
  console.assert(bytes.length > 1000, "pdf should be non-trivial, got " + bytes.length);
  console.log("pdf-smoke OK", bytes.length, "bytes");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
