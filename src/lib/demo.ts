import type { DocumentSchema } from "@/domain/schema";

export function demoDocument(): DocumentSchema {
  return {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: { fontFamily: "Montserrat", primaryColor: "#111111", secondaryColor: "#666666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      {
        id: "title",
        type: "heading",
        content: "Employee Onboarding",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 32, fontWeight: 400, fontFamily: "Anton" },
      },
      {
        id: "welcome",
        type: "text",
        content: "Welcome to the team. This paragraph introduces the onboarding program and what to expect in the coming days.",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 12 },
      },
    ],
  };
}
