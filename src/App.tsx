import React, { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { NotFound } from "./pages/NotFound";

// IMPORTAMOS NUESTRO COMPONENTE MANUAL
import { SEO } from "./components/SEO";

import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { Home } from "./components/Home";
import { AllNewsPage } from "./components/AllNewsPage";
import { GalleryPage } from "./pages/GalleryPage";
import { GalleryAlbumPage } from "./pages/GalleryAlbumPage";
import {
  AvisoLegal,
  PoliticaPrivacidad,
  PoliticaCookies,
} from "./pages/LegalPages";

const AdminPage = lazy(() => import("./pages/AdminPage"));
const boardEnabled = process.env.VERCEL_ENV !== "production";
const RotationBoard = boardEnabled ? lazy(() => import("./pages/RotationBoard")) : NotFound;

const SiteRoutes: React.FC = () => {
  const admin = useLocation().pathname === "/gestion-rayo";
  const board = useLocation().pathname === "/pizarra-rayo" && boardEnabled;
  return (
      <main className="w-full min-h-screen bg-slate-950">
        {!admin && !board && <Navbar />}

        <Routes>
          <Route path="/pizarra-rayo" element={boardEnabled ? <Suspense fallback={<div className="min-h-screen bg-slate-950" />}><RotationBoard /></Suspense> : <NotFound />} />
          <Route path="/gestion-rayo" element={<Suspense fallback={<div className="min-h-screen bg-slate-950" />}><AdminPage /></Suspense>} />
          {/* RUTA: PORTADA (HOME) */}
          <Route
            path="/"
            element={
              <>
                <SEO
                  title="CV Noáin | Escuela y Competición en Navarra"
                  description="Web oficial del Club Voleibol Noáin. Formación, escuela deportiva y equipos de competición en Noáin, Navarra. Pasión y familia."
                />
                <Home />
              </>
            }
          />

          {/* RUTA: TODAS LAS NOTICIAS */}
          <Route
            path="/noticias"
            element={
              <>
                <SEO
                  title="Noticias"
                  description="Últimas novedades, resultados y eventos del Club Voleibol Noáin."
                />
                <AllNewsPage />
              </>
            }
          />

          <Route path="/galeria" element={<><SEO title="Galería" description="Revive las jornadas del CV Noáin en imágenes. Fotos de nuestros equipos infantil, cadete, juvenil y sénior." /><GalleryPage /></>} />
          <Route path="/galeria/:albumId" element={<GalleryAlbumPage />} />

          <Route path="/aviso-legal" element={<AvisoLegal />} />
          <Route path="/privacidad" element={<PoliticaPrivacidad />} />
          <Route path="/cookies" element={<PoliticaCookies />} />

          <Route path="*" element={<NotFound />} />
        </Routes>

        {!admin && !board && <Footer />}
      </main>
  );
};

const App: React.FC = () => <Router><SiteRoutes /></Router>;
export default App;
