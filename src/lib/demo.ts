import type { DocumentSchema } from "@/domain/schema";

export function emptyDocument(): DocumentSchema {
  return {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: {
      fontFamily: "Montserrat",
      headingFont: "Anton",
      subheadingFont: "Montserrat",
      bodyFont: "Montserrat",
      primaryColor: "#111111",
      secondaryColor: "#666666",
      typography: {
        heading: { fontSize: 24, color: "#111111" },
        subheading: { fontSize: 16, color: "#333333" },
        body: { fontSize: 12, color: "#111111" },
      },
    },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [],
  };
}

export function demoDocument(): DocumentSchema {
  return {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: {
      fontFamily: "Montserrat",
      headingFont: "Anton",
      subheadingFont: "Montserrat",
      bodyFont: "Montserrat",
      primaryColor: "#111111",
      secondaryColor: "#666666",
      typography: {
        heading: { fontSize: 32, color: "#111111" },
        subheading: { fontSize: 16, color: "#333333" },
        body: { fontSize: 12, color: "#111111" },
      },
    },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      {
        id: "title",
        type: "text",
        role: "heading",
        content: "Employee Onboarding",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 32, fontWeight: 400, fontFamily: "Anton" },
      },
      {
        id: "subtitle",
        type: "text",
        role: "subheading",
        content: "Welcome to Northstar",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 16, fontWeight: 600, fontFamily: "Montserrat" },
      },
      {
        id: "welcome",
        type: "text",
        role: "body",
        content: "Welcome to the team. This paragraph introduces the onboarding program and what to expect in the coming days.",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 12 },
      },
    ],
  };
}
