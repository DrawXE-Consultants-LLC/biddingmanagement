import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import { AuthProvider } from "./auth/AuthContext";
import PlatformAdminApp from "./PlatformAdminApp";
import "./admin.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PlatformAdminApp />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
