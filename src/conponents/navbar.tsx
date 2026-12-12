import {
  ArrowLeft,
  Flame,
  Menu,
  X,
  Volume2,
  VolumeX,
  Settings,
  Vibrate,
  Bell,
  BellOff,
  Moon,
  Globe,
  UserCog,
  HelpCircle,
  LogOut,
  ChevronRight,
  Snowflake,
  Lightbulb,
  Music2,
} from "lucide-react";
import { useState, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import supabase from "../lib/supabase.js";
import { alternarSilencio, useSilenciado } from "../lib/Sonido.js";
import onOffSound from "../assets/OnOff.mp3";
import {
  alternarEfectoNavidad,
  useEfectoNavidad,
  LucesNavidad,
  useModoLuces,
  siguienteModoLuces,
  NOMBRE_MODO_LUCES,
  elegirPista,
  usePista,
  elegirNieve,
  useNieve,
  type CantidadNieve,
} from "./EfectoNavidad";

// Espacio entre el borde de arriba y el contenido del navbar.
// Mientras más bajo el número, más arriba queda. Si el celular ya reserva
// espacio para la barra de estado, se usa ese valor automáticamente.
// Si la hora o la batería tapan los botones, sube este número (por ejemplo a 20px).
const MARGEN_SUPERIOR = "max(env(safe-area-inset-top, 0px), 6px)";

// Alto de la fila con el menú, el título y el sonido (antes 64px).
const ALTO_FILA = 48;

// Duración (ms) de la animación del panel y curva suave (frena al final).
const DURACION_MENU = 500;
const CURVA_MENU = "cubic-bezier(0.22, 1, 0.36, 1)";

/* Para que cada elemento del menú entre uno tras otro: style={orden(n)} */
const orden = (n: number) => ({ "--i": n }) as CSSProperties;

/* Gorrito de Santa que se pone sobre la llama cuando el efecto navideño está activo */
function GorroSanta() {
  return (
    <svg
      viewBox="0 0 24 20"
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 -top-[9px] h-[13px] w-[16px] -translate-x-[35%] rotate-[14deg] drop-shadow"
    >
      <path d="M3 17 C4 8 10 2 18 4 C17 8 17 13 21 17 Z" fill="#EF4444" />
      <rect x="1.5" y="14.5" width="21" height="5" rx="2.5" fill="#FFFFFF" />
      <circle cx="19.5" cy="4" r="3.2" fill="#FFFFFF" />
    </svg>
  );
}

/* Interruptor: la bolita se desliza y el fondo cambia de color con suavidad.
   Está FUERA de Navbar a propósito: si se define dentro, React lo recrea en cada
   render y la animación se corta. */
function Toggle({ activo }: { activo: boolean }) {
  return (
    <span
      className={`relative block h-6 w-10 shrink-0 rounded-full transition-colors duration-300 ${
        activo ? "bg-pink-500" : "bg-white/20"
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-300 ${
          activo ? "translate-x-4" : "translate-x-0"
        }`}
        style={{ transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)" }}
      />
    </span>
  );
}

/* Fila con botones de solo iconos para elegir una opción */
function FilaIconos<T extends string | number>({
  icono,
  titulo,
  opciones,
  valor,
  onElegir,
}: {
  icono: ReactNode;
  titulo: string;
  opciones: { id: T; etiqueta: string; contenido: ReactNode }[];
  valor: T;
  onElegir: (id: T) => void;
}) {
  return (
    <div className="flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white">
      <span className="flex items-center gap-2">
        {icono}
        {titulo}
      </span>
      <div className="flex gap-1">
        {opciones.map((o) => (
          <button
            key={String(o.id)}
            onClick={() => onElegir(o.id)}
            aria-label={o.etiqueta}
            aria-pressed={valor === o.id}
            className={`h-9 min-w-9 px-2 rounded-lg flex items-center justify-center gap-0.5 transition-all duration-200 active:scale-90 ${
              valor === o.id
                ? "bg-pink-500 border border-pink-300/40 text-white"
                : "bg-white/5 border border-white/10 text-white/50"
            }`}
          >
            {o.contenido}
          </button>
        ))}
      </div>
    </div>
  );
}

function Navbar() {
  // Estado global: silencia TODA la app (audio y video)
  const silenciado = useSilenciado();
  const sound = !silenciado;

  // Estado global: nieve + luces + música navideña
  const efectoNavidad = useEfectoNavidad();
  const modoLuces = useModoLuces();
  const pistaActual = usePista();
  const cantidadNieve = useNieve();

  const [vibracion, setVibracion] = useState(true);
  const [notificaciones, setNotificaciones] = useState(true);
  const [visible, setVisible] = useState(true);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [cerrandoSesion, setCerrandoSesion] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const lastScrollY = useRef(0);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      const diff = currentY - lastScrollY.current;

      if (currentY <= 0) {
        setVisible(true);
      } else if (diff > 4) {
        setVisible(false);
      } else if (diff < -4) {
        setVisible(true);
      }

      lastScrollY.current = currentY;

      if (stopTimer.current) clearTimeout(stopTimer.current);
      stopTimer.current = setTimeout(() => {
        setVisible(true);
      }, 200);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (stopTimer.current) clearTimeout(stopTimer.current);
    };
  }, []);

  // Con el menú abierto no se puede mover la página de atrás
  useEffect(() => {
    if (!menuAbierto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [menuAbierto]);

  const enJuego = location.pathname.startsWith("/juegos/chispa");

  let titulo = "Chispa";
  let volverA = "/juegos";

  if (location.pathname === "/juegos/chispa") {
    titulo = "Configurar partida";
    volverA = "/juegos";
  } else if (location.pathname === "/juegos/chispa/jugar") {
    titulo = "Chispa";
    volverA = "/juegos/chispa";
  }

  const reproducirOnOff = () => {
    const audio = new Audio(onOffSound);
    audio.play().catch((e) => console.warn("No se pudo reproducir el audio:", e));
  };

  const handleSonido = () => {
    if (silenciado) {
      // Al activar: primero se quita el silencio y luego suena
      alternarSilencio();
      reproducirOnOff();
    } else {
      // Al silenciar: primero suena y luego se silencia
      reproducirOnOff();
      alternarSilencio();
    }
  };

  const handleVibracion = () => {
    // Vibra tanto al activar como al desactivar (si el celular lo permite)
    navigator.vibrate?.(200);
    if (!silenciado) reproducirOnOff();
    setVibracion(!vibracion);
  };

  const handleNotificaciones = () => {
    if (!silenciado) reproducirOnOff();
    setNotificaciones(!notificaciones);
  };

  const handleEfectoNavidad = () => {
    // La música arranca dentro de este toque (el celular no deja reproducir audio sin un toque)
    alternarEfectoNavidad();
    if (!silenciado) reproducirOnOff();
  };

  const handleModoLuces = () => {
    siguienteModoLuces();
    if (!silenciado) reproducirOnOff();
  };

  const handleCerrarSesion = async () => {
    setCerrandoSesion(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error("Error cerrando sesión:", error);
      }
    } catch (err) {
      console.error("Error cerrando sesión:", err);
    } finally {
      setCerrandoSesion(false);
      setMenuAbierto(false);
      navigate("/Login");
    }
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 flex justify-center bg-[#1a0f2ecc] backdrop-blur-xl border-b border-white/10 transition-transform duration-300 ease-in-out ${
          visible ? "translate-y-0" : "-translate-y-full"
        }`}
        style={{
          paddingTop: MARGEN_SUPERIOR,
        }}
      >
        <style>{`
          @keyframes flame-flicker {
            0%, 100% {
              transform: scale(1) rotate(-2deg);
              filter: drop-shadow(0 0 4px rgba(251, 146, 60, 0.7));
            }
            25% {
              transform: scale(1.08) rotate(2deg);
              filter: drop-shadow(0 0 8px rgba(249, 115, 22, 0.9));
            }
            50% {
              transform: scale(0.95) rotate(-1deg);
              filter: drop-shadow(0 0 5px rgba(251, 146, 60, 0.6));
            }
            75% {
              transform: scale(1.05) rotate(1deg);
              filter: drop-shadow(0 0 9px rgba(236, 72, 153, 0.8));
            }
          }
          .flame-icon {
            animation: flame-flicker 1.8s ease-in-out infinite;
            transform-origin: center bottom;
          }
          @keyframes title-glow {
            0%, 100% {
              filter: drop-shadow(0 0 6px rgba(236, 72, 153, 0.35));
            }
            50% {
              filter: drop-shadow(0 0 12px rgba(249, 115, 22, 0.45));
            }
          }
          .chispa-title {
            animation: title-glow 3s ease-in-out infinite;
          }
        `}</style>

        {/* Animaciones del menú lateral */}
        <style>{`
          /* Cada elemento entra deslizándose desde la izquierda, uno tras otro */
          @keyframes menuItemIn {
            from { opacity: 0; transform: translateX(-18px); }
            to { opacity: 1; transform: translateX(0); }
          }
          .menu-abierto .menu-item {
            animation: menuItemIn 450ms ${CURVA_MENU} backwards;
            animation-delay: calc(var(--i, 0) * 35ms + 100ms);
          }

          /* El título y la X del encabezado */
          @keyframes menuHeaderIn {
            from { opacity: 0; transform: translateY(-6px); }
            to { opacity: 1; transform: translateY(0); }
          }
          @keyframes menuXIn {
            from { opacity: 0; transform: rotate(-90deg) scale(0.5); }
            to { opacity: 1; transform: rotate(0) scale(1); }
          }
          .menu-abierto .menu-titulo {
            animation: menuHeaderIn 400ms ${CURVA_MENU} 120ms backwards;
          }
          .menu-abierto .menu-cerrar {
            animation: menuXIn 450ms ${CURVA_MENU} 150ms backwards;
          }

          /* Quien prefiere menos movimiento solo ve un fundido */
          @media (prefers-reduced-motion: reduce) {
            .menu-abierto .menu-item,
            .menu-abierto .menu-titulo,
            .menu-abierto .menu-cerrar {
              animation: none;
            }
          }
        `}</style>

        <div
          className="w-full max-w-[560px] px-4 flex items-center justify-between"
          style={{ height: ALTO_FILA }}
        >
          {enJuego ? (
            <button onClick={() => navigate(volverA)} className="p-2 -ml-2">
              <ArrowLeft size={20} />
            </button>
          ) : (
            <button
              onClick={() => setMenuAbierto(true)}
              className="p-2 -ml-2 transition active:scale-90"
              aria-label="Abrir menú de configuración"
            >
              <Menu size={22} />
            </button>
          )}

          <div className="flex items-center gap-1.5 chispa-title">
            <h1
              className={`font-extrabold tracking-tight bg-gradient-to-r from-pink-500 via-orange-400 to-pink-400 bg-clip-text text-transparent ${
                enJuego && titulo !== "Chispa" ? "text-lg" : "text-xl"
              }`}
            >
              {enJuego ? titulo : "Chispa"}
            </h1>
            {(!enJuego || titulo === "Chispa") && (
              <span className="relative inline-flex">
                <Flame
                  size={20}
                  className="flame-icon text-orange-400 fill-orange-500/40"
                />
                {efectoNavidad && <GorroSanta />}
              </span>
            )}
          </div>

          <button
            onClick={handleSonido}
            className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center active:scale-90 transition"
            aria-label={sound ? "Silenciar la app" : "Activar el sonido"}
          >
            {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
        </div>

        {/* Luces navideñas colgando del borde del navbar */}
        {efectoNavidad && <LucesNavidad />}
      </header>

      {/* Overlay: se funde suavemente */}
      <div
        onClick={() => setMenuAbierto(false)}
        className={`fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm transition-opacity ${
          menuAbierto ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        style={{
          transitionDuration: `${DURACION_MENU}ms`,
          transitionTimingFunction: "ease-out",
        }}
      />

      {/* Panel de configuración */}
      <aside
        aria-hidden={!menuAbierto}
        className={`fixed top-0 left-0 bottom-0 z-[70] w-80 max-w-[85%] bg-[#1a0f2e] border border-l-0 border-white/10 rounded-r-3xl overflow-y-auto overscroll-contain transition-[transform,box-shadow] will-change-transform ${
          menuAbierto
            ? "menu-abierto translate-x-0 shadow-[8px_0_40px_rgba(0,0,0,0.5)]"
            : "-translate-x-full shadow-none"
        }`}
        style={{
          transitionDuration: `${DURACION_MENU}ms`,
          transitionTimingFunction: CURVA_MENU,
        }}
      >
        <div
          className="sticky top-0 z-10 flex items-center justify-between px-4 border-b border-white/10 bg-[#1a0f2e]"
          style={{
            paddingTop: MARGEN_SUPERIOR,
            height: `calc(${MARGEN_SUPERIOR} + ${ALTO_FILA}px)`,
          }}
        >
          <div className="menu-titulo flex items-center gap-2">
            <Settings size={18} className="text-pink-400" />
            <span className="font-bold text-white">Configuración</span>
          </div>
          <button
            onClick={() => setMenuAbierto(false)}
            className="menu-cerrar p-2 -mr-2 transition active:scale-90"
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-6 pb-8">
          {/* Preferencias */}
          <div className="flex flex-col gap-2">
            <span
              className="menu-item text-xs font-semibold uppercase tracking-wide text-white/40 px-1"
              style={orden(0)}
            >
              Preferencias
            </span>

            <button
              onClick={handleSonido}
              style={orden(1)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
                Sonido
              </span>
              <Toggle activo={sound} />
            </button>

            <button
              onClick={handleVibracion}
              style={orden(2)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                <Vibrate size={18} />
                Vibración
              </span>
              <Toggle activo={vibracion} />
            </button>

            <button
              onClick={handleNotificaciones}
              style={orden(3)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                {notificaciones ? <Bell size={18} /> : <BellOff size={18} />}
                Notificaciones
              </span>
              <Toggle activo={notificaciones} />
            </button>

            <button
              onClick={handleEfectoNavidad}
              style={orden(4)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                <Snowflake size={18} />
                Efecto navideño
              </span>
              <Toggle activo={efectoNavidad} />
            </button>

            {efectoNavidad && (
              <div className="menu-item flex flex-col gap-2" style={orden(5)}>
                <button
                  onClick={handleModoLuces}
                  className="flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
                >
                  <span className="flex items-center gap-2">
                    <Lightbulb size={18} />
                    Luces
                  </span>
                  <span className="flex items-center gap-1 text-white/50 text-xs">
                    {NOMBRE_MODO_LUCES[modoLuces]}
                    <ChevronRight size={16} />
                  </span>
                </button>

                <FilaIconos<number>
                  icono={<Music2 size={18} />}
                  titulo="Música"
                  valor={pistaActual}
                  onElegir={elegirPista}
                  opciones={[
                    {
                      id: 0,
                      etiqueta: "Música 1",
                      contenido: (
                        <>
                          <Music2 size={14} />
                          <span className="text-xs font-bold">1</span>
                        </>
                      ),
                    },
                    {
                      id: 1,
                      etiqueta: "Música 2",
                      contenido: (
                        <>
                          <Music2 size={14} />
                          <span className="text-xs font-bold">2</span>
                        </>
                      ),
                    },
                  ]}
                />

                <FilaIconos<CantidadNieve>
                  icono={<Snowflake size={18} />}
                  titulo="Nieve"
                  valor={cantidadNieve}
                  onElegir={elegirNieve}
                  opciones={[
                    { id: "poca", etiqueta: "Poca nieve", contenido: <Snowflake size={14} /> },
                    {
                      id: "normal",
                      etiqueta: "Nieve normal",
                      contenido: (
                        <>
                          <Snowflake size={14} />
                          <Snowflake size={14} />
                        </>
                      ),
                    },
                    {
                      id: "mucha",
                      etiqueta: "Mucha nieve",
                      contenido: (
                        <>
                          <Snowflake size={14} />
                          <Snowflake size={14} />
                          <Snowflake size={14} />
                        </>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            <button
              style={orden(6)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                <Moon size={18} />
                Tema
              </span>
              <span className="flex items-center gap-1 text-white/50 text-xs">
                Oscuro
                <ChevronRight size={16} />
              </span>
            </button>

            <button
              style={orden(7)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                <Globe size={18} />
                Idioma
              </span>
              <span className="flex items-center gap-1 text-white/50 text-xs">
                Español
                <ChevronRight size={16} />
              </span>
            </button>
          </div>

          {/* Cuenta */}
          <div className="flex flex-col gap-2">
            <span
              className="menu-item text-xs font-semibold uppercase tracking-wide text-white/40 px-1"
              style={orden(8)}
            >
              Cuenta
            </span>

            <button
              onClick={() => {
                setMenuAbierto(false);
                navigate("/perfil");
              }}
              style={orden(9)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                <UserCog size={18} />
                Editar perfil
              </span>
              <ChevronRight size={16} className="text-white/40" />
            </button>
          </div>

          {/* Soporte */}
          <div className="flex flex-col gap-2">
            <span
              className="menu-item text-xs font-semibold uppercase tracking-wide text-white/40 px-1"
              style={orden(10)}
            >
              Soporte
            </span>

            <button
              style={orden(11)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition text-sm text-white"
            >
              <span className="flex items-center gap-2">
                <HelpCircle size={18} />
                Ayuda
              </span>
              <ChevronRight size={16} className="text-white/40" />
            </button>

            <button
              onClick={handleCerrarSesion}
              disabled={cerrandoSesion}
              style={orden(12)}
              className="menu-item flex items-center justify-between px-3 py-3 rounded-xl bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 hover:border-red-500/30 transition text-sm text-red-400 disabled:opacity-60"
            >
              <span className="flex items-center gap-2">
                <LogOut size={18} />
                {cerrandoSesion ? "Cerrando sesión..." : "Cerrar sesión"}
              </span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Navbar;