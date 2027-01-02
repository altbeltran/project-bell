import "@fontsource/potta-one/latin-400.css";
import "@fontsource/zen-kaku-gothic-new/latin-400.css";
import "@fontsource/zen-kaku-gothic-new/latin-700.css";
import "@fontsource/zen-kaku-gothic-new/latin-900.css";
import "./rooms.css";
import "./arena.css";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Safety } from "./ui/Safety.tsx";

createRoot(document.getElementById("root")!).render(<Safety><App /></Safety>);
