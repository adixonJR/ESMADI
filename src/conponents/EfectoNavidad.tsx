import {
  memo,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { useSilenciado } from "../lib/Sonido.js";
import navidad1 from "../assets/navidad1.mp3";
import navidad2 from "../assets/navidad2.mp3";

/* ───────────── Estado global del efecto (nieve + música + luces) ───────────── */

const CLAVE = "efecto-navidad";
const CLAVE_LUCES = "efecto-navidad-luces";
const CLAVE_PISTA = "efecto-navidad-pista";
const CLAVE_NIEVE = "efecto-navidad-nieve";
const PISTAS = [navidad1, navidad2];
const VOLUMEN = 0.5;

export type ModoLuces = "parpadeo" | "secuencia" | "fijas";
const MODOS: ModoLuces[] = ["parpadeo", "secuencia", "fijas"];
export const NOMBRE_MODO_LUCES: Record<ModoLuces, string> = {
  parpadeo: "Parpadeo",
  secuencia: "Secuencia",
  fijas: "Fijas",
};

export type CantidadNieve = "poca" | "normal" | "mucha";
const NIVELES: CantidadNieve[] = ["poca", "normal", "mucha"];

/* Cuántas partículas dibuja cada nivel */
const CONFIG_NIEVE: Record<
  CantidadNieve,
  { copos: number; bolas: number; estrellas: number; aurora: boolean }
> = {
  poca: { copos: 8, bolas: 12, estrellas: 8, aurora: false },
  normal: { copos: 18, bolas: 26, estrellas: 16, aurora: false },
  mucha: { copos: 36, bolas: 48, estrellas: 28, aurora: true },
};

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function guardar(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    /* noop */
  }
}

/* Si nunca eligió, se decide según qué tan potente es el celular */
function nivelInicial(): CantidadNieve {
  const guardado = NIVELES.find((n) => n === leer(CLAVE_NIEVE));
  if (guardado) return guardado;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const flojo =
    (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4;
  return flojo ? "poca" : "normal";
}

const modoGuardado = leer(CLAVE_LUCES);
let activo = leer(CLAVE) === "1";
let modoLuces: ModoLuces = MODOS.find((m) => m === modoGuardado) ?? "parpadeo";
let nieve: CantidadNieve = nivelInicial();
let nieveManual = leer(CLAVE_NIEVE) !== null; /* si ya eligió, no se toca solo */
let pista = Number(leer(CLAVE_PISTA)) === 1 ? 1 : 0;
let mudo = false;
let reproductor: HTMLAudioElement | null = null;
const oyentes = new Set<() => void>();

function suscribir(fn: () => void) {
  oyentes.add(fn);
  return () => {
    oyentes.delete(fn);
  };
}

function avisar() {
  oyentes.forEach((fn) => fn());
}

/* Un solo reproductor, en bucle con la pista elegida */
function obtenerReproductor(): HTMLAudioElement {
  if (!reproductor) {
    const r = new Audio(PISTAS[pista]);
    r.volume = VOLUMEN;
    r.muted = mudo;
    r.loop = true;
    r.preload = "none";
    reproductor = r;
  }
  return reproductor;
}

function ajustarMudo(valor: boolean) {
  mudo = valor;
  if (reproductor) reproductor.muted = valor;
}

/* En iPhone el viento por inclinación necesita permiso, y solo se puede pedir dentro de un toque */
function pedirPermisoMovimiento() {
  try {
    const D = (
      window as unknown as {
        DeviceOrientationEvent?: { requestPermission?: () => Promise<string> };
      }
    ).DeviceOrientationEvent;
    D?.requestPermission?.().catch(() => {});
  } catch {
    /* noop */
  }
}

/* Llamar desde un toque (onClick) para que el navegador deje sonar la música */
export function alternarEfectoNavidad() {
  activo = !activo;
  guardar(CLAVE, activo ? "1" : "0");
  if (activo) {
    obtenerReproductor().play().catch(() => {});
    pedirPermisoMovimiento();
  } else {
    reproductor?.pause();
  }
  avisar();
}

export function siguienteModoLuces() {
  modoLuces = MODOS[(MODOS.indexOf(modoLuces) + 1) % MODOS.length];
  guardar(CLAVE_LUCES, modoLuces);
  avisar();
}

/* Llamar desde un toque: cambia la canción y la reproduce al instante */
export function elegirPista(n: number) {
  const nueva = n === 1 ? 1 : 0;
  if (nueva === pista) return;
  pista = nueva;
  guardar(CLAVE_PISTA, String(pista));
  if (reproductor) {
    reproductor.src = PISTAS[pista];
    if (activo) reproductor.play().catch(() => {});
  }
  avisar();
}

export function elegirNieve(n: CantidadNieve) {
  if (n === nieve) return;
  nieve = n;
  nieveManual = true;
  guardar(CLAVE_NIEVE, n);
  avisar();
}

export function useEfectoNavidad() {
  return useSyncExternalStore(
    suscribir,
    () => activo,
    () => false
  );
}

export function useModoLuces(): ModoLuces {
  return useSyncExternalStore(
    suscribir,
    () => modoLuces,
    () => "parpadeo" as ModoLuces
  );
}

export function usePista(): number {
  return useSyncExternalStore(
    suscribir,
    () => pista,
    () => 0
  );
}

export function useNieve(): CantidadNieve {
  return useSyncExternalStore(
    suscribir,
    () => nieve,
    () => "normal" as CantidadNieve
  );
}

/* Mide los FPS unos segundos al encender el efecto; si va lento y la persona
   no eligió nada, baja la nieve un nivel solo (sin guardarlo) */
function useAjusteAutomatico(encendido: boolean) {
  useEffect(() => {
    if (!encendido || nieveManual || nieve === "poca") return;
    let raf = 0;
    let inicio = 0;
    let frames = 0;

    const medir = (t: number) => {
      if (!inicio) inicio = t;
      frames++;
      const pasado = t - inicio;
      if (pasado < 3000) {
        raf = requestAnimationFrame(medir);
        return;
      }
      /* >4.5 s = la pestaña estuvo oculta, no cuenta */
      const fps = pasado > 4500 ? 60 : (frames * 1000) / pasado;
      inicio = 0;
      frames = 0;
      if (fps < 40 && !nieveManual && nieve !== "poca") {
        nieve = NIVELES[NIVELES.indexOf(nieve) - 1];
        avisar();
        raf = requestAnimationFrame(medir); /* vuelve a medir por si aún va lento */
      }
    };
    raf = requestAnimationFrame(medir);
    return () => cancelAnimationFrame(raf);
  }, [encendido]);
}

/* ───────────── Datos de los visuales ───────────── */

const COLORES_LUCES = ["#EF4444", "#FBBF24", "#22C55E", "#F472B6", "#60A5FA"];
const NUM_LUCES = 18;
const ALTURA_MONTON = 30; /* altura máxima (px) del montón de nieve del suelo */
const SEGUNDOS_MONTON = 120; /* en cuánto tiempo llega a su altura máxima */

/* Cada 3ª luz tiene un adorno colgando: bola o bastón */
const COLORES_BOLAS = ["#EF4444", "#FBBF24", "#60A5FA"];
const ADORNOS = Array.from({ length: NUM_LUCES }, (_, i) =>
  i % 3 === 1
    ? {
        tipo: Math.floor(i / 3) % 2 === 0 ? ("bola" as const) : ("baston" as const),
        color: COLORES_BOLAS[Math.floor(i / 3) % COLORES_BOLAS.length],
        largo: 6 + ((i * 5) % 9),
        delay: (i * 310) % 2400,
      }
    : null
);

/* Copos ❄ de 8 a 23px, todos blancos con distinta opacidad */
const COPOS = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37 + 5) % 100,
  size: 8 + ((i * 5) % 16),
  dur: 8000 + ((i * 900) % 5000),
  delay: (i * 650) % 6000,
  dx: (i % 2 ? 1 : -1) * (15 + ((i * 11) % 35)),
  op: 0.6 + ((i * 7) % 5) * 0.08,
}));

/* Bolas de nieve de 3 a 14px */
const BOLAS = Array.from({ length: 48 }, (_, i) => ({
  left: (i * 53 + 11) % 100,
  size: 3 + ((i * 7) % 12),
  dur: 7000 + ((i * 1300) % 6000),
  delay: (i * 480) % 7000,
  dx: (i % 2 ? -1 : 1) * (10 + ((i * 13) % 40)),
  op: 0.45 + ((i * 3) % 6) * 0.09,
}));

/* Estrellitas del fondo */
const ESTRELLAS = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 29 + 7) % 100,
  top: (i * 17 + 3) % 55,
  size: 1 + (i % 3) * 0.8,
  dur: 2500 + ((i * 370) % 3000),
  delay: (i * 430) % 3000,
}));

/* ───────────── Piezas ───────────── */

/* Fondo: brillos de colores y estrellitas (capa transparente porque las páginas pintan su propio fondo) */
const Fondo = memo(function Fondo({
  estrellas,
  aurora,
}: {
  estrellas: number;
  aurora: boolean;
}) {
  return (
    <div className="nv-fondo" aria-hidden="true">
      {aurora && <div className="nv-aurora" />}
      {ESTRELLAS.slice(0, estrellas).map((s, i) => (
        <span
          key={i}
          className="nv-estrella"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            animationDuration: `${s.dur}ms`,
            animationDelay: `-${s.delay}ms`,
          }}
        />
      ))}
    </div>
  );
});

interface Trineo {
  id: number;
  top: number;
  dur: number;
  inverso: boolean;
}
interface Fugaz {
  id: number;
  left: number;
  top: number;
}

/* Trineo de Santa con renos (cada 40–70 s) y estrellas fugaces (cada 12–25 s) */
function Cielo() {
  const [trineo, setTrineo] = useState<Trineo | null>(null);
  const [fugaces, setFugaces] = useState<Fugaz[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    const timers: number[] = [];
    const luego = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const lanzarTrineo = () => {
      const dur = 9000 + Math.random() * 3000;
      setTrineo({ id: ++id, top: 12 + Math.random() * 20, dur, inverso: Math.random() < 0.5 });
      luego(() => setTrineo(null), dur + 300);
      luego(lanzarTrineo, 40000 + Math.random() * 30000);
    };

    const lanzarFugaz = () => {
      const f: Fugaz = { id: ++id, left: 8 + Math.random() * 60, top: 4 + Math.random() * 22 };
      setFugaces((p) => [...p, f]);
      luego(() => setFugaces((p) => p.filter((x) => x.id !== f.id)), 1500);
      luego(lanzarFugaz, 12000 + Math.random() * 13000);
    };

    luego(lanzarFugaz, 3000);
    luego(lanzarTrineo, 6000);
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <>
      {trineo && (
        <div
          key={trineo.id}
          className={`nv-trineo ${trineo.inverso ? "nv-inverso" : ""}`}
          style={{ top: `${trineo.top}%`, animationDuration: `${trineo.dur}ms` }}
        >
          <span className="nv-trineo-bob">
            <span className="nv-trineo-fila">
              <span>🦌</span>
              <span>🦌</span>
              <span className="nv-sled">
                🛷<span className="nv-santa">🎅</span>
              </span>
            </span>
          </span>
        </div>
      )}
      {fugaces.map((f) => (
        <span key={f.id} className="nv-fugaz" style={{ left: `${f.left}%`, top: `${f.top}%` }} />
      ))}
    </>
  );
}

interface Chispa {
  id: number;
  x: number;
  y: number;
}

/* Nieve: viento (inclinar el celular o deslizar el dedo) y copos que estallan al tocarlos */
function Nieve() {
  const lejosRef = useRef<HTMLDivElement>(null);
  const cercaRef = useRef<HTMLDivElement>(null);
  const idChispa = useRef(0);
  const [chispas, setChispas] = useState<Chispa[]>([]);
  const cfg = CONFIG_NIEVE[useNieve()];

  /* Viento: inclinación = empuje constante, deslizar = ráfaga que se va calmando.
     El bucle se duerme cuando todo está en calma y despierta con un toque o inclinación. */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let inclinacion = 0;
    let rafaga = 0;
    let actual = 0;
    let escrito = 0;
    let ultimoX: number | null = null;
    let anterior = 0;
    let raf = 0;

    const limitar = (v: number, max: number) => Math.max(-max, Math.min(max, v));

    const paso = (t: number) => {
      const dt = Math.min(0.05, (t - anterior) / 1000);
      anterior = t;
      rafaga *= Math.pow(0.5, dt / 0.6);
      const objetivo = limitar(inclinacion + rafaga, 110);
      actual += (objetivo - actual) * Math.min(1, dt * 5);
      if (Math.abs(actual - escrito) > 0.1) {
        escrito = actual;
        if (lejosRef.current) {
          lejosRef.current.style.transform = `translate3d(${actual * 0.5}px,0,0) skewX(${actual * 0.012}deg)`;
        }
        if (cercaRef.current) {
          cercaRef.current.style.transform = `translate3d(${actual}px,0,0) skewX(${actual * 0.02}deg)`;
        }
      }
      /* Si ya se calmó, el bucle se duerme */
      if (Math.abs(objetivo - actual) < 0.1 && Math.abs(rafaga) < 0.1) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(paso);
    };

    const despertar = () => {
      if (raf) return;
      anterior = performance.now();
      raf = requestAnimationFrame(paso);
    };

    const alInclinar = (e: DeviceOrientationEvent) => {
      const g = e.gamma ?? 0;
      const nueva = Math.abs(g) < 4 ? 0 : (limitar(g, 30) / 30) * 70;
      if (Math.abs(nueva - inclinacion) > 0.5) {
        inclinacion = nueva;
        despertar();
      }
    };
    const alTocar = (e: TouchEvent) => {
      ultimoX = e.touches[0]?.clientX ?? null;
    };
    const alSoltar = () => {
      ultimoX = null;
    };
    const alDeslizar = (e: TouchEvent) => {
      const x = e.touches[0]?.clientX;
      if (x === undefined) return;
      if (ultimoX !== null) {
        rafaga = limitar(rafaga + (x - ultimoX) * 0.9, 100);
        despertar();
      }
      ultimoX = x;
    };
    const alArrastrar = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.buttons === 1) {
        rafaga = limitar(rafaga + e.movementX * 0.9, 100);
        despertar();
      }
    };

    window.addEventListener("deviceorientation", alInclinar);
    window.addEventListener("touchstart", alTocar, { passive: true });
    window.addEventListener("touchmove", alDeslizar, { passive: true });
    window.addEventListener("touchend", alSoltar, { passive: true });
    window.addEventListener("pointermove", alArrastrar, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("deviceorientation", alInclinar);
      window.removeEventListener("touchstart", alTocar);
      window.removeEventListener("touchmove", alDeslizar);
      window.removeEventListener("touchend", alSoltar);
      window.removeEventListener("pointermove", alArrastrar);
    };
  }, []);

  /* Tocar un copo: estalla en chispitas y vuelve a caer desde arriba */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const alPulsar = (e: PointerEvent) => {
      const candidatos = [lejosRef.current, cercaRef.current].flatMap((w) =>
        w ? Array.from(w.children) : []
      );
      let mejor: HTMLElement | null = null;
      let mejorD = Infinity;
      for (const c of candidatos) {
        const el = c as HTMLElement;
        const r = el.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        const radio = Math.max(r.width, r.height) / 2 + 14;
        if (d <= radio && d < mejorD) {
          mejor = el;
          mejorD = d;
        }
      }
      if (!mejor) return;

      const r = mejor.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;

      mejor.style.animation = "none";
      void mejor.offsetWidth;
      mejor.style.animation = "";
      mejor.style.animationDelay = "0ms";

      const id = ++idChispa.current;
      setChispas((p) => [...p, { id, x, y }]);
      window.setTimeout(() => setChispas((p) => p.filter((c) => c.id !== id)), 750);
    };

    window.addEventListener("pointerdown", alPulsar, { passive: true });
    return () => window.removeEventListener("pointerdown", alPulsar);
  }, []);

  return (
    <>
      <div ref={lejosRef} className="nv-viento">
        {BOLAS.slice(0, cfg.bolas).map((b, i) => (
          <span
            key={i}
            className="nv-bola"
            style={
              {
                left: `${b.left}%`,
                width: b.size,
                height: b.size,
                opacity: b.op,
                "--dx": `${b.dx}px`,
                "--dur": `${b.dur}ms`,
                "--delay": `-${b.delay}ms`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div ref={cercaRef} className="nv-viento">
        {COPOS.slice(0, cfg.copos).map((c, i) => (
          <span
            key={i}
            className="nv-copo"
            style={
              {
                left: `${c.left}%`,
                fontSize: c.size,
                opacity: c.op,
                "--dx": `${c.dx}px`,
                "--dur": `${c.dur}ms`,
                "--delay": `-${c.delay}ms`,
              } as CSSProperties
            }
          >
            {"❄\uFE0E"}
          </span>
        ))}
      </div>

      {chispas.map((c) => (
        <span key={c.id} className="nv-estallido" style={{ left: c.x, top: c.y }}>
          {Array.from({ length: 8 }, (_, k) => (
            <i
              key={k}
              style={{ "--a": `${k * 45}deg`, "--r": `${22 + (k % 2) * 12}px` } as CSSProperties}
            />
          ))}
        </span>
      ))}
    </>
  );
}

/* Montoncito de nieve del suelo: crece con scaleY (sin recalcular el layout) */
function NieveAcumulada() {
  const [nivel, setNivel] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => {
      setNivel((n) => {
        const nuevo = Math.min(1, n + 5 / SEGUNDOS_MONTON);
        if (nuevo >= 1) window.clearInterval(t);
        return nuevo;
      });
    }, 5000);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div
      className="nv-monton"
      aria-hidden="true"
      style={{ height: ALTURA_MONTON, transform: `scaleY(${nivel})` }}
    >
      <svg viewBox="0 0 100 20" preserveAspectRatio="none">
        <defs>
          <linearGradient id="nvNieveSuelo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>
        <path
          d="M0 20 L0 8 Q6 2 13 7 Q20 11 28 5 Q36 0 45 6 Q54 11 62 5 Q70 1 78 6 Q87 11 94 5 Q98 3 100 6 L100 20 Z"
          fill="url(#nvNieveSuelo)"
        />
      </svg>
    </div>
  );
}

function Baston() {
  return (
    <svg viewBox="0 0 14 20" className="nv-baston" aria-hidden="true">
      <path d="M4 19 V7 a3.5 3.5 0 0 1 7 0 v1.5" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M4 19 V7 a3.5 3.5 0 0 1 7 0 v1.5"
        fill="none"
        stroke="#EF4444"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="2.2 3.1"
      />
    </svg>
  );
}

/* Luces con adornos: se montan dentro del Navbar (cuelgan de su borde y se esconden con él) */
export function LucesNavidad() {
  const modo = useModoLuces();

  return (
    <div className={`nv-luces nv-modo-${modo}`} aria-hidden="true">
      {Array.from({ length: NUM_LUCES }, (_, i) => {
        const c = COLORES_LUCES[i % COLORES_LUCES.length];
        const ad = ADORNOS[i];
        return (
          <span key={i} className="nv-gancho" style={{ marginTop: i % 2 ? 7 : 0 }}>
            <span
              className="nv-luz"
              style={
                {
                  background: c,
                  boxShadow: `0 0 10px 2px ${c}`,
                  "--d1": `${(i * 230) % 1700}ms`,
                  "--d2": `${i * 120}ms`,
                } as CSSProperties
              }
            />
            {ad && (
              <span
                className="nv-adorno"
                style={{ "--largo": `${ad.largo}px`, "--bal": `${ad.delay}ms`, "--bc": ad.color } as CSSProperties}
              >
                <span className="nv-hilo" />
                {ad.tipo === "bola" ? <span className="nv-adorno-bola" /> : <Baston />}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/* ───────────── Estilos ───────────── */

const ESTILOS = `
  .nv-capa {
    position: fixed;
    inset: 0;
    z-index: 40;
    pointer-events: none;
    overflow: hidden;
    contain: strict;
  }

  /* Fondo */
  .nv-fondo { position: absolute; inset: 0; }
  .nv-aurora {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(120% 55% at 50% -8%, rgba(34, 197, 94, 0.16), transparent 62%),
      radial-gradient(90% 45% at 100% 105%, rgba(239, 68, 68, 0.16), transparent 62%),
      radial-gradient(80% 40% at 0% 100%, rgba(244, 114, 182, 0.12), transparent 62%);
    animation: nvAurora 9s ease-in-out infinite alternate;
  }
  @keyframes nvAurora {
    from { opacity: 0.7; }
    to { opacity: 1; }
  }
  .nv-estrella {
    position: absolute;
    border-radius: 9999px;
    background: #fff;
    box-shadow: 0 0 4px rgba(255, 255, 255, 0.9);
    animation: nvTitila 3s ease-in-out infinite;
  }
  @keyframes nvTitila {
    0%, 100% { opacity: 0.12; transform: scale(0.7); }
    50% { opacity: 0.55; transform: scale(1.2); }
  }

  /* Trineo y estrella fugaz */
  .nv-trineo {
    position: absolute;
    left: 0;
    font-size: 30px;
    line-height: 1;
    white-space: nowrap;
    will-change: transform;
    animation: nvTrineo 10s linear forwards;
  }
  .nv-trineo.nv-inverso { animation-name: nvTrineoInv; }
  @keyframes nvTrineo {
    from { transform: translate3d(100vw, 0, 0); }
    to { transform: translate3d(-260px, 0, 0); }
  }
  @keyframes nvTrineoInv {
    from { transform: translate3d(-260px, 0, 0); }
    to { transform: translate3d(100vw, 0, 0); }
  }
  .nv-trineo::after {
    content: "";
    position: absolute;
    left: 100%;
    top: 55%;
    width: 150px;
    height: 3px;
    border-radius: 9999px;
    background: linear-gradient(90deg, rgba(253, 230, 138, 0.8), rgba(253, 230, 138, 0));
    filter: blur(1px);
  }
  .nv-trineo.nv-inverso::after {
    left: auto;
    right: 100%;
    background: linear-gradient(270deg, rgba(253, 230, 138, 0.8), rgba(253, 230, 138, 0));
  }
  .nv-trineo-bob {
    display: inline-block;
    filter: drop-shadow(0 0 8px rgba(253, 230, 138, 0.7));
    animation: nvBob 1.3s ease-in-out infinite alternate;
  }
  @keyframes nvBob {
    from { transform: translateY(-5px); }
    to { transform: translateY(5px); }
  }
  .nv-trineo-fila { display: inline-flex; align-items: center; }
  .nv-inverso .nv-trineo-fila { transform: scaleX(-1); }
  .nv-sled { position: relative; display: inline-block; }
  .nv-santa {
    position: absolute;
    left: 18%;
    top: -38%;
    font-size: 0.7em;
  }
  .nv-fugaz {
    position: absolute;
    width: 110px;
    height: 2px;
    border-radius: 9999px;
    background: linear-gradient(90deg, rgba(255, 255, 255, 0), #fff);
    box-shadow: 0 0 8px 1px rgba(255, 255, 255, 0.8);
    opacity: 0;
    animation: nvFugaz 1.2s ease-out forwards;
  }
  @keyframes nvFugaz {
    0% { opacity: 0; transform: translate3d(0, 0, 0) rotate(30deg); }
    15% { opacity: 1; }
    100% { opacity: 0; transform: translate3d(240px, 138px, 0) rotate(30deg); }
  }

  /* Nieve con viento */
  .nv-viento {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -35%;
    right: -35%;
    transform-origin: 50% 0;
    will-change: transform;
  }
  .nv-copo,
  .nv-bola {
    position: absolute;
    top: 0;
    will-change: transform;
    animation: nvCaida var(--dur) linear var(--delay) infinite;
  }
  .nv-copo {
    color: #fff;
    line-height: 1;
  }
  .nv-bola {
    border-radius: 9999px;
    background: radial-gradient(circle at 35% 35%, #ffffff 0%, rgba(255, 255, 255, 0.85) 55%, rgba(255, 255, 255, 0.45) 100%);
  }
  @keyframes nvCaida {
    from { transform: translate3d(0, -30px, 0); }
    to { transform: translate3d(var(--dx), 105dvh, 0); }
  }

  /* Copos que estallan */
  .nv-estallido { position: absolute; width: 0; height: 0; }
  .nv-estallido i {
    position: absolute;
    left: -2px;
    top: -2px;
    width: 4px;
    height: 4px;
    border-radius: 9999px;
    background: #fff;
    box-shadow: 0 0 6px 1px rgba(253, 230, 138, 0.95);
    animation: nvEstalla 650ms ease-out forwards;
  }
  @keyframes nvEstalla {
    from { opacity: 1; transform: rotate(var(--a)) translateX(0) scale(1.1); }
    to { opacity: 0; transform: rotate(var(--a)) translateX(var(--r)) scale(0.2); }
  }

  /* Montón de nieve del suelo */
  .nv-monton {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    transform-origin: 50% 100%;
    transition: transform 5s linear;
    will-change: transform;
  }
  .nv-monton svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  /* Luces (cuelgan del borde del Navbar) */
  .nv-luces {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 1px);
    display: flex;
    justify-content: space-between;
    padding: 0 12px;
    pointer-events: none;
  }
  .nv-luces::before {
    content: "";
    position: absolute;
    left: 12px;
    right: 12px;
    top: 5px;
    height: 1px;
    background: rgba(255, 255, 255, 0.15);
  }
  .nv-gancho { position: relative; display: block; width: 10px; }
  .nv-luz {
    position: relative;
    display: block;
    width: 10px;
    height: 10px;
    border-radius: 9999px;
  }
  .nv-modo-parpadeo .nv-luz { animation: nvLuz 1.7s ease-in-out var(--d1) infinite; }
  .nv-modo-secuencia .nv-luz { animation: nvSecuencia 2.2s linear var(--d2) infinite; }
  .nv-modo-fijas .nv-luz { animation: none; }
  @keyframes nvLuz {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.3; }
  }
  @keyframes nvSecuencia {
    0% { opacity: 0.2; transform: scale(0.8); }
    6% { opacity: 1; transform: scale(1.15); }
    26% { opacity: 1; transform: scale(1.15); }
    36% { opacity: 0.2; transform: scale(0.8); }
    100% { opacity: 0.2; transform: scale(0.8); }
  }

  /* Adornos colgando */
  .nv-adorno {
    position: absolute;
    left: 50%;
    top: 9px;
    width: 14px;
    margin-left: -7px;
    transform-origin: 50% 0;
    animation: nvBalanceo 3.2s ease-in-out var(--bal) infinite alternate;
  }
  @keyframes nvBalanceo {
    from { transform: rotate(-7deg); }
    to { transform: rotate(7deg); }
  }
  .nv-hilo {
    display: block;
    width: 1px;
    height: var(--largo);
    margin: 0 auto;
    background: rgba(255, 255, 255, 0.45);
  }
  .nv-adorno-bola {
    position: relative;
    display: block;
    width: 13px;
    height: 13px;
    margin: 0 auto;
    border-radius: 9999px;
    background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.9), var(--bc) 42%, rgba(0, 0, 0, 0.35) 120%);
    box-shadow: 0 0 8px var(--bc);
  }
  .nv-adorno-bola::before {
    content: "";
    position: absolute;
    left: 50%;
    top: -3px;
    width: 5px;
    height: 3px;
    margin-left: -2.5px;
    border-radius: 1px 1px 0 0;
    background: #fbbf24;
  }
  .nv-baston {
    display: block;
    width: 12px;
    height: 17px;
    margin: -1px auto 0;
    overflow: visible;
  }

  @media (prefers-reduced-motion: reduce) {
    .nv-copo, .nv-bola, .nv-trineo, .nv-fugaz, .nv-monton { display: none; }
    .nv-luz, .nv-adorno, .nv-estrella, .nv-aurora { animation: none !important; }
  }
`;

/* ───────────── Componente principal (montado una sola vez en App) ───────────── */

export default function EfectoNavidad() {
  const encendido = useEfectoNavidad();
  const silenciado = useSilenciado();
  const cfg = CONFIG_NIEVE[useNieve()];

  /* Si va lento y la persona no eligió nada, baja la nieve sola */
  useAjusteAutomatico(encendido);

  /* La música respeta el botón de sonido de la app */
  useEffect(() => {
    ajustarMudo(silenciado);
  }, [silenciado]);

  /* Si el efecto quedó activado de antes, la música arranca con el primer toque
     (el navegador no deja reproducir audio hasta que la persona toca algo) */
  useEffect(() => {
    if (!encendido) return;
    const r = obtenerReproductor();
    if (!r.paused) return;
    let quitar = () => {};
    r.play().catch(() => {
      const arrancar = () => {
        quitar();
        if (activo) obtenerReproductor().play().catch(() => {});
        pedirPermisoMovimiento();
      };
      const eventos = ["click", "touchend", "keydown"] as const;
      eventos.forEach((e) => window.addEventListener(e, arrancar));
      quitar = () => eventos.forEach((e) => window.removeEventListener(e, arrancar));
    });
    return () => quitar();
  }, [encendido]);

  return (
    <>
      <style>{ESTILOS}</style>
      {encendido && (
        <div className="nv-capa" aria-hidden="true">
          <Fondo estrellas={cfg.estrellas} aurora={cfg.aurora} />
          <Cielo />
          <Nieve />
          <NieveAcumulada />
        </div>
      )}
    </>
  );
}