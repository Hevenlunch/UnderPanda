import { renderToString } from "react-dom/server";
import App from "../src/App";

export function renderHome() {
  return renderToString(<App />);
}
