import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../src/styles/cards.css";
import "../src/styles/tiles.css";
import "./tiles.css";
import { App } from "./App.js";
import { Tiles } from "./Tiles.js";

const tiles = new URLSearchParams(window.location.search).has("tiles");
createRoot(document.getElementById("root")!).render(<StrictMode>{tiles ? <Tiles /> : <App />}</StrictMode>);
