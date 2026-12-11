import { createRoot } from "react-dom/client";
import App from "./App";
import "./shared/styles/index.css";
import { initDarkMode } from "./shared/hooks/useDarkMode";
initDarkMode();
createRoot(document.getElementById("root")).render(<App />);
