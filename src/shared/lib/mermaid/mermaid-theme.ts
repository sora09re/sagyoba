export function toMermaidThemeVariables(colorScheme: "dark" | "light") {
  if (colorScheme === "dark") {
    return {
      background: "transparent",
      clusterBkg: "#182235",
      clusterBorder: "#64748b",
      darkMode: true,
      edgeLabelBackground: "#182235",
      lineColor: "#cbd5e1",
      mainBkg: "#182235",
      nodeBorder: "#94a3b8",
      primaryBorderColor: "#94a3b8",
      primaryColor: "#182235",
      primaryTextColor: "#e5edf7",
      secondaryColor: "#1e293b",
      tertiaryColor: "#0f172a",
      textColor: "#e5edf7",
    };
  }

  return {
    background: "transparent",
    clusterBkg: "#f8fafc",
    clusterBorder: "#d9e0ea",
    darkMode: false,
    edgeLabelBackground: "#ffffff",
    lineColor: "#334155",
    mainBkg: "#ffffff",
    nodeBorder: "#64748b",
    primaryBorderColor: "#64748b",
    primaryColor: "#ffffff",
    primaryTextColor: "#18212f",
    secondaryColor: "#f8fafc",
    tertiaryColor: "#eef2f6",
    textColor: "#18212f",
  };
}
