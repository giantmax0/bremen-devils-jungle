import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { StrictMode } from "react";

import Admin from "./pages/Admin";
import Home from "./pages/Home";
import Join from "./pages/Join";
import NotFound from "./pages/NotFound";
import Player from "./pages/Player";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/ThemeProvider";
import AdminJoinLinks from "./components/AdminJoinLinks";
import { AdminAccess, PlayerAccess, PlayerSession } from "./components/GameAccess";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider defaultTheme="system" storageKey="admin-ui-theme">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PlayerSession><Home /></PlayerSession>} />
          <Route path="admin" element={<AdminAccess><Admin /></AdminAccess>} />
          <Route path="admin/join-links" element={<AdminAccess><AdminJoinLinks /></AdminAccess>} />
          <Route path="join" element={<PlayerSession><Join /></PlayerSession>} />
          <Route path="player/:playerId" element={<PlayerSession><PlayerAccess><Player /></PlayerAccess></PlayerSession>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Toaster />
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);
