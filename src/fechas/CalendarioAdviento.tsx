import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Crown, Sparkles, Heart, Lock, X, Gift, Ticket as TicketIcon } from "lucide-react";

/* ───────────────────────── AJUSTES ───────────────────────── */

const ANIO = 2026;

/* Para probar: pon un número del 1 al 24 y se abrirán todas las puertitas hasta ese día.
   Déjalo en null para que use la fecha real. */
const DIA_DE_PRUEBA = null as number | null;

const CLAVE_GUARDADO = `adviento-princesita-${ANIO}`;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

/* ───────────────────────── SORPRESAS ─────────────────────────
   Una por día (la posición 0 es el día 1). Cámbialas por las tuyas. */

interface Sorpresa {
  emoji: string;
  tipo: string;
  titulo: string;
  texto: string;
}

const sorpresas: Sorpresa[] = [
  {
    emoji: "👑",
    tipo: "Mensaje",
    titulo: "Se abre el reino",
    texto:
      "Hoy empieza la cuenta regresiva, princesita. Durante 24 días vas a abrir una puertita cada día, y detrás de cada una hay algo hecho solo para ti.",
  },
  {
    emoji: "🤗",
    tipo: "Cupón",
    titulo: "Abrazo eterno",
    texto:
      "Válido por un abrazo de esos largos y sin prisa, donde el mundo se apaga un ratito. Canjéalo cuando quieras.",
  },
  {
    emoji: "💌",
    tipo: "Mensaje",
    titulo: "Lo que veo en ti",
    texto:
      "Me encanta cómo te ríes cuando crees que nadie te mira. Eso, justo eso, es de mis cosas favoritas del mundo.",
  },
  {
    emoji: "🎬",
    tipo: "Cupón",
    titulo: "Noche de película",
    texto:
      "Tú eliges la película, yo pongo la atencion que necesites. Y no voy a quejarme del final, lo prometo.",
  },
  {
    emoji: "🌟",
    tipo: "Deseo",
    titulo: "Un deseo para ti",
    texto:
      "Que este diciembre te llene de cosas bonitas, de calma y de gente que te quiera tan bien como yo.",
  },
  {
    emoji: "🧸",
    tipo: "Reto",
    titulo: "Reto de cariñitos",
    texto:
      "Hoy me debes tres besos en tres lugares distintos. Tú decides dónde. Yo solo obedezco.",
  },
  {
    emoji: "🍫",
    tipo: "Cupón",
    titulo: "Dulce de la suerte",
    texto:
      "Hoy te debo un chocolate o el dulce que quieras. Cuando lo cobres, pide también un abrazo, que va incluido.",
  },
  {
    emoji: "🎶",
    tipo: "Canción",
    titulo: "Nuestra canción de hoy",
    texto:
      "Busca una canción que te recuerde a nosotros y mándamela. Yo haré lo mismo, y mañana comparamos cuál ganó.",
  },
  {
    emoji: "🌙",
    tipo: "Mensaje",
    titulo: "Buenas noches, princesita",
    texto:
      "Estemos lejos o cerca mandar un texto largote muy bonito diciendo todo lo que amas ",
  },
  {
    emoji: "💆‍♀️",
    tipo: "Cupón",
    titulo: "Masajito de reina",
    texto:
      "Válido por un masaje de espalda de 10 minutos. Sin reclamos y con mucho cariño.",
  },
  {
    emoji: "📸",
    tipo: "Recuerdo",
    titulo: "Foto del día",
    texto:
      "Elige la foto que más te guste de nosotros y ponla de historia con una frace bonita.",
  },
  {
    emoji: "✨",
    tipo: "Poema",
    titulo: "Versos cortitos",
    texto:
      "Si el cielo tuviera tu mirada,\nno haría falta ninguna estrella.\nMe basta con verte a mi lado\npara saber que la noche es bella.",
  },
  {
    emoji: "🍪",
    tipo: "Reto",
    titulo: "Misión dulce",
    texto:
      "Elijan juntos una receta o un postre para estas fiestas. Tú mandas, yo soy tu ayudante oficial.",
  },
  {
    emoji: "🎀",
    tipo: "Mensaje",
    titulo: "Tres cosas que admiro",
    texto:
      "Tu forma de cuidar a los demás, tu ternura, y lo valiente que eres aunque a veces no lo creas.",
  },
  {
    emoji: "🍦",
    tipo: "Cupón",
    titulo: "Antojo concedido",
    texto:
      "Tienes derecho a un antojo de tu elección. Yo lo consigo, o al menos lo intento con muchísimo esfuerzo.",
  },
  {
    emoji: "🗺️",
    tipo: "Pregunta",
    titulo: "Pregunta para soñar",
    texto:
      "¿Cuál sería nuestro viaje perfecto? Cuéntame todo: el lugar, qué comeríamos y qué haríamos el primer día.",
  },
  {
    emoji: "🃏",
    tipo: "Cupón",
    titulo: "Comodín de perdón",
    texto:
      "Válido por una disculpa aceptada sin discusión, por si algún día me equivoco. Úsalo con sabiduría, princesita.",
  },
  {
    emoji: "🌹",
    tipo: "Mensaje",
    titulo: "Gracias",
    texto:
      "Gracias por quedarte, por la paciencia, por las risas y por los días difíciles que hemos pasado juntos. Contigo todo pesa menos.",
  },
  {
    emoji: "🎮",
    tipo: "Reto",
    titulo: "Duelo de reyes",
    texto:
      "Entren a Juegos y jueguen una ronda de Chispa. Respondan con sinceridad, que aquí no se vale mentir.",
  },
  {
    emoji: "🕯️",
    tipo: "Deseo",
    titulo: "Pide un deseo",
    texto:
      "Cierra los ojos, pide un deseo bonito y no me lo cuentes. Yo haré lo posible por ayudarte a cumplirlo.",
  },
  {
    emoji: "🌅",
    tipo: "Cupón",
    titulo: "Paseo al atardecer",
    texto:
      "Una caminata juntos, helado en mano y sin apuro. Elige el día y yo me encargo de que sea perfecto.",
  },
  {
    emoji: "💎",
    tipo: "Mensaje",
    titulo: "Eres mi tesoro",
    texto:
      "Si hubiera un cofre con todo lo valioso del reino, tú serías lo primero que guardaría en él.",
  },
  {
    emoji: "🎁",
    tipo: "Mensaje",
    titulo: "Ya casi, princesita",
    texto:
      "Mañana se abre la última puertita. El calendario termina, pero la fiesta apenas empieza.",
  },
  {
    emoji: "🎂",
    tipo: "Gran final",
    titulo: "Feliz cumpleaños y feliz Navidad, mi amor",
    texto:
      "Llegaste al final del calendario, y yo llegué al principio de lo que más quiero: celebrarte.\nEres el mejor regalo que me ha dado la vida.\n\nÚltimo cupón: una cita sorpresa donde tú eliges todo.",
  },
];

/* ───────────────────────── TICKETS ─────────────────────────
   Cada puertita regala un ticket. Primero el catálogo de cosas que se pueden regalar
   y después qué toca cada día. Agrega o cambia lo que quieras. */

type ClaveItem =
  | "peluche" | "rosa" | "beso" | "gloss"
  | "pelicula_casa" | "pelicula_cine" | "helado" | "keke" | "chocolate" | "carta"
  | "masaje" | "antojo" | "cena" | "juego" | "paseo" | "desayuno" | "cita";

interface Item {
  emoji: string;
  corto: string;  // etiqueta pequeña en "Lo recaudado"
  uno: string;    // nombre cuando es 1
  varios: string; // nombre cuando son varios
  color: string;
}

const ITEMS: Record<ClaveItem, Item> = {
  peluche: { emoji: "🧸", corto: "peluches", uno: "Peluche", varios: "peluches", color: "from-[#F9A8D4] to-[#DB2777]" },
  rosa: { emoji: "🌹", corto: "rosas", uno: "Rosa rosada", varios: "rosas rosadas", color: "from-[#FDA4AF] to-[#E11D48]" },
  beso: { emoji: "💋", corto: "besos", uno: "Beso", varios: "besos", color: "from-[#F472B6] to-[#BE185D]" },
  gloss: { emoji: "💄", corto: "gloss", uno: "Gloss", varios: "glosses", color: "from-[#E879F9] to-[#9333EA]" },
  pelicula_casa: { emoji: "🍿", corto: "peli en casa", uno: "Película en casa", varios: "películas en casa", color: "from-[#A78BFA] to-[#6D28D9]" },
  pelicula_cine: { emoji: "🎬", corto: "peli en cine", uno: "Película en el cine", varios: "películas en el cine", color: "from-[#818CF8] to-[#4338CA]" },
  helado: { emoji: "🍦", corto: "helado", uno: "Helado", varios: "helados", color: "from-[#F9A8D4] to-[#A78BFA]" },
  keke: { emoji: "🍰", corto: "keke", uno: "Keke", varios: "kekes", color: "from-[#FDBA74] to-[#EC4899]" },
  chocolate: { emoji: "🍫", corto: "chocolate", uno: "Chocolate", varios: "chocolates", color: "from-[#FB923C] to-[#9A3412]" },
  carta: { emoji: "💌", corto: "carta", uno: "Carta escrita a mano", varios: "cartas escritas a mano", color: "from-[#FDA4AF] to-[#C026D3]" },
  masaje: { emoji: "💆‍♀️", corto: "masaje", uno: "Masaje de reina", varios: "masajes de reina", color: "from-[#C084FC] to-[#DB2777]" },
  antojo: { emoji: "🍟", corto: "antojo", uno: "Antojo a tu elección", varios: "antojos a tu elección", color: "from-[#FCD34D] to-[#EA580C]" },
  cena: { emoji: "🍽️", corto: "cena rica", uno: "Cena especial", varios: "cenas especiales", color: "from-[#FB7185] to-[#7E22CE]" },
  juego: { emoji: "🎮", corto: "juegos", uno: "Tarde de juegos", varios: "tardes de juegos", color: "from-[#60A5FA] to-[#7C3AED]" },
  paseo: { emoji: "🌅", corto: "paseo", uno: "Paseo al atardecer", varios: "paseos al atardecer", color: "from-[#FDBA74] to-[#DB2777]" },
  desayuno: { emoji: "🥞", corto: "desayuno", uno: "Desayuno consentido", varios: "desayunos consentidos", color: "from-[#FDE68A] to-[#FB7185]" },
  cita: { emoji: "💃", corto: "cita", uno: "Cita sorpresa", varios: "citas sorpresa", color: "from-[#F472B6] via-[#FB923C] to-[#FBBF24]" },
};

const CLAVES = Object.keys(ITEMS) as ClaveItem[];

const premio = (clave: ClaveItem, cantidad = 1) => ({ clave, cantidad });

/* Ticket de cada día (la posición 0 es el día 1) */
const PREMIOS = [
  premio("rosa"), premio("beso", 2), premio("gloss"), premio("pelicula_casa"), premio("helado"), premio("beso", 3),
  premio("chocolate"), premio("peluche"), premio("carta"), premio("masaje"), premio("rosa", 2), premio("gloss"),
  premio("keke"), premio("peluche"), premio("antojo"), premio("pelicula_cine"), premio("beso", 2), premio("cena"),
  premio("juego"), premio("peluche", 2), premio("paseo"), premio("rosa"), premio("desayuno"), premio("cita"),
];

/* ───────────────────────── DECORACIÓN ───────────────────────── */

const COLORES = [
  "from-[#F472B6] to-[#BE185D]",
  "from-[#C084FC] to-[#7E22CE]",
  "from-[#FDA4AF] to-[#E11D48]",
  "from-[#A78BFA] to-[#6D28D9]",
  "from-[#F9A8D4] to-[#C026D3]",
  "from-[#FB7185] to-[#9D174D]",
];
const COLOR_FINAL = "from-[#F472B6] via-[#FB923C] to-[#FBBF24]";

const ESTRELLAS = Array.from({ length: 18 }, (_, i) => ({
  top: (i * 53) % 96,
  left: (i * 29 + 7) % 98,
  delay: (i * 370) % 3200,
  size: 8 + ((i * 5) % 9),
}));

const CORAZONES = Array.from({ length: 16 }, (_, i) => ({
  emoji: ["💖", "✨", "👑", "🌸"][i % 4],
  left: 4 + ((i * 37) % 90),
  delay: (i * 90) % 900,
  dur: 1800 + ((i * 131) % 1300),
  size: 14 + ((i * 7) % 14),
  dx: (i % 2 ? 1 : -1) * (10 + ((i * 13) % 40)),
}));

/* ───────────────────────── FECHAS ───────────────────────── */

/* Día del calendario que ya se puede abrir (0 = todavía no empieza, 24 = todo abierto) */
function diaActual(ahora: Date): number {
  if (DIA_DE_PRUEBA !== null) return DIA_DE_PRUEBA;
  const anio = ahora.getFullYear();
  if (anio < ANIO) return 0;
  if (anio > ANIO) return 24;
  if (ahora.getMonth() < 11) return 0;
  return Math.min(ahora.getDate(), 24);
}

function diasParaElFinal(ahora: Date, dia: number): number {
  if (DIA_DE_PRUEBA !== null) return Math.max(0, 24 - dia);
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const final = new Date(ANIO, 11, 24);
  return Math.max(0, Math.round((final.getTime() - hoy.getTime()) / 86400000));
}

function cargarLista(clave: string): number[] {
  try {
    const raw = localStorage.getItem(clave);
    const datos = raw ? JSON.parse(raw) : [];
    return Array.isArray(datos) ? datos.filter((n) => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

function vibrar(patron: number | number[]) {
  try {
    navigator.vibrate?.(patron);
  } catch {
    /* noop */
  }
}

/* ───────────────────────── PUERTITA ───────────────────────── */

function Puerta({
  dia,
  bloqueada,
  abierta,
  esHoy,
  sacudiendo,
  onTocar,
}: {
  dia: number;
  bloqueada: boolean;
  abierta: boolean;
  esHoy: boolean;
  sacudiendo: boolean;
  onTocar: () => void;
}) {
  const esFinal = dia === 24;
  const color = esFinal ? COLOR_FINAL : COLORES[(dia - 1) % COLORES.length];
  const estado = bloqueada ? "bloqueada" : abierta ? "abierta" : "lista para abrir";

  return (
    <button
      type="button"
      onClick={onTocar}
      aria-label={`Puertita ${dia}, ${estado}`}
      className={`adv-puerta relative aspect-square ${sacudiendo ? "adv-sacudir" : ""}`}
    >
      {/* Lo que hay detrás de la puerta */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[18px] border border-white/10 bg-[#2A1847]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_55%,rgba(255,190,225,0.5),transparent_70%)]" />
        {abierta && <span className="relative text-[30px] drop-shadow">{SORPRESA_EMOJI[dia - 1]}</span>}
      </div>

      {/* La puerta */}
      <div
        className={`adv-hoja absolute inset-0 flex items-center justify-center rounded-[18px] bg-gradient-to-br ${color} shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_18px_-8px_rgba(0,0,0,0.6)] ${
          abierta ? "adv-abierta" : ""
        } ${esHoy && !abierta ? "adv-hoy" : ""} ${bloqueada ? "opacity-55 saturate-50" : ""}`}
      >
        <div className="pointer-events-none absolute inset-0 rounded-[18px] bg-gradient-to-b from-white/30 to-transparent" />
        <div className="pointer-events-none absolute inset-[5px] rounded-[14px] border border-white/25" />

        {esFinal && !bloqueada && (
          <Crown size={13} strokeWidth={2.4} className="absolute left-1/2 top-[7px] -translate-x-1/2 text-white drop-shadow" />
        )}

        <span className="relative text-[27px] font-extrabold leading-none text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
          {dia}
        </span>

        <span className="absolute right-[9px] top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-gradient-to-br from-amber-200 to-amber-500 shadow" />

        {bloqueada && <Lock size={11} strokeWidth={2.6} className="absolute bottom-[7px] left-1/2 -translate-x-1/2 text-white/90" />}
      </div>

      {esHoy && !abierta && (
        <span className="absolute -right-1 -top-1.5 z-10 rounded-full bg-amber-300 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#5B1A3A] shadow">
          Hoy
        </span>
      )}
    </button>
  );
}

/* Ticket con muescas a los lados, como los de cine */
function TicketCard({
  dia,
  canjeado = false,
  onCanjear,
}: {
  dia: number;
  canjeado?: boolean;
  onCanjear?: () => void;
}) {
  const { clave, cantidad } = PREMIOS[dia - 1];
  const info = ITEMS[clave];

  return (
    <div
      className={`adv-ticket flex items-stretch bg-gradient-to-r ${info.color} text-left text-white ${
        canjeado ? "opacity-55 saturate-50" : ""
      }`}
    >
      <div className="flex w-[76px] shrink-0 items-center justify-center text-[36px]">{info.emoji}</div>
      <div className="my-3 w-0 border-l-2 border-dashed border-white/45" />
      <div className="min-w-0 flex-1 px-4 py-3">
        <p className="text-[12px] font-medium text-white/80">Ticket del día {dia}</p>
        <p className="text-[18px] font-extrabold leading-tight">
          {cantidad === 1 ? info.uno : `${cantidad} ${info.varios}`}
        </p>
        {onCanjear && (
          <button
            type="button"
            onClick={onCanjear}
            className="mt-2 rounded-full bg-white/25 px-3 py-1 text-[12px] font-semibold active:scale-95"
          >
            {canjeado ? "Canjeado · deshacer" : "Canjear"}
          </button>
        )}
      </div>
    </div>
  );
}

const SORPRESA_EMOJI = sorpresas.map((s) => s.emoji);

/* ───────────────────────── PANTALLA ───────────────────────── */

export default function CalendarioAdviento() {
  const [ahora, setAhora] = useState(() => new Date());
  const [abiertas, setAbiertas] = useState<number[]>(() => cargarLista(CLAVE_GUARDADO));
  const [canjeados, setCanjeados] = useState<number[]>(() => cargarLista(`${CLAVE_GUARDADO}-canjeados`));
  const [verTickets, setVerTickets] = useState(false);
  const [viendo, setViendo] = useState<number | null>(null);
  const [sacudiendo, setSacudiendo] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const timerAviso = useRef<number | null>(null);

  const hoyDia = diaActual(ahora);
  const faltan = diasParaElFinal(ahora, hoyDia);
  const estaAbierta = (d: number) => d <= hoyDia && abiertas.includes(d);
  const diasAbiertos = Array.from({ length: 24 }, (_, i) => i + 1).filter(estaAbierta);
  const totalAbiertas = diasAbiertos.length;
  const recaudado: Partial<Record<ClaveItem, number>> = {};
  diasAbiertos.forEach((d) => {
    const { clave, cantidad } = PREMIOS[d - 1];
    recaudado[clave] = (recaudado[clave] ?? 0) + cantidad;
  });
  const recaudadas = CLAVES.filter((c) => recaudado[c]);
  const sinCanjear = diasAbiertos.filter((d) => !canjeados.includes(d)).length;

  /* Se actualiza solo cuando cambia el día */
  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  /* Guarda qué puertitas ya se abrieron */
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(abiertas));
    } catch {
      /* noop */
    }
  }, [abiertas]);

  useEffect(() => {
    try {
      localStorage.setItem(`${CLAVE_GUARDADO}-canjeados`, JSON.stringify(canjeados));
    } catch {
      /* noop */
    }
  }, [canjeados]);

  /* Con una hoja abierta: bloquea el scroll y deja cerrar con Escape */
  useEffect(() => {
    if (viendo === null && !verTickets) return;
    const previo = document.body.style.overflow;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setViendo(null);
        setVerTickets(false);
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", alTeclear);
    return () => {
      document.body.style.overflow = previo;
      window.removeEventListener("keydown", alTeclear);
    };
  }, [viendo, verTickets]);

  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      if (timerAviso.current) window.clearTimeout(timerAviso.current);
    },
    []
  );

  function programar(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function mostrarAviso(texto: string) {
    if (timerAviso.current) window.clearTimeout(timerAviso.current);
    setAviso(texto);
    timerAviso.current = window.setTimeout(() => setAviso(null), 2400);
  }

  function canjear(dia: number) {
    vibrar(12);
    setCanjeados((previos) => (previos.includes(dia) ? previos.filter((d) => d !== dia) : [...previos, dia]));
  }

  function tocar(dia: number) {
    if (dia > hoyDia) {
      vibrar([20, 40, 20]);
      setSacudiendo(dia);
      programar(() => setSacudiendo(null), 450);
      mostrarAviso(
        hoyDia === 0
          ? "El calendario empieza el 1 de diciembre, princesita 👑"
          : `Esta puertita se abre el ${dia} de diciembre ✨`
      );
      return;
    }

    vibrar(12);
    if (estaAbierta(dia)) {
      setViendo(dia);
      return;
    }
    setAbiertas((previas) => (previas.includes(dia) ? previas : [...previas, dia]));
    programar(() => setViendo(dia), 520);
  }

  const sorpresa = viendo !== null ? sorpresas[viendo - 1] : null;
  const progreso = (totalAbiertas / 24) * 100;

  return (
    <section
      className="adv-root relative overflow-hidden px-4 pb-10 pt-6 text-white sm:px-6 sm:pt-10"
      style={{
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif',
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <style>{`
        .adv-root {
          -webkit-tap-highlight-color: transparent;
          -webkit-touch-callout: none;
          -webkit-user-select: none;
          user-select: none;
        }
        .adv-puerta {
          perspective: 700px;
          transition: transform 300ms ${EASE};
          touch-action: manipulation;
        }
        .adv-puerta:active { transform: scale(0.94); transition-duration: 90ms; }
        .adv-puerta:focus-visible { outline: 2px solid #FDE68A; outline-offset: 3px; border-radius: 20px; }
        .adv-hoja { transform-origin: left center; transition: transform 650ms ${EASE}; }
        .adv-abierta { transform: rotateY(-72deg); }

        @keyframes advPulso {
          0%, 100% { box-shadow: 0 0 0 0 rgba(251,191,36,0.6), 0 8px 18px -8px rgba(0,0,0,0.6); }
          50% { box-shadow: 0 0 0 8px rgba(251,191,36,0), 0 8px 18px -8px rgba(0,0,0,0.6); }
        }
        .adv-hoy { animation: advPulso 1.9s ease-in-out infinite; }

        @keyframes advSacudir {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-5px); }
          40% { transform: translateX(5px); }
          60% { transform: translateX(-3px); }
          80% { transform: translateX(3px); }
        }
        .adv-sacudir { animation: advSacudir 420ms ease; }

        @keyframes advTitila {
          0%, 100% { opacity: 0.12; transform: scale(0.7); }
          50% { opacity: 0.85; transform: scale(1.15); }
        }
        .adv-estrella { animation: advTitila 3.4s ease-in-out infinite; }

        @keyframes advEntrar {
          from { opacity: 0; transform: translate3d(0, 12px, 0); }
          to { opacity: 1; transform: none; }
        }
        .adv-entrar { animation: advEntrar 560ms ${EASE} both; }

        @keyframes advHoja {
          from { transform: translate3d(0, 100%, 0); }
          to { transform: none; }
        }
        .adv-modal { animation: advHoja 480ms ${EASE} both; }

        @keyframes advFondo { from { opacity: 0; } to { opacity: 1; } }
        .adv-fondo { animation: advFondo 300ms ease both; }

        @keyframes advFlotar {
          0%, 100% { transform: translateY(0) rotate(-4deg); }
          50% { transform: translateY(-8px) rotate(4deg); }
        }
        .adv-flotar { animation: advFlotar 3.2s ease-in-out infinite; }

        @keyframes advSubir {
          0% { opacity: 0; transform: translate3d(0, 0, 0) scale(0.6); }
          15% { opacity: 1; }
          100% { opacity: 0; transform: translate3d(var(--dx), -460px, 0) scale(1.1); }
        }
        .adv-subir { animation: advSubir var(--dur) ease-out var(--delay) both; }

        .adv-ticket {
          --r: 10px;
          border-radius: 16px;
          -webkit-mask:
            radial-gradient(circle var(--r) at 0 50%, #0000 96%, #000) left / 51% 100% no-repeat,
            radial-gradient(circle var(--r) at 100% 50%, #0000 96%, #000) right / 51% 100% no-repeat;
          mask:
            radial-gradient(circle var(--r) at 0 50%, #0000 96%, #000) left / 51% 100% no-repeat,
            radial-gradient(circle var(--r) at 100% 50%, #0000 96%, #000) right / 51% 100% no-repeat;
        }

        @media (prefers-reduced-motion: reduce) {
          .adv-estrella, .adv-hoy, .adv-flotar, .adv-subir, .adv-entrar, .adv-modal, .adv-fondo { animation: none !important; }
          .adv-hoja, .adv-puerta { transition: none !important; }
        }
      `}</style>

      {/* Brillo y estrellitas de fondo */}
      <div className="pointer-events-none absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-fuchsia-500/25 blur-3xl" />
      {ESTRELLAS.map((e, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="adv-estrella pointer-events-none absolute text-pink-200"
          style={{ top: `${e.top}%`, left: `${e.left}%`, fontSize: e.size, animationDelay: `${e.delay}ms` }}
        >
          ✦
        </span>
      ))}

      <div className="relative mx-auto max-w-md sm:max-w-lg">
        {/* Encabezado */}
        <header className="adv-entrar mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_10px_24px_-8px_rgba(251,191,36,0.6)]">
            <Crown size={28} strokeWidth={2.2} className="text-[#7C2D12]" />
          </div>
          <h1 className="bg-gradient-to-r from-pink-200 via-pink-300 to-amber-200 bg-clip-text text-[32px] font-extrabold leading-[1.1] tracking-tight text-transparent">
            Calendario de Adviento de Princesita
          </h1>
          <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[15px] text-[#B8B5C9]">
            <Sparkles size={15} className="text-amber-300" />
            Una sorpresa nueva cada día hasta Navidad
          </p>
        </header>

        {/* Progreso */}
        <div
          className="adv-entrar mb-6 rounded-[24px] border border-white/[0.08] bg-[#2A1847] p-4"
          style={{ animationDelay: "60ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#EC4899] to-[#FB923C] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
              <Gift size={20} strokeWidth={2.1} className="text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold leading-tight">
                {totalAbiertas} de 24 puertitas abiertas
              </p>
              <p className="mt-0.5 text-[13px] text-[#B8B5C9]">
                {faltan > 0
                  ? `Faltan ${faltan} ${faltan === 1 ? "día" : "días"} para el gran final`
                  : "¡Hoy es el gran día! 🎂"}
              </p>
            </div>
          </div>
          <div
            className="mt-3.5 h-2 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={24}
            aria-valuenow={totalAbiertas}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-pink-400 via-fuchsia-400 to-amber-300"
              style={{ width: `${progreso}%`, transition: `width 700ms ${EASE}` }}
            />
          </div>
        </div>

        {/* Lo recaudado */}
        <div
          className="adv-entrar mb-6 rounded-[24px] border border-white/[0.08] bg-[#2A1847] p-4"
          style={{ animationDelay: "90ms" }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold tracking-tight">Lo recaudado</h2>
            <button
              type="button"
              onClick={() => setVerTickets(true)}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold active:scale-95"
            >
              <TicketIcon size={14} strokeWidth={2.2} />
              Ver tickets
            </button>
          </div>

          {recaudadas.length > 0 && (
            <div className="mt-3.5 grid grid-cols-4 gap-2">
              {recaudadas.map((c) => (
                <div key={c} className="flex flex-col items-center rounded-[16px] bg-white/[0.06] px-1 py-2.5 text-center">
                  <span className="text-[24px] leading-none">{ITEMS[c].emoji}</span>
                  <span className="mt-1.5 text-[20px] font-extrabold leading-none">{recaudado[c]}</span>
                  <span className="mt-1 text-[11px] leading-tight text-[#B8B5C9]">{ITEMS[c].corto}</span>
                </div>
              ))}
            </div>
          )}

          <p className="mt-3 text-[13px] text-[#B8B5C9]">
            {totalAbiertas === 0
              ? "Abre una puertita para ganar tu primer ticket 🎟️"
              : sinCanjear > 0
                ? `Tienes ${sinCanjear} ${sinCanjear === 1 ? "ticket" : "tickets"} por canjear`
                : "Ya canjeaste todos tus tickets, princesita"}
          </p>
        </div>

        {/* Puertitas */}
        <div className="adv-entrar grid grid-cols-4 gap-2.5 sm:gap-3" style={{ animationDelay: "120ms" }}>
          {Array.from({ length: 24 }, (_, i) => i + 1).map((dia) => (
            <Puerta
              key={dia}
              dia={dia}
              bloqueada={dia > hoyDia}
              abierta={estaAbierta(dia)}
              esHoy={dia === hoyDia}
              sacudiendo={sacudiendo === dia}
              onTocar={() => tocar(dia)}
            />
          ))}
        </div>

        <p className="adv-entrar mt-7 px-4 text-center text-[13px] leading-relaxed text-[#B8B5C9]/80" style={{ animationDelay: "180ms" }}>
          Cada día se abre una puertita nueva. No se vale hacer trampa, princesita 😉
        </p>
      </div>

      {/* Aviso cuando una puertita todavía no se puede abrir */}
      {aviso && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[900] flex justify-center px-6" role="status" aria-live="polite">
          <p className="adv-entrar rounded-full border border-white/10 bg-[#2A1847] px-4 py-2.5 text-center text-[14px] font-medium shadow-[0_12px_30px_-10px_rgba(0,0,0,0.7)]">
            {aviso}
          </p>
        </div>
      )}

      {/* Sorpresa del día */}
      {sorpresa && viendo !== null && (
        <div
          className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={`Sorpresa del día ${viendo}`}
        >
          <div className="adv-fondo absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setViendo(null)} />

          <div className="adv-modal relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[32px] border border-pink-300/25 bg-[linear-gradient(160deg,#4A1D6B_0%,#2A1847_55%,#1B1033_100%)] px-6 pt-7 text-center shadow-[0_-20px_60px_-20px_rgba(236,72,153,0.5)] sm:rounded-[32px]" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1.75rem)" }}>
            {/* Corazoncitos que suben */}
            <div key={viendo} className="pointer-events-none absolute inset-0" aria-hidden="true">
              {CORAZONES.map((c, i) => (
                <span
                  key={i}
                  className="adv-subir absolute bottom-0"
                  style={
                    {
                      left: `${c.left}%`,
                      fontSize: c.size,
                      "--dx": `${c.dx}px`,
                      "--dur": `${c.dur}ms`,
                      "--delay": `${c.delay}ms`,
                    } as CSSProperties
                  }
                >
                  {c.emoji}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setViendo(null)}
              aria-label="Cerrar"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/80 active:scale-90"
            >
              <X size={18} />
            </button>

            <span className="inline-block rounded-full bg-gradient-to-r from-[#FDB462] to-[#E9827A] px-3 py-1 text-[12px] font-semibold leading-none text-white">
              Día {viendo} · {sorpresa.tipo}
            </span>

            <div className="adv-flotar mt-5 text-[76px] leading-none drop-shadow-[0_8px_20px_rgba(255,111,165,0.5)]">
              {sorpresa.emoji}
            </div>

            <h2
              className={`mt-5 text-[26px] font-extrabold leading-tight tracking-tight ${
                viendo === 24 ? "bg-gradient-to-r from-pink-200 via-amber-200 to-pink-200 bg-clip-text text-transparent" : ""
              }`}
            >
              {sorpresa.titulo}
            </h2>

            <p className="mx-auto mt-3 max-w-[32ch] whitespace-pre-line text-[16px] leading-relaxed text-white/90">
              {sorpresa.texto}
            </p>

            <p className="mt-6 text-[13px] text-white/60">Ganaste un ticket y ya está en lo recaudado</p>
            <div className="mt-2">
              <TicketCard dia={viendo} />
            </div>

            <button
              type="button"
              onClick={() => setViendo(null)}
              className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-tr from-[#C0337F] to-[#F0638F] text-[16px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_22px_-10px_rgba(0,0,0,0.7)] active:scale-[0.98]"
            >
              <Heart size={18} className="fill-white" />
              Guardar en mi corazón
            </button>
          </div>
        </div>
      )}

      {/* Mis tickets */}
      {verTickets && (
        <div className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Mis tickets">
          <div className="adv-fondo absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setVerTickets(false)} />

          <div
            className="adv-modal relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[32px] border border-pink-300/25 bg-[linear-gradient(160deg,#3B1760_0%,#2A1847_55%,#1B1033_100%)] px-5 pt-6 sm:rounded-[32px]"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1.25rem)" }}
          >
            <button
              type="button"
              onClick={() => setVerTickets(false)}
              aria-label="Cerrar"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/80 active:scale-90"
            >
              <X size={18} />
            </button>

            <h2 className="text-[24px] font-extrabold tracking-tight">Mis tickets</h2>
            <p className="mt-1 text-[14px] text-[#B8B5C9]">
              {diasAbiertos.length === 0
                ? "Todavía no tienes ninguno"
                : "Toca Canjear cuando quieras usar uno"}
            </p>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pb-1">
              {diasAbiertos.length === 0 && (
                <p className="rounded-2xl bg-white/[0.06] px-4 py-6 text-center text-[14px] text-[#B8B5C9]">
                  Abre la puertita del día y aquí aparecerá tu primer ticket 🎟️
                </p>
              )}
              {[...diasAbiertos].reverse().map((d) => (
                <TicketCard key={d} dia={d} canjeado={canjeados.includes(d)} onCanjear={() => canjear(d)} />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}