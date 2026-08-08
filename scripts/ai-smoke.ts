import { makeProvider } from "../src/server/ai/provider";
console.assert(typeof makeProvider === "function", "makeProvider should exist");
console.log("ai-smoke OK");
