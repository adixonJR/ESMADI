import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import supabase from "./lib/supabase.js";

//////////////////// COMPONENTES //////////////////////

import Navbar from "./conponents/navbar";
import Footer from "./conponents/footer";
import Metas from "./conponents/metas";
import Timeline from "./conponents/timeline";
import Album from "./conponents/album";
import Perfil from "./conponents/perfil";
import Cartas from "./conponents/cartas";
import LoadingScreen from "./conponents/loading";
import Playlist from "./conponents/Playlist";
import CapsulaDelTiempo from "./conponents/CapsulaDelTiempo";
import Floo from "./conponents/floo";
import AgregarMomento from "./conponents/AgregarMomento";
import Login from "./conponents/Login";
import Comidas from "./conponents/Comidas";
import PeliculasSeries from "./conponents/PeliculasSeries";
import Figura from "./conponents/Figura";
import Reproductor from "./conponents/Reproductor.js";
import RetrocesoSeguro from "./conponents/RetrocesoSeguro";
import EfectoNavidad from "./conponents/EfectoNavidad.js";

//////////////////// MUSICA //////////////////////

import { MusicaProvider, useMusica } from "./conponents/MusicaContext.js";

//////////////////// NOTIFICACIONES //////////////////////

import { escucharCartas } from "./utils/notificaciones.js";

//////////////////// FECHAS //////////////////////

import SanValentin from "./fechas/SanValentin";
import Aniversario from "./fechas/Aniversario";
import ArbolDeNavidad from "./fechas/ArbolDeNavidad.js";
import CalendarioAdviento from "./fechas/CalendarioAdviento.js";

//////////////////// PAGES //////////////////////

import Inicio from "./pages/inicio";
import Juegos from "./pages/juegos";
import Chispa from "./pages/chispa";
import Progreso from "./pages/progreso";
import Nosotros from "./pages/nosotros";
import Fechas from "./pages/fechas";

// Estos dos valores deben ser iguales a los del navbar (MARGEN_SUPERIOR y ALTO_FILA).
// Si cambias el navbar, cambia también estos para que no quede espacio de más.
const MARGEN_SUPERIOR_NAVBAR = "max(env(safe-area-inset-top, 0px), 6px)";
const ALTO_NAVBAR = 48 + 1; // fila de 48px + 1px del borde inferior

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  // Control global de la música (el reproductor vive en MusicaProvider)
  const { detener } = useMusica();

  // Revisa si ya existe una sesión guardada (localStorage) al montar la app
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setSessionChecked(true);
    });

    // Escucha cambios de sesión: login, logout, refresh de token
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Detiene la música al cerrar sesión
  useEffect(() => {
    if (sessionChecked && !session) detener();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, sessionChecked]);

  // Pide permiso y escucha cartas nuevas cuando hay sesión iniciada
  useEffect(() => {
    if (session) escucharCartas();
  }, [session]);

  // Solo navega cuando la animación de carga terminó Y ya sabemos si hay sesión.
  // "replace" evita ensuciar el historial al retroceder.
  useEffect(() => {
    if (loading || !sessionChecked) return;

    const enLogin = location.pathname.toLowerCase() === "/login";

    if (session && enLogin) {
      navigate("/", { replace: true });
    } else if (!session && !enLogin) {
      navigate("/Login", { replace: true });
    }
  }, [loading, sessionChecked, session, location.pathname, navigate]);

  if (loading || !sessionChecked) {
    return <LoadingScreen onFinish={() => setLoading(false)} soundEnabled />;
  }

  // Rutas donde NO se mostrará el footer
  const rutasSinFooter = ["/album", "/juegos/chispa", "/Login"];

  // Rutas donde NO se mostrará el navbar
  const rutasSinNavbar = ["/Login"];

  const ocultarFooter = rutasSinFooter.some((ruta) =>
    location.pathname.toLowerCase().startsWith(ruta.toLowerCase())
  );

  const ocultarNavbar = rutasSinNavbar.some((ruta) =>
    location.pathname.toLowerCase().startsWith(ruta.toLowerCase())
  );

  return (
    <div className="min-h-dvh bg-[#1B1033] text-white">
      <RetrocesoSeguro />
      <EfectoNavidad />
      {!ocultarNavbar && <Navbar />}

      <main
        className="pb-24"
        style={{
          // El contenido empieza justo debajo del navbar, sin hueco
          paddingTop: ocultarNavbar
            ? 0
            : `calc(${MARGEN_SUPERIOR_NAVBAR} + ${ALTO_NAVBAR}px)`,
        }}
      >
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/metas" element={<Metas />} />
          <Route path="/juegos" element={<Juegos />} />
          <Route path="/juegos/chispa" element={<Chispa />} />
          <Route path="/progreso" element={<Progreso />} />
          <Route path="/nosotros" element={<Nosotros />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/album" element={<Album />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/cartas" element={<Cartas />} />
          <Route path="/playlist" element={<Playlist />} />
          <Route path="/capsula-del-tiempo" element={<CapsulaDelTiempo />} />
          <Route path="/fechas" element={<Fechas />} />
          <Route path="/SanValentin" element={<SanValentin />} />
          <Route path="/Aniversario" element={<Aniversario />} />
          <Route path="/floo" element={<Floo />} />
          <Route path="/ArbolDeNavidad" element={<ArbolDeNavidad />} />
          <Route path="/CalendarioAdviento" element={<CalendarioAdviento />} />
          <Route path="/AgregarMomento" element={<AgregarMomento />} />
          <Route path="/Login" element={<Login />} />
          <Route path="/Comidas" element={<Comidas />} />
          <Route path="/PeliculasSeries" element={<PeliculasSeries />} />
          <Route path="/Figura" element={<Figura />} />
          <Route path="/Reproductor" element={<Reproductor />} />
        </Routes>
      </main>

      {!ocultarFooter && <Footer />}
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <MusicaProvider>
        <AppContent />
      </MusicaProvider>
    </BrowserRouter>
  );
}

export default App;