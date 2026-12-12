import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Heart, Loader2, Pause, Play, Plus, Trash2, X } from "lucide-react";
import supabase from "../lib/supabase.js";
import { useSilenciado } from "../lib/Sonido.js";
import type { Momento } from "../lib/tipos";

/* ───────────────────────── Música generativa ─────────────────────────
   Una cajita de música suave (arpegios + colchón + eco) con un leve
   crepitar de vinilo. Se genera en el momento con Web Audio, así que no
   necesita ningún archivo .mp3. */

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/* Cmaj7 → G → Am7 → Fmaj7 */
const ACORDES = [
  { bajo: 36, notas: [60, 64, 67, 71] },
  { bajo: 43, notas: [62, 67, 71, 74] },
  { bajo: 45, notas: [60, 64, 67, 69] },
  { bajo: 41, notas: [60, 65, 69, 72] },
];
const ARPEGIO = [0, 1, 2, 3, 2, 1, 3, 2];
const PENTATONICA = [72, 74, 76, 79, 81, 84, 86];
const PASO = 60 / 68 / 2; /* una corchea a 68 bpm */
const VOLUMEN = 0.9;
const ANTICIPO = 1.5; /* segundos de notas que se programan por adelantado */

function crearMotor() {
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();

  const master = ctx.createGain();
  master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ctx.destination);

  /* Bus con eco suave (da sensación de espacio) */
  const bus = ctx.createGain();
  bus.gain.value = 0.9;
  bus.connect(master);
  const eco = ctx.createDelay(1);
  eco.delayTime.value = 0.45;
  const retro = ctx.createGain();
  retro.gain.value = 0.4;
  const filtro = ctx.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.frequency.value = 2200;
  const humedo = ctx.createGain();
  humedo.gain.value = 0.5;
  bus.connect(eco);
  eco.connect(filtro);
  filtro.connect(retro);
  retro.connect(eco);
  filtro.connect(humedo);
  humedo.connect(master);

  /* Ruido para el crepitar del vinilo */
  const ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const datos = ruido.getChannelData(0);
  for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;

  const nota = (m: number, t: number, vel: number, dur: number) => {
    const f = mtof(m);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(bus);

    const o1 = ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = f * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;
    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);

    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
  };

  const colchon = (notas: number[], t: number, dur: number) => {
    notas.forEach((m, i) => {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = mtof(m - 12);
      o.detune.value = (i - 1.5) * 4;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 700;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.022, t + 1.2);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(lp);
      lp.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  };

  const crepitar = (t: number) => {
    const s = ctx.createBufferSource();
    s.buffer = ruido;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2500;
    const g = ctx.createGain();
    g.gain.value = 0.012 + Math.random() * 0.02;
    s.connect(hp);
    hp.connect(g);
    g.connect(master);
    s.start(t, Math.random() * 0.8, 0.006 + Math.random() * 0.01);
  };

  let paso = 0;
  let proximo = 0;
  let melodia = 2;
  let timer: number | null = null;
  let parando: number | null = null;
  let mudo = false;

  const programar = () => {
    while (proximo < ctx.currentTime + ANTICIPO) {
      const ac = ACORDES[Math.floor(paso / 8) % ACORDES.length];
      const p = paso % 8;

      nota(ac.notas[ARPEGIO[p]] + 12, proximo, 0.15, 2.4);

      if (p === 0) {
        nota(ac.bajo, proximo, 0.32, 3.2);
        colchon(ac.notas, proximo, PASO * 8 + 1.5);
      }
      if (p === 4) nota(ac.bajo + 7, proximo, 0.14, 2.2);

      if ((p === 0 || p === 3 || p === 6) && Math.random() < 0.65) {
        melodia = Math.max(
          0,
          Math.min(PENTATONICA.length - 1, melodia + Math.floor(Math.random() * 5) - 2)
        );
        nota(PENTATONICA[melodia], proximo + 0.02, 0.18, 3);
      }

      if (Math.random() < 0.3) crepitar(proximo + Math.random() * PASO);

      proximo += PASO;
      paso++;
    }
  };

  const rampa = (objetivo: number, seg: number) => {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(objetivo, t + seg);
  };

  return {
    iniciar() {
      if (parando !== null) {
        window.clearTimeout(parando);
        parando = null;
      }
      ctx.resume().catch(() => {});
      rampa(mudo ? 0 : VOLUMEN, 1.5);
      if (timer === null) {
        proximo = ctx.currentTime + 0.1;
        programar();
        timer = window.setInterval(programar, 90);
      }
    },
    detener() {
      rampa(0, 0.9);
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      parando = window.setTimeout(() => {
        ctx.suspend().catch(() => {});
      }, 1100);
    },
    silenciar(valor: boolean) {
      mudo = valor;
      if (timer !== null) rampa(valor ? 0 : VOLUMEN, 0.3);
    },
    destruir() {
      if (timer !== null) window.clearInterval(timer);
      if (parando !== null) window.clearTimeout(parando);
      ctx.close().catch(() => {});
    },
  };
}

type Motor = ReturnType<typeof crearMotor>;

/* ───────────────────────── Diseño responsive ─────────────────────────
   - Celular vertical: el disco queda fijo arriba y las pistas pasan por debajo.
   - Tablet, escritorio y celular horizontal: dos columnas (disco a la izquierda).
   Las medidas del encabezado y del disco se leen en vivo, así que nada queda
   "a ojo" y todo se adapta a cualquier tamaño de pantalla. */

const DOS_COLUMNAS = "(min-width: 768px), (min-width: 600px) and (orientation: landscape)";

/* Inclinación 3D del disco según el momento que se está leyendo [rotateX, rotateY] */
const INCLINACIONES: [number, number][] = [
  [-8, 10],
  [6, -12],
  [-10, 4],
  [8, -6],
  [0, 0],
];

const ESTILOS = `
  .vn-raiz {
    --vn-header: 65px;
    --vn-escenario: 0px;
    --vn-pad: clamp(12px, 4vw, 24px);
    min-height: 100vh;
    min-height: 100dvh;
    overflow-x: clip;
    padding-left: env(safe-area-inset-left, 0px);
    padding-right: env(safe-area-inset-right, 0px);
    padding-bottom: calc(4rem + env(safe-area-inset-bottom, 0px));
  }

  /* ----- Celular vertical (una columna) ----- */
  .vn-layout {
    max-width: 64rem;
    margin: 0 auto;
    padding: 0 var(--vn-pad);
  }
  .vn-aside {
    position: sticky;
    top: var(--vn-header);
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    margin-inline: calc(-1 * var(--vn-pad));
    padding: 12px var(--vn-pad);
    background: #1b1033;
  }
  .vn-fade {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -24px;
    height: 24px;
    background: linear-gradient(#1b1033, transparent);
    pointer-events: none;
  }
  .vn-pistas { padding: 8px 0 20vh; padding-bottom: 20dvh; }
  .vn-pista {
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 28px 0;
    min-height: 340px;
    min-height: max(340px, calc(100dvh - var(--vn-header) - var(--vn-escenario) - 24px));
  }

  .vn-escena {
    position: relative;
    width: min(56vw, 280px);
    width: min(56vw, 28dvh, 280px);
    perspective: 900px;
  }
  @media (max-height: 640px) and (max-width: 767px) {
    .vn-escena { width: min(48vw, 24dvh, 220px); }
  }

  /* ----- Dos columnas: tablet, escritorio y celular horizontal ----- */
  @media (min-width: 768px), (min-width: 600px) and (orientation: landscape) {
    .vn-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      column-gap: clamp(24px, 5vw, 56px);
    }
    .vn-aside {
      align-self: start;
      height: calc(100vh - var(--vn-header));
      height: calc(100dvh - var(--vn-header));
      margin-inline: 0;
      padding: 0;
      background: transparent;
    }
    .vn-fade { display: none; }
    .vn-escena {
      width: min(36vw, 420px, calc(100vh - var(--vn-header) - 150px));
      width: min(36vw, 420px, calc(100dvh - var(--vn-header) - 150px));
    }
    .vn-pistas { padding-top: 8dvh; }
    .vn-pista {
      min-height: 360px;
      min-height: max(360px, calc(100dvh - var(--vn-header) - 40px));
    }
  }

  /* ----- Disco ----- */
  .vn-resplandor {
    position: absolute;
    inset: -28%;
    background: radial-gradient(circle, rgba(236, 72, 153, 0.25), transparent 62%);
    opacity: 0.45;
    transition: opacity 1s;
    pointer-events: none;
  }
  .vn-sonando .vn-resplandor {
    opacity: 1;
    animation: vnLatido 2.4s ease-in-out infinite;
  }
  @keyframes vnLatido {
    0%, 100% { transform: scale(0.96); }
    50% { transform: scale(1.06); }
  }

  .vn-tilt {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    transform-style: preserve-3d;
    transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
    will-change: transform;
    cursor: pointer;
    touch-action: manipulation;
    outline: none;
    -webkit-tap-highlight-color: transparent;
  }
  .vn-tilt:focus-visible .vn-giro { box-shadow: 0 0 0 3px rgba(244, 114, 182, 0.8); }
  .vn-rot {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    will-change: transform;
  }
  .vn-giro {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: repeating-radial-gradient(circle at 50% 50%, #121214 0 2px, #202024 2px 4px);
    box-shadow: 0 30px 60px -18px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.06) inset;
    animation: vnGira 7s linear infinite;
    animation-play-state: paused;
  }
  .vn-sonando .vn-giro { animation-play-state: running; }
  @keyframes vnGira { to { transform: rotate(360deg); } }

  /* Reflejo que no gira con el disco (como la luz sobre un vinilo real) */
  .vn-brillo {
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

  .vn-etiqueta {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 38%;
    aspect-ratio: 1 / 1;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    overflow: hidden;
    background: radial-gradient(circle at 40% 35%, #f472b6, #a21caf 85%);
    box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.45), 0 4px 14px rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: clamp(16px, 4vw, 34px);
  }
  .vn-etiqueta img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    animation: vnFade 0.6s ease-out;
  }
  .vn-etiqueta::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: radial-gradient(circle, transparent 55%, rgba(0, 0, 0, 0.3));
  }
  .vn-eje {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 6%;
    aspect-ratio: 1 / 1;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    background: #0b0b0d;
    box-shadow: 0 0 0 3px #1b1033;
    z-index: 2;
  }
  .vn-texto-curvo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  /* Brazo del tocadiscos: baja sobre el disco cuando suena */
  .vn-brazo {
    position: absolute;
    left: 94%;
    top: 2%;
    width: 3.2%;
    height: 68%;
    border-radius: 9999px;
    background: linear-gradient(90deg, #9ca3af, #e5e7eb, #6b7280);
    transform-origin: 50% 4%;
    transform: rotate(-12deg);
    transition: transform 1s cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 5;
    pointer-events: none;
    box-shadow: 0 6px 10px rgba(0, 0, 0, 0.35);
  }
  .vn-brazo::after {
    content: "";
    position: absolute;
    bottom: -4%;
    left: -60%;
    width: 220%;
    height: 9%;
    border-radius: 3px;
    background: #d1d5db;
  }
  .vn-sonando .vn-brazo { transform: rotate(24deg); }
  .vn-pivote {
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

  /* Reproductor */
  .vn-player { width: 100%; max-width: 24rem; margin-top: 14px; padding: 0 8px; }
  @media (max-height: 640px) and (max-width: 767px) {
    .vn-player { margin-top: 8px; }
  }

  /* Ecualizador */
  .vn-eq { display: flex; align-items: flex-end; gap: 2px; height: 14px; }
  .vn-eq i {
    display: block;
    width: 3px;
    height: 100%;
    border-radius: 2px;
    background: #f472b6;
    transform-origin: bottom;
    animation: vnEq 0.9s ease-in-out infinite;
  }
  .vn-eq i:nth-child(2) { animation-delay: -0.3s; }
  .vn-eq i:nth-child(3) { animation-delay: -0.6s; }
  @keyframes vnEq {
    0%, 100% { transform: scaleY(0.25); }
    50% { transform: scaleY(1); }
  }

  /* Lightbox */
  .vn-lightbox {
    padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px))
      max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
  }
  .vn-lightbox-card { max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); }
  .vn-lightbox-img { max-height: min(52vh, 520px); max-height: min(52dvh, 520px); }

  @keyframes vnFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes vnPop {
    from { opacity: 0; transform: translateY(12px) scale(0.96); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }

  @media (prefers-reduced-motion: reduce) {
    .vn-giro, .vn-resplandor, .vn-eq i { animation: none !important; }
    .vn-tilt, .vn-brazo { transition: none; }
  }
`;

/* ───────────────────────── Componente ───────────────────────── */

function Timeline() {
  const [momentos, setMomentos] = useState<Momento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [visibles, setVisibles] = useState<boolean[]>([]);
  const [activo, setActivo] = useState(0);
  const [sonando, setSonando] = useState(false);
  const silenciado = useSilenciado();

  const raizRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const refs = useRef<(HTMLElement | null)[]>([]);
  const pistasRef = useRef<HTMLDivElement | null>(null);
  const escenarioRef = useRef<HTMLElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const rotRef = useRef<HTMLDivElement | null>(null);
  const barraRef = useRef<HTMLDivElement | null>(null);
  const motorRef = useRef<Motor | null>(null);

  // Momento seleccionado para mostrar en grande (lightbox)
  const [momentoActivo, setMomentoActivo] = useState<Momento | null>(null);

  // Momento que se está por borrar (pide confirmación antes)
  const [momentoABorrar, setMomentoABorrar] = useState<Momento | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);

  // Trae los momentos desde Supabase
  useEffect(() => {
    const cargarMomentos = async () => {
      setCargando(true);
      const { data, error } = await supabase
        .from("momentos")
        .select("*")
        .order("orden", { ascending: true })
        .order("fecha_orden", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true });

      if (error) {
        setError(error.message);
      } else {
        setMomentos(data ?? []);
        setVisibles((data ?? []).map(() => false));
      }
      setCargando(false);
    };

    cargarMomentos();
  }, []);

  const hayContenido = !cargando && !error && momentos.length > 0;

  // Mide el encabezado y el disco para que el diseño se adapte a cualquier pantalla
  useEffect(() => {
    const raiz = raizRef.current;
    const header = headerRef.current;
    if (!raiz || !header) return;

    const medir = () => {
      raiz.style.setProperty("--vn-header", `${header.offsetHeight}px`);
      const aside = escenarioRef.current;
      if (aside) raiz.style.setProperty("--vn-escenario", `${aside.offsetHeight}px`);
    };
    medir();

    const ro = new ResizeObserver(medir);
    ro.observe(header);
    if (escenarioRef.current) ro.observe(escenarioRef.current);
    window.addEventListener("orientationchange", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("orientationchange", medir);
    };
  }, [hayContenido]);

  // Cada pista aparece una sola vez al entrar en pantalla
  useEffect(() => {
    if (momentos.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const index = Number(entry.target.getAttribute("data-index"));
          setVisibles((prev) => {
            if (prev[index]) return prev;
            const copia = [...prev];
            copia[index] = true;
            return copia;
          });
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" }
    );

    refs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [momentos]);

  // Scroll: elige el momento más cercano al centro, inclina el disco, lo gira y avanza la barra
  useEffect(() => {
    if (momentos.length === 0) return;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ticking = false;

    const actualizar = () => {
      ticking = false;
      const dosColumnas = window.matchMedia(DOS_COLUMNAS).matches;
      const altoHeader = headerRef.current?.getBoundingClientRect().bottom ?? 0;
      const bajoEscenario = dosColumnas
        ? altoHeader
        : escenarioRef.current?.getBoundingClientRect().bottom ?? altoHeader;
      const centro = bajoEscenario + (window.innerHeight - bajoEscenario) / 2;

      let mejor = 0;
      let mejorD = Infinity;
      refs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - centro);
        if (d < mejorD) {
          mejorD = d;
          mejor = i;
        }
      });
      setActivo((prev) => (prev === mejor ? prev : mejor));

      if (!reducido) {
        const [x, y] = INCLINACIONES[mejor % INCLINACIONES.length];
        if (tiltRef.current) {
          tiltRef.current.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
        }
        if (rotRef.current) {
          rotRef.current.style.transform = `rotate(${window.scrollY * 0.1}deg)`;
        }
      }

      const cont = pistasRef.current;
      if (cont && barraRef.current) {
        const r = cont.getBoundingClientRect();
        const pct = Math.min(1, Math.max(0, (centro - r.top) / r.height));
        barraRef.current.style.width = `${pct * 100}%`;
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(actualizar);
      }
    };

    actualizar();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("orientationchange", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("orientationchange", onScroll);
    };
  }, [momentos]);

  // La música respeta el botón de sonido de la app
  useEffect(() => {
    motorRef.current?.silenciar(silenciado);
  }, [silenciado]);

  // Si se bloquea el celular o se cambia de app, la música se pausa
  useEffect(() => {
    const alCambiarVisibilidad = () => {
      if (document.hidden && motorRef.current) {
        motorRef.current.detener();
        setSonando(false);
      }
    };
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => document.removeEventListener("visibilitychange", alCambiarVisibilidad);
  }, []);

  // Al salir de la página se apaga todo
  useEffect(() => {
    return () => {
      motorRef.current?.destruir();
      motorRef.current = null;
    };
  }, []);

  // Cierra con Escape (primero la confirmación, luego el lightbox) y bloquea el scroll de fondo
  useEffect(() => {
    if (!momentoActivo && !momentoABorrar) return;

    const manejarTecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (momentoABorrar) {
        if (!borrando) setMomentoABorrar(null);
      } else {
        setMomentoActivo(null);
      }
    };

    document.addEventListener("keydown", manejarTecla);
    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", manejarTecla);
      document.body.style.overflow = overflowOriginal;
    };
  }, [momentoActivo, momentoABorrar, borrando]);

  // Se llama desde un toque, que es lo que el navegador exige para dejar sonar audio
  const alternarMusica = () => {
    if (!motorRef.current) {
      try {
        motorRef.current = crearMotor();
        motorRef.current.silenciar(silenciado);
      } catch {
        return;
      }
    }
    if (sonando) {
      motorRef.current.detener();
      setSonando(false);
    } else {
      motorRef.current.iniciar();
      setSonando(true);
    }
  };

  const pedirBorrado = (momento: Momento) => {
    setErrorBorrar(null);
    setMomentoABorrar(momento);
  };

  const confirmarBorrado = async () => {
    if (!momentoABorrar) return;
    setBorrando(true);
    setErrorBorrar(null);

    const { data, error } = await supabase
      .from("momentos")
      .delete()
      .eq("id", momentoABorrar.id)
      .select();

    if (error || !data || data.length === 0) {
      setErrorBorrar(
        error?.message ?? "No se pudo borrar. Revisa los permisos de la tabla en Supabase."
      );
      setBorrando(false);
      return;
    }

    const indice = momentos.findIndex((m) => m.id === momentoABorrar.id);
    const quedan = momentos.length - 1;
    setMomentos((prev) => prev.filter((m) => m.id !== momentoABorrar.id));
    setVisibles((prev) => prev.filter((_, i) => i !== indice));
    refs.current.length = quedan;
    setActivo((a) => Math.max(0, Math.min(a, quedan - 1)));
    setMomentoActivo(null);
    setMomentoABorrar(null);
    setBorrando(false);
  };

  const actual = momentos[activo];
  const total = String(momentos.length).padStart(2, "0");

  return (
    <div ref={raizRef} className="vn-raiz bg-[#1B1033] text-white">
      <style>{ESTILOS}</style>

      {/* Encabezado */}
      <div
        ref={headerRef}
        className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/10 bg-[#1B1033]/90 px-4 pb-3 backdrop-blur"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}
      >
        <Link
          to="/nosotros"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 transition hover:bg-white/20 active:scale-90"
          aria-label="Volver a Nosotros"
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold leading-tight sm:text-lg">
            Nuestra línea del tiempo
          </h1>
          <p className="truncate text-xs text-gray-400">Lado A · cada momento, una canción</p>
        </div>
        <Link
          to="/AgregarMomento"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink-500 transition hover:bg-pink-600 active:scale-90"
          title="Agregar momento"
          aria-label="Agregar momento"
        >
          <Plus size={20} />
        </Link>
      </div>

      {/* Portada */}
      <div className="mx-auto mb-4 mt-6 max-w-2xl px-6 text-center">
        <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-pink-300">
          <Heart size={12} className="fill-pink-400 text-pink-400" />
          Lado A
        </div>
        <h2 className="mt-1.5 text-[clamp(1.4rem,5.5vw,2rem)] font-bold leading-tight">
          Nuestra historia completa
        </h2>
        <p className="mt-1.5 text-sm text-gray-400">
          Toca el disco y desplázate para revivir cada capítulo
        </p>
      </div>

      {/* Estado de carga */}
      {cargando && (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <Loader2 className="mb-3 animate-spin" size={28} />
          <p className="text-sm">Cargando momentos...</p>
        </div>
      )}

      {/* Estado de error */}
      {!cargando && error && (
        <div className="px-6 py-20 text-center">
          <p className="font-medium text-red-400">No se pudieron cargar los momentos.</p>
          <p className="mt-1 text-sm text-gray-500">{error}</p>
        </div>
      )}

      {/* Estado vacío */}
      {!cargando && !error && momentos.length === 0 && (
        <div className="px-6 py-20 text-center">
          <p className="text-gray-400">Todavía no hay momentos guardados.</p>
          <Link
            to="/AgregarMomento"
            className="mt-4 inline-block rounded-full bg-pink-500 px-6 py-2.5 text-sm font-semibold transition hover:bg-pink-600"
          >
            Agregar el primer momento
          </Link>
        </div>
      )}

      {/* Disco + pistas */}
      {hayContenido && (
        <div className="vn-layout">
          {/* Escenario: el disco se queda fijo mientras bajas */}
          <aside
            ref={escenarioRef}
            className={`vn-aside ${sonando ? "vn-sonando" : ""}`}
          >
            <div className="vn-escena">
              <div className="vn-resplandor" />

              <div
                ref={tiltRef}
                className="vn-tilt"
                onClick={alternarMusica}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    alternarMusica();
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={sonando ? "Pausar la música" : "Reproducir la música"}
              >
                <div ref={rotRef} className="vn-rot">
                  <div className="vn-giro">
                    <svg className="vn-texto-curvo" viewBox="0 0 100 100" aria-hidden="true">
                      <defs>
                        <path
                          id="vnCurva"
                          d="M 50,50 m -31,0 a 31,31 0 1,1 62,0 a 31,31 0 1,1 -62,0"
                        />
                      </defs>
                      <text
                        fontSize="3.1"
                        fill="rgba(255,255,255,0.32)"
                        fontFamily="ui-monospace, monospace"
                      >
                        <textPath href="#vnCurva" textLength="190" lengthAdjust="spacing">
                          NUESTRA HISTORIA · LADO A · NUESTRA HISTORIA · LADO A ·
                        </textPath>
                      </text>
                    </svg>

                    <div className="vn-etiqueta">
                      {actual?.imagen_url ? (
                        <img
                          key={actual.id}
                          src={actual.imagen_url}
                          alt=""
                          draggable={false}
                        />
                      ) : (
                        <span key={actual?.id}>{actual?.icono ?? "❤️"}</span>
                      )}
                    </div>
                    <div className="vn-eje" />
                  </div>
                </div>
                <div className="vn-brillo" />
              </div>

              <div className="vn-pivote" />
              <div className="vn-brazo" />
            </div>

            {/* Reproductor */}
            <div className="vn-player">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={alternarMusica}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pink-500 shadow-lg shadow-pink-500/30 transition hover:bg-pink-600 active:scale-90"
                  aria-label={sonando ? "Pausar" : "Reproducir"}
                >
                  {sonando ? (
                    <Pause size={18} className="fill-white" />
                  ) : (
                    <Play size={18} className="ml-0.5 fill-white" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-pink-300">
                    {sonando ? (
                      <>
                        <span className="vn-eq" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                        <span className="truncate">
                          {silenciado ? "Sonido en silencio" : "Sonando"}
                        </span>
                      </>
                    ) : (
                      "Toca para escuchar"
                    )}
                  </p>
                  <p className="truncate text-sm font-semibold">{actual?.titulo}</p>
                  <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-white/10">
                    <div
                      ref={barraRef}
                      className="h-full w-0 rounded-full bg-gradient-to-r from-pink-400 to-fuchsia-500"
                    />
                  </div>
                </div>

                <span className="shrink-0 text-xs tabular-nums text-white/40">
                  {String(activo + 1).padStart(2, "0")}/{total}
                </span>
              </div>
            </div>

            {/* Desvanece las pistas al pasar por debajo del disco (solo celular vertical) */}
            <div className="vn-fade" />
          </aside>

          {/* Pistas: cada momento es una canción */}
          <div ref={pistasRef} className="vn-pistas">
            {momentos.map((momento, index) => {
              const visible = visibles[index];
              const inclinada = index % 2 === 0 ? -1.2 : 1.2;

              return (
                <section
                  key={momento.id}
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  data-index={index}
                  className="vn-pista"
                  style={{
                    opacity: visible ? 1 : 0,
                    transform: visible ? "translateY(0)" : "translateY(40px)",
                    transition:
                      "opacity 0.8s ease, transform 0.8s cubic-bezier(0.2, 0.7, 0.3, 1)",
                  }}
                >
                  <div className="flex items-center gap-2 font-mono text-xs tracking-[0.15em] text-pink-400">
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <span className="h-px w-6 bg-pink-400/40" />
                    <span className="font-sans font-semibold tracking-normal">
                      {momento.fecha}
                    </span>
                    <button
                      type="button"
                      onClick={() => pedirBorrado(momento)}
                      className="-my-2 -mr-2 ml-auto grid h-10 w-10 place-items-center rounded-full text-white/35 transition hover:bg-red-500/15 hover:text-red-400 active:scale-90"
                      title="Borrar momento"
                      aria-label={`Borrar el momento ${momento.titulo}`}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  <h3 className="mt-2 flex items-center gap-2 text-[clamp(1.4rem,5.5vw,2rem)] font-bold leading-tight">
                    <span>{momento.icono}</span>
                    <span className="min-w-0 break-words">{momento.titulo}</span>
                  </h3>

                  {momento.imagen_url && (
                    <button
                      type="button"
                      onClick={() => setMomentoActivo(momento)}
                      className="group relative mt-4 block w-full max-w-sm cursor-zoom-in rounded-2xl border border-white/10 bg-white/[0.07] p-2 text-left shadow-xl shadow-black/30 transition active:scale-[0.98] md:max-w-md"
                      style={{ transform: `rotate(${inclinada}deg)` }}
                      title="Ver momento"
                    >
                      <img
                        src={momento.imagen_url}
                        alt={momento.titulo}
                        className="aspect-[4/3] max-h-[50vh] w-full rounded-xl object-cover transition duration-300 group-hover:brightness-90"
                        style={{ maxHeight: "50dvh" }}
                        loading="lazy"
                      />
                    </button>
                  )}

                  <p className="mt-4 max-w-md break-words text-sm leading-relaxed text-gray-300 sm:text-base">
                    {momento.descripcion}
                  </p>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Final del lado A */}
      {hayContenido && (
        <div className="mx-auto mt-4 max-w-5xl border-t border-white/10 px-6 pt-12 text-center">
          <h3 className="text-2xl font-light italic text-pink-300">Fin del lado A</h3>
          <p className="mt-1 text-xs text-gray-500">Y lo que falta por escribir…</p>
          <Link
            to="/nosotros"
            className="mt-6 inline-block rounded-full bg-pink-500 px-8 py-3 font-bold transition hover:bg-pink-600 active:scale-95"
          >
            ← Volver a Nosotros
          </Link>
        </div>
      )}

      {/* Lightbox: imagen en grande con fondo distorsionado (blur) */}
      {momentoActivo && (
        <div
          className="vn-lightbox fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md"
          style={{ animation: "vnFade 0.2s ease-out" }}
          onClick={() => setMomentoActivo(null)}
        >
          <div
            className="vn-lightbox-card relative w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-[#241539] shadow-2xl"
            style={{ animation: "vnPop 0.25s ease-out" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMomentoActivo(null)}
              className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/50 transition hover:bg-black/70 active:scale-90"
              title="Cerrar"
              aria-label="Cerrar"
            >
              <X size={18} />
            </button>

            {momentoActivo.imagen_url && (
              <img
                src={momentoActivo.imagen_url}
                alt={momentoActivo.titulo}
                className="vn-lightbox-img w-full bg-black/40 object-contain"
              />
            )}

            <div className="p-5 sm:p-6">
              <span className="text-xs font-semibold text-pink-400 sm:text-sm">
                {momentoActivo.fecha}
              </span>
              <h3 className="mt-1 flex items-center gap-2 text-xl font-bold sm:text-2xl">
                <span>{momentoActivo.icono}</span>
                {momentoActivo.titulo}
              </h3>
              <p className="mt-2 break-words text-sm leading-relaxed text-gray-300 sm:text-base">
                {momentoActivo.descripcion}
              </p>
              <button
                type="button"
                onClick={() => pedirBorrado(momentoActivo)}
                className="mt-5 inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20 active:scale-95"
              >
                <Trash2 size={15} />
                Borrar momento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación para borrar */}
      {momentoABorrar && (
        <div
          className="vn-lightbox fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-md"
          style={{ animation: "vnFade 0.2s ease-out" }}
          onClick={() => {
            if (!borrando) setMomentoABorrar(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="vn-borrar-titulo"
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#241539] p-6 text-center shadow-2xl"
            style={{ animation: "vnPop 0.25s ease-out" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-red-500/15 text-red-400">
              <Trash2 size={22} />
            </div>
            <h3 id="vn-borrar-titulo" className="mt-4 text-lg font-bold">
              ¿Borrar este momento?
            </h3>
            <p className="mt-1.5 break-words text-sm text-gray-300">
              {momentoABorrar.icono} {momentoABorrar.titulo}
            </p>
            <p className="mt-1 text-xs text-gray-500">Esta acción no se puede deshacer.</p>

            {errorBorrar && (
              <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {errorBorrar}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setMomentoABorrar(null)}
                disabled={borrando}
                className="h-11 flex-1 rounded-full bg-white/10 text-sm font-semibold transition hover:bg-white/20 active:scale-95 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarBorrado}
                disabled={borrando}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-red-500 text-sm font-semibold transition hover:bg-red-600 active:scale-95 disabled:opacity-60"
              >
                {borrando ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                {borrando ? "Borrando..." : "Borrar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Timeline;