import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "material-icons/iconfont/filled.css";
import "material-icons/iconfont/outlined.css";
import "./styles/app.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { CloudGate } from "./components/CloudGate";
import { ToastProvider } from "./components/ui";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <CloudGate>
          <App />
        </CloudGate>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
