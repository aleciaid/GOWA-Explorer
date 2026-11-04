import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/layout";
import { BuilderPage } from "@/pages/builder";
import { ConnectServerPage } from "@/pages/connect";
import { DashboardPage } from "@/pages/dashboard";
import { DocsPage } from "@/pages/docs";
import { EndpointManagerPage } from "@/pages/endpoints";
import { ExplorerPage } from "@/pages/explorer";
import { HistoryPage } from "@/pages/history";
import { SettingsPage } from "@/pages/settings";
import { AppProvider, useApp } from "@/state/app";
import "./index.css";

function Guard({ children }: { children: React.ReactNode }) {
  const { server } = useApp();
  if (!server) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<ConnectServerPage />} />
        <Route element={<Guard><AppLayout /></Guard>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/explorer" element={<ExplorerPage />} />
          <Route path="/builder" element={<BuilderPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/endpoints" element={<EndpointManagerPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>,
);
