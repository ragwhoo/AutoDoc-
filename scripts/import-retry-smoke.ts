import { buildRetryPrompt, type MissingContent } from "../src/server/import/fidelity";

function main() {
  const missing: MissingContent[] = [
    { term: "RAGHU", sourcePage: 11, kind: "name" },
    { term: "Total amount Rs 1,00,000 payable by the client before project commencement.", sourcePage: 8, kind: "phrase" },
  ];
  const retry = buildRetryPrompt("IMPORT MODE ... source pages ...", missing);

  console.assert(retry.includes("RETRY"), "retry prompt should be marked RETRY");
  console.assert(retry.includes('name: "RAGHU"'), "retry should name the RAGHU miss");
  console.assert(retry.includes("(page 11)"), "retry should include source page 11");
  console.assert(retry.includes("page 8"), "retry should include source page 8");
  console.assert(retry.includes("Reconstruct it fully"), "retry should instruct full reconstruction");
  console.log("import-retry-smoke OK");
}

main();
