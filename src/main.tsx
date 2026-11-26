import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/geist/latin-400.css";
import "@fontsource/geist/latin-500.css";
import "@fontsource/geist/latin-600.css";
import App from "./App";
import "./styles.css";
import "./theme-graphite.css";

// Grafite com âmbar é o padrão escolhido; as demais paletas seguem disponíveis para comparação.
const requestedTheme = new URLSearchParams(window.location.search).get("tema");
const theme = requestedTheme && ["claro", "grafite", "azul-aco", "coral-suave", "rosa-queimado"].includes(requestedTheme) ? requestedTheme : "grafite";
if (theme !== "claro") {
  document.documentElement.dataset.theme = "graphite";
  document.documentElement.dataset.accent = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#121416");
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
