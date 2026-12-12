import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Disc,
  Heart,
  Mic,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Video,
} from "lucide-react";
import {
  useMusica,
  obtenerPortada,
  formatearTiempo,
} from "../conponents/MusicaContext";

// Ajusta esta ruta a la de tu Playlist
const RUTA_PLAYLIST = "/playlist";

// ---------- Vistas ----------
type Vista = "disco" | "video" | "letra";

const OPCIONES: { id: Vista; etiqueta: string; Icono: typeof Disc }[] = [
  { id: "disco", etiqueta: "Disco", Icono: Disc },
  { id: "video", etiqueta: "Video", Icono: Video },
  { id: "letra", etiqueta: "Letra", Icono: Mic },
];

function leerVistaGuardada(): Vista {
  try {
    const guardada = localStorage.getItem("musica_vista");
    if (guardada === "disco" || guardada === "video" || guardada === "letra") return guardada;
    // Compatibilidad: antes solo existía el botón de letra
    if (localStorage.getItem("musica_letra") === "1") return "letra";
  } catch {
    /* sin almacenamiento */
  }
  return "disco";
}

// ---------- Letras (LRCLIB: gratis, sin API key) ----------
interface LineaLetra {
  t: number;
  texto: string;
}

interface Letra {
  sincronizada: LineaLetra[] | null;
  plana: string | null;
}

// Se guarda lo ya buscado para no repetir la petición al volver a la canción
const cacheLetras = new Map<string, Letra | null>();

// "[01:23.45] texto" -> { t: 83.45, texto }
function parsearLRC(lrc: string): LineaLetra[] {
  const lineas: LineaLetra[] = [];
  for (const cruda of lrc.split("\n")) {
    const marcas = [...cruda.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (marcas.length === 0) continue;
    const texto = cruda.replace(/\[[^\]]*\]/g, "").trim();
    for (const m of marcas) {
      lineas.push({ t: Number(m[1]) * 60 + Number(m[2]), texto });
    }
  }
  return lineas.sort((a, b) => a.t - b.t);
}

async function buscarLetra(
  titulo: string,
  artista: string,
  signal: AbortSignal
): Promise<Letra | null> {
  const base = "https://lrclib.net/api/search";
  const enc = encodeURIComponent;
  const intentos = [
    `${base}?track_name=${enc(titulo)}&artist_name=${enc(artista)}`,
    `${base}?q=${enc(`${titulo} ${artista}`)}`,
  ];

  for (const url of intentos) {
    const res = await fetch(url, { signal });
    if (!res.ok) continue;
    const lista = await res.json();
    if (!Array.isArray(lista) || lista.length === 0) continue;

    const elegida =
      lista.find((x: any) => x.syncedLyrics) ??
      lista.find((x: any) => x.plainLyrics);
    if (!elegida) continue;

    return {
      sincronizada: elegida.syncedLyrics ? parsearLRC(elegida.syncedLyrics) : null,
      plana: elegida.plainLyrics ?? null,
    };
  }
  return null;
}

type EstadoLetra = "idle" | "cargando" | "ok" | "nada" | "error";

// ---------- Tocadiscos ----------
function Tocadiscos({
  portada,
  sonando,
  ratio,
  textoAnillo,
  onAlternar,
}: {
  portada: string | null;
  sonando: boolean;
  ratio: number;
  textoAnillo: string;
  onAlternar: () => void;
}) {
  // El brazo baja al sonar y avanza hacia el centro a medida que pasa la canción
  const anguloBrazo = sonando ? 20 + ratio * 12 : -12;

  return (
    <div className={`rp-disco-wrap ${sonando ? "rp-sonando" : ""}`}>
      <div className="rp-resplandor" />

      <div
        className="rp-disco"
        onClick={onAlternar}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onAlternar();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={sonando ? "Pausar" : "Reproducir"}
      >
        <div className="rp-giro">
          <svg className="rp-anillo" viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <path id="rpCurva" d="M 50,50 m -43,0 a 43,43 0 1,1 86,0 a 43,43 0 1,1 -86,0" />
            </defs>
            <text fontSize="2.6" fill="rgba(255,255,255,0.3)" fontFamily="ui-monospace, monospace">
              <textPath href="#rpCurva" textLength="266" lengthAdjust="spacingAndGlyphs">
                {textoAnillo}
              </textPath>
            </text>
          </svg>

          <div className="rp-etiqueta">
            {portada ? (
              // scale recorta las barras negras que trae la miniatura de YouTube
              <img src={portada} alt="" draggable={false} />
            ) : (
              <Music size={32} className="text-white/90" strokeWidth={1.5} />
            )}
          </div>
          <div className="rp-eje" />
        </div>
        <div className="rp-brillo" />
      </div>

      <div className="rp-pivote" />
      <div className="rp-brazo" style={{ transform: `rotate(${anguloBrazo}deg)` }} />
    </div>
  );
}

function Reproductor() {
  const {
    cancionActual,
    pausado,
    aleatorio,
    setAleatorio,
    repetir,
    setRepetir,
    progreso,
    alternarPausa,
    siguiente,
    anterior,
    buscarSegundo,
    entrarPantalla,
    salirPantalla,
  } = useMusica();

  // Mientras esta pantalla está abierta la ventana flotante se esconde (sigue sonando);
  // al salir vuelve como notita. useLayoutEffect evita que se vea un parpadeo.
  useLayoutEffect(() => {
    entrarPantalla();
    return () => salirPantalla();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Vista elegida (disco / video / letra) ----------
  const [vista, setVista] = useState<Vista>(leerVistaGuardada);
  const indiceVista = OPCIONES.findIndex((o) => o.id === vista);

  const elegirVista = (v: Vista) => {
    setVista(v);
    try {
      localStorage.setItem("musica_vista", v);
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
  };

  // ---------- Letra ----------
  const mostrarLetra = vista === "letra";
  const [letra, setLetra] = useState<Letra | null>(null);
  const [estadoLetra, setEstadoLetra] = useState<EstadoLetra>("idle");
  const contLetraRef = useRef<HTMLDivElement>(null);
  const lineasRef = useRef<(HTMLParagraphElement | null)[]>([]);

  // Busca la letra al abrir la vista o al cambiar de canción
  useEffect(() => {
    if (!mostrarLetra || !cancionActual) return;

    const clave = cancionActual.id;
    if (cacheLetras.has(clave)) {
      const guardada = cacheLetras.get(clave) ?? null;
      setLetra(guardada);
      setEstadoLetra(guardada ? "ok" : "nada");
      return;
    }

    const ctrl = new AbortController();
    setLetra(null);
    setEstadoLetra("cargando");

    buscarLetra(cancionActual.titulo, cancionActual.artista, ctrl.signal)
      .then((resultado) => {
        cacheLetras.set(clave, resultado);
        setLetra(resultado);
        setEstadoLetra(resultado ? "ok" : "nada");
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setEstadoLetra("error");
      });

    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrarLetra, cancionActual?.id]);

  // Línea que está sonando ahora (letra sincronizada)
  const indiceActivo = useMemo(() => {
    const lineas = letra?.sincronizada;
    if (!lineas || lineas.length === 0) return -1;
    const t = progreso.t + 0.25;
    let activo = -1;
    for (let i = 0; i < lineas.length; i++) {
      if (lineas[i].t <= t) activo = i;
      else break;
    }
    return activo;
  }, [letra, progreso.t]);

  // Mantiene la línea activa centrada dentro del panel (sin mover la página)
  useEffect(() => {
    const cont = contLetraRef.current;
    const el = lineasRef.current[indiceActivo];
    if (!cont || !el) return;
    cont.scrollTo({
      top: el.offsetTop - cont.clientHeight / 2 + el.clientHeight / 2,
      behavior: "smooth",
    });
  }, [indiceActivo, mostrarLetra]);

  // ---------- Video (copia muda y sincronizada con el audio) ----------
  const videoRef = useRef<HTMLIFrameElement>(null);
  const tiempoVideoRef = useRef<number | null>(null);
  const ultimoAjusteRef = useRef(0);
  const progresoRef = useRef(progreso);
  progresoRef.current = progreso;
  const pausadoRef = useRef(pausado);
  pausadoRef.current = pausado;

  const idVideo = cancionActual?.youtube_id ?? null;

  // El src no cambia mientras suena (si cambiara, el video se reiniciaría)
  const srcVideo = useMemo(() => {
    if (!idVideo || vista !== "video") return null;
    const inicio = Math.floor(progresoRef.current.t);
    const origen = encodeURIComponent(window.location.origin);
    return (
      `https://www.youtube.com/embed/${idVideo}?autoplay=1&mute=1&controls=0&playsinline=1` +
      `&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&enablejsapi=1` +
      `&start=${inicio}&origin=${origen}`
    );
  }, [idVideo, vista]);

  const enviarVideo = (func: string, args: unknown[] = []) => {
    videoRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "https://www.youtube.com"
    );
  };

  const alCargarVideo = () => {
    const w = videoRef.current?.contentWindow;
    if (!w) return;
    // Pide a YouTube que informe en qué segundo va el video
    w.postMessage(
      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
      "https://www.youtube.com"
    );
    const inicial = () => {
      enviarVideo("mute");
      enviarVideo(pausadoRef.current ? "pauseVideo" : "playVideo");
    };
    inicial();
    window.setTimeout(inicial, 700);
  };

  // Escucha el segundo actual del video
  useEffect(() => {
    if (vista !== "video") return;
    const alMensaje = (e: MessageEvent) => {
      if (e.origin !== "https://www.youtube.com") return;
      if (e.source !== videoRef.current?.contentWindow) return;
      let d: any = e.data;
      if (typeof d === "string") {
        try {
          d = JSON.parse(d);
        } catch {
          return;
        }
      }
      const t = d?.info?.currentTime;
      if (typeof t === "number") tiempoVideoRef.current = t;
    };
    window.addEventListener("message", alMensaje);
    return () => {
      window.removeEventListener("message", alMensaje);
      tiempoVideoRef.current = null;
    };
  }, [vista]);

  // Pausa o reanuda el video junto con el audio
  useEffect(() => {
    if (vista !== "video") return;
    enviarVideo(pausado ? "pauseVideo" : "playVideo");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pausado, vista]);

  // Si el video se desfasa del audio (o arrastras la barra), lo vuelve a alinear
  useEffect(() => {
    if (vista !== "video") return;
    const tv = tiempoVideoRef.current;
    if (tv === null) return;
    const ahora = Date.now();
    if (Math.abs(tv - progreso.t) > 1.2 && ahora - ultimoAjusteRef.current > 2500) {
      ultimoAjusteRef.current = ahora;
      enviarVideo("seekTo", [progreso.t + 0.2, true]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progreso.t, vista]);

  // ---------- Barra de progreso (se puede arrastrar) ----------
  const barraRef = useRef<HTMLDivElement>(null);
  const [arrastrando, setArrastrando] = useState<number | null>(null);

  const ratioDesde = (clientX: number) => {
    const rect = barraRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
  };

  const alBajarBarra = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (progreso.d <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastrando(ratioDesde(e.clientX));
  };
  const alMoverBarra = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (arrastrando === null) return;
    setArrastrando(ratioDesde(e.clientX));
  };
  const alSoltarBarra = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (arrastrando === null) return;
    buscarSegundo(ratioDesde(e.clientX) * progreso.d);
    setArrastrando(null);
  };

  const ratioBarra =
    arrastrando !== null
      ? arrastrando
      : progreso.d > 0
      ? Math.min(progreso.t / progreso.d, 1)
      : 0;
  const tiempoMostrado = arrastrando !== null ? arrastrando * progreso.d : progreso.t;

  const portada = obtenerPortada(cancionActual?.youtube_id ?? null);

  // Texto que da la vuelta al disco: "TÍTULO · ARTISTA · ..."
  const textoAnillo = useMemo(() => {
    if (!cancionActual) return "";
    const base = `${cancionActual.titulo} · ${cancionActual.artista} · `.toUpperCase();
    let s = base;
    while (s.length < 44) s += base;
    return s;
  }, [cancionActual?.titulo, cancionActual?.artista]);

  return (
    <section
      className="relative min-h-screen overflow-hidden bg-[#0E0E12] px-5 pt-6 text-white sm:px-6"
      style={{
        minHeight: "100dvh",
        paddingBottom: "calc(8rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap');
        .fuente-elegante { font-family: 'Playfair Display', Georgia, serif; }

        @keyframes repro-in {
          from { opacity: 0; transform: translateY(10px) scale(.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .repro-in { animation: repro-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) both; }

        .letra-panel::-webkit-scrollbar { display: none; }
        .letra-panel { scrollbar-width: none; }

        /* ----- Tocadiscos ----- */
        .rp-disco-wrap {
          position: relative;
          aspect-ratio: 1 / 1;
          width: min(calc(var(--rp-alto) - 1rem), calc(100vw - 5.5rem));
        }
        .rp-resplandor {
          position: absolute;
          inset: -22%;
          background: radial-gradient(circle, rgba(255, 77, 141, 0.2), transparent 62%);
          opacity: 0.4;
          transition: opacity 1s;
          pointer-events: none;
        }
        .rp-sonando .rp-resplandor { opacity: 1; }

        .rp-disco {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          cursor: pointer;
          outline: none;
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
        }
        .rp-disco:focus-visible .rp-giro { box-shadow: 0 0 0 3px rgba(255, 126, 182, 0.8); }
        .rp-giro {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: repeating-radial-gradient(circle at 50% 50%, #101012 0 2px, #1d1d21 2px 4px);
          box-shadow: 0 30px 60px -18px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.06) inset;
          animation: rpGira 6s linear infinite;
          animation-play-state: paused;
        }
        .rp-sonando .rp-giro { animation-play-state: running; }
        @keyframes rpGira { to { transform: rotate(360deg); } }

        /* Reflejo que no gira (como la luz sobre un vinilo real) */
        .rp-brillo {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          pointer-events: none;
          background: conic-gradient(
            from 25deg,
            transparent 0 18%,
            rgba(255, 255, 255, 0.13) 25%,
            transparent 32% 68%,
            rgba(255, 255, 255, 0.09) 75%,
            transparent 82%
          );
        }
        .rp-anillo { position: absolute; inset: 0; width: 100%; height: 100%; }

        .rp-etiqueta {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 50%;
          aspect-ratio: 1 / 1;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          overflow: hidden;
          background: radial-gradient(circle at 40% 35%, #ff7eb6, #c2255c 85%);
          box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.5), 0 4px 16px rgba(0, 0, 0, 0.55);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .rp-etiqueta img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transform: scale(1.4);
        }
        .rp-etiqueta::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: radial-gradient(circle, transparent 58%, rgba(0, 0, 0, 0.3));
        }
        .rp-eje {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 5%;
          aspect-ratio: 1 / 1;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: #0e0e12;
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.12);
          z-index: 2;
        }

        /* Brazo: el ángulo lo controla React (baja al sonar y avanza con la canción) */
        .rp-brazo {
          position: absolute;
          left: 94%;
          top: 2%;
          width: 3.2%;
          height: 68%;
          border-radius: 9999px;
          background: linear-gradient(90deg, #9ca3af, #e5e7eb, #6b7280);
          transform-origin: 50% 4%;
          transition: transform 1s cubic-bezier(0.4, 0, 0.2, 1);
          z-index: 5;
          pointer-events: none;
          box-shadow: 0 6px 10px rgba(0, 0, 0, 0.35);
        }
        .rp-brazo::after {
          content: "";
          position: absolute;
          bottom: -4%;
          left: -60%;
          width: 220%;
          height: 9%;
          border-radius: 3px;
          background: #d1d5db;
        }
        .rp-pivote {
          position: absolute;
          left: 91%;
          top: 0.2%;
          width: 9%;
          aspect-ratio: 1 / 1;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 30%, #e5e7eb, #4b5563);
          box-shadow: 0 4px 8px rgba(0, 0, 0, 0.4);
          z-index: 6;
          pointer-events: none;
        }

        @media (prefers-reduced-motion: reduce) {
          .repro-in { animation: none !important; }
          .rp-giro { animation: none !important; }
          .rp-brazo, .rp-resplandor { transition: none; }
        }
      `}</style>

      {/* Fondo: un toque de color de la portada sobre negro neutro */}
      {portada ? (
        <img
          src={portada}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full scale-150 object-cover opacity-30 blur-3xl"
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#FF4D8D]/10 to-transparent" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0E0E12]/40 via-[#0E0E12]/80 to-[#0E0E12]" />

      <div className="relative mx-auto max-w-md">
        <Link
          to={RUTA_PLAYLIST}
          className="mb-5 inline-flex items-center gap-2 text-sm text-[#C7C7D3] transition hover:text-white"
        >
          <ArrowLeft size={18} />
          Volver a Playlist
        </Link>

        {!cancionActual ? (
          /* ---------- Nada sonando ---------- */
          <div className="repro-in mt-16 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[#FF4D8D]/10">
              <Music size={34} className="text-[#FF7EB6]" />
            </div>
            <p className="fuente-elegante text-xl">No hay nada sonando</p>
            <p className="mt-2 text-sm text-[#C7C7D3]">
              Elige una canción de la playlist para empezar.
            </p>
            <Link
              to={RUTA_PLAYLIST}
              className="mt-6 inline-block rounded-full bg-[#FF4D8D] px-6 py-3 font-semibold text-white transition hover:bg-[#E63A79]"
            >
              Ir a la playlist
            </Link>
          </div>
        ) : (
          <div className="repro-in">
            {/* ---------- Selector de vista ---------- */}
            <div
              role="tablist"
              aria-label="Cómo ver la canción"
              className="relative grid grid-cols-3 rounded-full border border-white/10 bg-white/[0.06] p-1"
            >
              <span
                aria-hidden
                className="absolute bottom-1 left-1 top-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-[#FF4D8D] shadow-lg shadow-[#FF4D8D]/30 transition-transform duration-300"
                style={{
                  transform: `translateX(${indiceVista * 100}%)`,
                  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
              {OPCIONES.map(({ id, etiqueta, Icono }) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={vista === id}
                  onClick={() => elegirVista(id)}
                  className={`relative z-10 flex items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-semibold transition-colors active:scale-95 ${
                    vista === id ? "text-white" : "text-[#9A9AA6] hover:text-white"
                  }`}
                >
                  <Icono size={16} />
                  {etiqueta}
                </button>
              ))}
            </div>

            {/* ---------- Escenario (misma altura en las 3 vistas, sin saltos) ---------- */}
            <div
              key={vista}
              className="repro-in mt-5 flex items-center justify-center"
              style={
                {
                  "--rp-alto": "min(19.5rem, 46dvh)",
                  height: "var(--rp-alto)",
                } as CSSProperties
              }
            >
              {/* Disco */}
              {vista === "disco" && (
                <Tocadiscos
                  portada={portada}
                  sonando={!pausado}
                  ratio={ratioBarra}
                  textoAnillo={textoAnillo}
                  onAlternar={alternarPausa}
                />
              )}

              {/* Video */}
              {vista === "video" && (
                <div
                  className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-black/60"
                  style={{ width: "min(100%, calc(var(--rp-alto) * 1.7778))" }}
                >
                  {srcVideo ? (
                    <>
                      <iframe
                        key={srcVideo}
                        ref={videoRef}
                        src={srcVideo}
                        title={`Video de ${cancionActual.titulo}`}
                        allow="autoplay; encrypted-media; picture-in-picture"
                        onLoad={alCargarVideo}
                        className="pointer-events-none absolute inset-0 h-full w-full"
                      />
                      {/* Capa para pausar o reanudar tocando el video */}
                      <button
                        type="button"
                        onClick={alternarPausa}
                        className="absolute inset-0 grid place-items-center"
                        aria-label={pausado ? "Reproducir" : "Pausar"}
                      >
                        {pausado && (
                          <span className="grid h-14 w-14 place-items-center rounded-full bg-black/55 backdrop-blur-sm">
                            <Play size={26} fill="white" className="ml-1" />
                          </span>
                        )}
                      </button>
                    </>
                  ) : (
                    <p className="flex h-full items-center justify-center px-6 text-center text-sm text-[#C7C7D3]">
                      Esta canción no tiene video.
                    </p>
                  )}
                </div>
              )}

              {/* Letra */}
              {vista === "letra" && (
                <div className="h-full w-full overflow-hidden rounded-3xl border border-white/10 bg-black/30 backdrop-blur-sm">
                  {estadoLetra === "cargando" && (
                    <p className="flex h-full items-center justify-center text-sm text-[#C7C7D3]">
                      Buscando la letra...
                    </p>
                  )}
                  {estadoLetra === "nada" && (
                    <p className="flex h-full items-center justify-center px-8 text-center text-sm text-[#C7C7D3]">
                      No encontré la letra de esta canción.
                    </p>
                  )}
                  {estadoLetra === "error" && (
                    <p className="flex h-full items-center justify-center px-8 text-center text-sm text-red-300">
                      No se pudo cargar la letra. Revisa tu conexión.
                    </p>
                  )}

                  {estadoLetra === "ok" && letra?.sincronizada && (
                    <div
                      ref={contLetraRef}
                      className="letra-panel relative h-full overflow-y-auto px-5 text-center"
                      style={{
                        maskImage:
                          "linear-gradient(to bottom, transparent, black 18%, black 82%, transparent)",
                        WebkitMaskImage:
                          "linear-gradient(to bottom, transparent, black 18%, black 82%, transparent)",
                      }}
                    >
                      <div className="h-28" aria-hidden />
                      {letra.sincronizada.map((linea, i) => (
                        <p
                          key={`${linea.t}-${i}`}
                          ref={(el) => {
                            lineasRef.current[i] = el;
                          }}
                          onClick={() => buscarSegundo(linea.t)}
                          className={`fuente-elegante cursor-pointer py-1.5 leading-snug transition-all duration-300 ${
                            i === indiceActivo
                              ? "text-xl font-bold text-white"
                              : "text-lg text-white/35 hover:text-white/60"
                          }`}
                        >
                          {linea.texto || "♪"}
                        </p>
                      ))}
                      <div className="h-28" aria-hidden />
                    </div>
                  )}

                  {estadoLetra === "ok" && !letra?.sincronizada && letra?.plana && (
                    <div className="letra-panel h-full overflow-y-auto px-6 py-6 text-center">
                      <p className="whitespace-pre-line text-base leading-relaxed text-white/85">
                        {letra.plana}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {vista === "letra" && estadoLetra === "ok" && (
              <p className="mt-2 text-center text-[10px] text-[#8E8E9A]">Letra de LRCLIB</p>
            )}

            {/* ---------- Título y artista ---------- */}
            <div className="mt-6 min-w-0">
              <h1 className="fuente-elegante truncate text-[clamp(1.6rem,7.5vw,2.25rem)] font-bold leading-tight tracking-tight">
                {cancionActual.titulo}
              </h1>
              <p className="truncate text-lg font-medium text-[#FF7EB6]">
                {cancionActual.artista}
              </p>
            </div>

            {cancionActual.motivo && (
              <p className="mt-2 flex items-center gap-2 text-sm text-[#C7C7D3]">
                <Heart size={14} className="shrink-0 text-[#FF7EB6]" fill="#FF7EB6" />
                <span className="truncate">{cancionActual.motivo}</span>
              </p>
            )}

            {/* ---------- Progreso ---------- */}
            <div className="mt-6">
              <div
                ref={barraRef}
                onPointerDown={alBajarBarra}
                onPointerMove={alMoverBarra}
                onPointerUp={alSoltarBarra}
                onPointerCancel={() => setArrastrando(null)}
                className="relative flex h-6 cursor-pointer select-none items-center"
                style={{ touchAction: "none" }}
                role="slider"
                aria-label="Progreso de la canción"
                aria-valuemin={0}
                aria-valuemax={Math.round(progreso.d)}
                aria-valuenow={Math.round(tiempoMostrado)}
              >
                <div className="h-1.5 w-full rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-[#FF4D8D]"
                    style={{ width: `${ratioBarra * 100}%` }}
                  />
                </div>
                <div
                  className="absolute h-4 w-4 -translate-x-1/2 rounded-full bg-[#FF4D8D] shadow-md shadow-black/50"
                  style={{ left: `${ratioBarra * 100}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-xs tabular-nums text-[#C7C7D3]">
                <span>{formatearTiempo(tiempoMostrado)}</span>
                <span>{formatearTiempo(progreso.d)}</span>
              </div>
            </div>

            {/* ---------- Controles ---------- */}
            <div className="mt-4 flex items-center justify-between">
              <button
                onClick={() => setAleatorio(!aleatorio)}
                className={`p-2 transition ${
                  aleatorio ? "text-[#FF7EB6]" : "text-[#8E8E9A] hover:text-white"
                }`}
                aria-label="Modo aleatorio"
                aria-pressed={aleatorio}
              >
                <Shuffle size={24} />
              </button>

              <button
                onClick={anterior}
                className="p-2 text-white transition hover:text-[#FF7EB6] active:scale-90"
                aria-label="Anterior"
              >
                <SkipBack size={30} fill="currentColor" />
              </button>

              <button
                onClick={alternarPausa}
                className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-[#FF4D8D] shadow-xl shadow-[#FF4D8D]/40 transition hover:scale-105 hover:bg-[#E63A79] active:scale-95"
                aria-label={pausado ? "Reproducir" : "Pausar"}
              >
                {pausado ? (
                  <Play size={32} fill="white" className="ml-1" />
                ) : (
                  <Pause size={32} fill="white" />
                )}
              </button>

              <button
                onClick={siguiente}
                className="p-2 text-white transition hover:text-[#FF7EB6] active:scale-90"
                aria-label="Siguiente"
              >
                <SkipForward size={30} fill="currentColor" />
              </button>

              <button
                onClick={() => setRepetir(!repetir)}
                className={`p-2 transition ${
                  repetir ? "text-[#FF7EB6]" : "text-[#8E8E9A] hover:text-white"
                }`}
                aria-label={repetir ? "Repetir esta canción: activado" : "Repetir esta canción"}
                aria-pressed={repetir}
              >
                {repetir ? <Repeat1 size={24} /> : <Repeat size={24} />}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default Reproductor;