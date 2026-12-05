import { Link } from "react-router-dom";
import { Flame, Brain, Target, HeartHandshake, Heart, Star } from "lucide-react";
import type { LucideIcon } from "lucide-react";
/* Ajusta la ruta o la extensión si tu archivo es distinto (.wav, .ogg, etc.) */
import openGameSound from "../assets/OpenGame.mp3";

/* Misma curva de animación que Inicio.tsx (resorte suave estilo iOS) */
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

/* Se crea fuera del componente para que siga sonando aunque cambie la pantalla */
const sonidoAbrir = new Audio(openGameSound);
sonidoAbrir.preload = "auto";

function reproducirSonidoAbrir() {
  sonidoAbrir.currentTime = 0;
  sonidoAbrir.play().catch(() => {
    /* si el navegador bloquea el audio, el juego se abre igual */
  });
}

interface Juego {
  id: number;
  key: string;
  to: string | null;
  nombre: string;
  descripcion: string;
  icon: LucideIcon;
  color: string;
  disponible: boolean;
}

const juegos: Juego[] = [
  {
    id: 1,
    key: "chispa",
    to: "/juegos/chispa",
    nombre: "Chispa",
    descripcion: "Preguntas que\nencienden conversaciones",
    icon: Flame,
    color: "from-[#EC4899] to-[#FB923C]",
    disponible: true,
  },
  {
    id: 2,
    key: "memoria",
    to: null,
    nombre: "Memoria",
    descripcion: "Encuentra las parejas y demuestra tu memoria.",
    icon: Brain,
    color: "from-[#D946EF] to-[#EC4899]",
    disponible: false,
  },
  {
    id: 3,
    key: "retos",
    to: null,
    nombre: "Retos",
    descripcion: "Completa retos divertidos juntos.",
    icon: Target,
    color: "from-[#FACC15] to-[#FB923C]",
    disponible: false,
  },
  {
    id: 4,
    key: "quiz",
    to: null,
    nombre: "Quiz de Pareja",
    descripcion: "Descubre qué tanto conocen sus gustos.",
    icon: HeartHandshake,
    color: "from-[#8B5CF6] to-[#D946EF]",
    disponible: false,
  },
];

/* Ícono dentro de un "squircle" con degradado y brillo superior, como los íconos de iOS */
function IconoJuego({
  icon: Icon,
  color,
  tamano = 48,
  apagado = false,
}: {
  icon: LucideIcon;
  color: string;
  tamano?: number;
  apagado?: boolean;
}) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br ${color} flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-8px_rgba(0,0,0,0.6)] ${
        apagado ? "opacity-60 saturate-75" : ""
      }`}
      style={{ width: tamano, height: tamano, borderRadius: tamano * 0.28 }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 to-transparent" />
      <Icon
        className="relative text-white drop-shadow-sm"
        size={Math.round(tamano * 0.5)}
        strokeWidth={2.1}
      />
    </div>
  );
}

/* Dibujo de las cartas con brillo (SVG, no necesita imágenes) */
function ArteCartas() {
  return (
    <svg
      viewBox="600 90 630 700"
      aria-hidden="true"
      className="pointer-events-none absolute right-0 top-1/2 w-[52%] max-w-[250px] -translate-y-1/2"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id="chispa-carta" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E0528C" />
          <stop offset="1" stopColor="#8E1F5C" />
        </linearGradient>
        <linearGradient id="chispa-aro" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF8A6B" />
          <stop offset="0.5" stopColor="#FFD0A0" />
          <stop offset="1" stopColor="#FF6F9F" />
        </linearGradient>
        <radialGradient id="chispa-halo">
          <stop offset="0" stopColor="#FF5C93" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FF5C93" stopOpacity="0" />
        </radialGradient>
        <filter id="chispa-brillo" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" result="difuso" />
          <feMerge>
            <feMergeNode in="difuso" />
            <feMergeNode in="difuso" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ellipse cx="915" cy="440" rx="320" ry="330" fill="url(#chispa-halo)" />

      {/* Parte trasera del aro */}
      <path
        d="M640 395 C 665 305, 880 340, 1020 420 S 1200 570, 1165 630"
        stroke="url(#chispa-aro)"
        strokeWidth="5"
        opacity="0.7"
        filter="url(#chispa-brillo)"
      />

      {/* Carta de atrás */}
      <rect
        x="860" y="230" width="290" height="440" rx="42"
        transform="rotate(16 1005 450)"
        fill="url(#chispa-carta)"
        stroke="#FF9FC0"
        strokeWidth="7"
        filter="url(#chispa-brillo)"
      />

      {/* Destello */}
      <path
        d="M1043 373 Q 1042 440 1085 458 Q 1030 462 1008 515 Q 1010 455 975 438 Q 1022 425 1043 373 Z"
        stroke="#FFC59A"
        strokeWidth="7"
        filter="url(#chispa-brillo)"
      />

      {/* Carta del frente */}
      <rect
        x="695" y="185" width="300" height="445" rx="42"
        transform="rotate(-10 845 408)"
        fill="url(#chispa-carta)"
        stroke="#FFB3CC"
        strokeWidth="7"
        filter="url(#chispa-brillo)"
      />
      <path
        d="M850 466 C 800 430, 760 400, 765 372 C 770 330, 820 325, 838 362 C 855 318, 912 322, 912 372 C 912 405, 880 430, 850 466 Z"
        stroke="#FFD3DF"
        strokeWidth="9"
        filter="url(#chispa-brillo)"
      />

      {/* Parte delantera del aro */}
      <path
        d="M640 395 C 610 470, 760 550, 920 590 S 1135 635, 1165 630"
        stroke="url(#chispa-aro)"
        strokeWidth="6"
        filter="url(#chispa-brillo)"
      />
      <path
        d="M800 670 C 900 760, 1120 770, 1165 700"
        stroke="url(#chispa-aro)"
        strokeWidth="3"
        opacity="0.55"
        filter="url(#chispa-brillo)"
      />

      {/* Chispitas */}
      <g fill="#FFC9A8" filter="url(#chispa-brillo)">
        <circle cx="1047" cy="175" r="5" />
        <circle cx="1132" cy="165" r="4" />
        <circle cx="768" cy="602" r="7" />
        <circle cx="1045" cy="642" r="5" />
        <circle cx="1195" cy="468" r="4" />
        <circle cx="655" cy="550" r="3" />
      </g>
    </svg>
  );
}

/* Tarjeta grande del juego recomendado */
function TarjetaDestacada({ juego }: { juego: Juego }) {
  return (
    <>
      <ArteCartas />

      <div className="relative flex flex-col items-start">
        <span className="flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FDB462] to-[#E9827A] px-2.5 py-1 text-[11px] font-semibold leading-none text-white">
          <Star size={11} className="fill-white" />
          Recomendado
        </span>

        <h3 className="mt-3.5 text-[40px] font-extrabold leading-none tracking-tight">
          {juego.nombre}
        </h3>

        <Heart
          size={22}
          strokeWidth={2.2}
          className="mt-2.5 text-[#FF6FA5] drop-shadow-[0_0_6px_rgba(255,111,165,0.8)]"
        />

        <p className="mt-2.5 whitespace-pre-line text-[14px] leading-snug text-white/90">
          {juego.descripcion}
        </p>

        <span className="mt-5 flex h-12 w-[56%] max-w-[210px] items-center justify-center rounded-2xl bg-gradient-to-tr from-[#C0337F] to-[#F0638F] text-[16px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_22px_-10px_rgba(0,0,0,0.7)]">
          Jugar ahora
        </span>
      </div>
    </>
  );
}

function Juegos() {
  const disponibles = juegos.filter((j) => j.disponible);
  const proximos = juegos.filter((j) => !j.disponible);

  return (
     <section
      className="juegos-root min-h-[100dvh] bg-[#1B1033] text-white px-4 sm:px-6 pt-6 sm:pt-10"
      style={{
        paddingBottom: "calc(env(safe-area-inset-bottom) + 2.5rem)",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif',
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <style>{`
        .juegos-root {
          -webkit-tap-highlight-color: transparent;
          -webkit-touch-callout: none;
          -webkit-user-select: none;
          user-select: none;
          overscroll-behavior-y: contain;
        }
        @keyframes entrar {
          from { opacity: 0; transform: translate3d(0, 12px, 0); }
          to { opacity: 1; transform: none; }
        }
        .entrar { animation: entrar 520ms ${EASE} both; }

        .press {
          transition: transform 380ms ${EASE}, background-color 250ms ease;
          touch-action: manipulation;
        }
        .press:active { transform: scale(0.975); transition-duration: 90ms; }

        @media (prefers-reduced-motion: reduce) {
          .entrar { animation: none; }
          .press { transition: none; }
        }
      `}</style>

      <div className="mx-auto max-w-md sm:max-w-lg">
        {/* Encabezado */}
        <header className="entrar mb-7">
          <h1 className="text-[32px] font-bold tracking-tight leading-none">Juegos</h1>
          <p className="mt-2 text-[15px] text-[#B8B5C9]">
            Elijan uno y pásenla bien juntos.
          </p>
        </header>

        {/* Disponible */}
        {disponibles.length > 0 && (
          <>
            <h2
              className="entrar mb-2.5 px-1 text-[13px] font-semibold uppercase tracking-wider text-white/45"
              style={{ animationDelay: "40ms" }}
            >
              Disponible
            </h2>

            <div className="space-y-3">
              {disponibles.map((juego, index) => {
                const contenido = <TarjetaDestacada juego={juego} />;

                const clases =
                  "relative block overflow-hidden rounded-[28px] border border-pink-300/30 bg-[linear-gradient(135deg,#BE2466_0%,#8F1B53_40%,#6A1744_70%,#45143F_100%)] p-5 shadow-[0_20px_40px_-22px_rgba(236,72,153,0.55)]";

                return juego.to ? (
                  <Link
                    key={juego.id}
                    to={juego.to}
                    draggable={false}
                    onClick={() => {
                      reproducirSonidoAbrir();
                      try {
                        navigator.vibrate?.(8);
                      } catch {
                        /* noop */
                      }
                    }}
                    className={`entrar press ${clases}`}
                    style={{ animationDelay: `${80 + index * 70}ms` }}
                  >
                    {contenido}
                  </Link>
                ) : (
                  <div
                    key={juego.id}
                    className={`entrar ${clases}`}
                    style={{ animationDelay: `${80 + index * 70}ms` }}
                  >
                    {contenido}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Próximamente: lista agrupada estilo Ajustes de iOS */}
        {proximos.length > 0 && (
          <>
            <h2
              className="entrar mb-2.5 mt-8 px-1 text-[13px] font-semibold uppercase tracking-wider text-white/45"
              style={{ animationDelay: "200ms" }}
            >
              Próximamente
            </h2>

            <div
              className="entrar overflow-hidden rounded-[24px] border border-white/[0.07] bg-[#2A1847]"
              style={{ animationDelay: "240ms" }}
            >
              {proximos.map((juego, index) => (
                <div
                  key={juego.id}
                  className="flex items-center gap-3.5 pl-4 pr-4"
                >
                  <div className="py-3">
                    <IconoJuego icon={juego.icon} color={juego.color} tamano={44} apagado />
                  </div>
                  <div
                    className={`flex min-w-0 flex-1 items-center gap-3 py-3.5 ${
                      index < proximos.length - 1 ? "border-b border-white/[0.07]" : ""
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold leading-tight">{juego.nombre}</p>
                      <p className="mt-0.5 truncate text-[13px] text-[#B8B5C9]">
                        {juego.descripcion}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-white/55">
                      Pronto
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <p
          className="entrar mt-8 px-4 text-center text-[12px] leading-relaxed text-[#B8B5C9]/80"
          style={{ animationDelay: "320ms" }}
        >
          Juega con respeto, comunicación y consentimiento mutuo.
        </p>
      </div>
    </section>
  );
}

export default Juegos;