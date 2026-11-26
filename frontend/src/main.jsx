// ── Punto de entrada del frontend ────────────────────────────────
// Monta React con el enrutador y el contexto de sesión (AuthProvider).

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import "./tema.css"; // apariencia final: va después de index.css para poder sobreescribirla
import App from "./App.jsx";
import { AuthProvider } from "./auth/AuthContext.jsx";

// AuthProvider va dentro de BrowserRouter para poder navegar a /login.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
