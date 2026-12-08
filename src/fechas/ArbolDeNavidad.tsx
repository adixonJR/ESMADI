import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Home, X } from "lucide-react";
import supabase from "../lib/supabase.js";

interface Foto {
  id: string;
  url: string;
  descripcion: string;
}

interface FilaBD {
  id: string;
  image_path: string | null;
  descripcion: string | null;
}

/* Color del borde/brillo de cada bola, se va repitiendo */
const COLORES_BOLAS = ["#EF4444", "#FBBF24", "#F472B6", "#60A5FA", "#F8FAFC", "#A78BFA"];

function urlFoto(path: string) {
  return supabase.storage.from("fotos").getPublicUrl(path).data.publicUrl;
}

/* Fila 1 = 1 foto, fila 2 = 2 fotos, fila 3 = 3... → forma de árbol */
function armarFilas<T>(items: T[]): T[][] {
  const filas: T[][] = [];
  let i = 0;
  let k = 1;
  while (i < items.length) {
    filas.push(items.slice(i, i + k));
    i += k;
    k++;
  }
  return filas;
}

export default function AlbumNavidad() {
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [ampliada, setAmpliada] = useState<Foto | null>(null);

  /* Solo se jalan las imágenes de la tabla album (la más nueva queda en la punta) */
  useEffect(() => {
    let cancelado = false;
    (async () => {
      const { data, error } = await supabase
        .from("album")
        .select("id, image_path, descripcion, created_at")
        .not("image_path", "is", null)
        .order("created_at", { ascending: false });
      if (cancelado) return;
      if (!error && data) {
        setFotos(
          (data as unknown as FilaBD[])
            .filter((f) => f.image_path)
            .map((f) => ({
              id: f.id,
              url: urlFoto(f.image_path as string),
              descripcion: f.descripcion ?? "",
            }))
        );
      }
      setCargando(false);
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  /* Cerrar la foto ampliada con Escape */
  useEffect(() => {
    if (!ampliada) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAmpliada(null);
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [ampliada]);

  const filas = useMemo(() => armarFilas(fotos), [fotos]);

  return (
    <section
      className="arb-root relative px-3 pb-24 pt-10 text-white sm:px-6"
      style={{
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif',
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <style>{`
        .arb-root { -webkit-tap-highlight-color: transparent; }

        .arb-wrap {
          --g: 5px;
          --p: 14px;
          --s: clamp(16px, calc((min(100vw, 560px) - 48px) / var(--n) - var(--g)), 72px);
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .arb-estrella {
          position: relative;
          z-index: 2;
          width: 38px;
          height: 38px;
          margin-bottom: -10px;
          filter: drop-shadow(0 0 8px rgba(253, 230, 138, 0.9));
          animation: arbEstrella 2.2s ease-in-out infinite;
        }

        .arb-cuerpo {
          position: relative;
          width: calc(var(--n) * var(--s) + (var(--n) - 1) * var(--g) + 2 * var(--p));
          padding: 26px var(--p) 16px;
        }
        .arb-forma {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          overflow: visible;
          filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.45));
        }
        .arb-filas {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--g);
        }
        .arb-fila {
          display: flex;
          justify-content: center;
          gap: var(--g);
        }

        .arb-item {
          display: block;
          animation: arbPop 520ms cubic-bezier(0.32, 0.72, 0, 1) both;
        }
        .arb-bola {
          position: relative;
          display: block;
          box-sizing: border-box;
          width: var(--s);
          height: var(--s);
          padding: 0;
          border: 0;
          border-radius: 9999px;
          background: transparent;
          cursor: pointer;
          touch-action: manipulation;
          transition: transform 250ms cubic-bezier(0.32, 0.72, 0, 1);
        }
        .arb-bola img {
          display: block;
          box-sizing: border-box;
          width: 100%;
          height: 100%;
          border-radius: 9999px;
          object-fit: cover;
          border: 2px solid var(--c);
          box-shadow: 0 0 10px -1px var(--c), 0 4px 8px -2px rgba(0, 0, 0, 0.6);
        }
        /* Casquillo dorado de la bola */
        .arb-bola::before {
          content: "";
          position: absolute;
          z-index: 1;
          left: 50%;
          top: calc(var(--s) * -0.08);
          width: calc(var(--s) * 0.34);
          height: calc(var(--s) * 0.14);
          transform: translateX(-50%);
          border-radius: 2px 2px 0 0;
          background: #fbbf24;
        }
        .arb-bola:hover { transform: scale(1.15); z-index: 3; }
        .arb-bola:active { transform: scale(0.92); transition-duration: 90ms; }
        .arb-bola:focus-visible { outline: 2px solid #fde68a; outline-offset: 2px; }

        .arb-tronco {
          width: clamp(18px, calc(var(--s) * 1.1), 60px);
          height: clamp(18px, calc(var(--s) * 0.8), 34px);
          margin-top: -1px;
          border-radius: 0 0 6px 6px;
          background: linear-gradient(90deg, #78350f, #a16207 50%, #78350f);
        }
        .arb-suelo {
          width: min(100%, calc(var(--n) * (var(--s) + var(--g)) + 40px));
          height: 16px;
          margin-top: -8px;
          border-radius: 50%;
          background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.38), rgba(255, 255, 255, 0) 70%);
        }

        @keyframes arbPop {
          from { opacity: 0; transform: scale(0.2) rotate(-18deg); }
          to { opacity: 1; transform: none; }
        }
        @keyframes arbEstrella {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.14) rotate(6deg); }
        }
        @keyframes arbAparece {
          from { opacity: 0; transform: scale(0.9); }
          to { opacity: 1; transform: scale(1); }
        }
        .arb-aparece { animation: arbAparece 320ms cubic-bezier(0.32, 0.72, 0, 1) both; }

        @media (prefers-reduced-motion: reduce) {
          .arb-item, .arb-estrella, .arb-aparece { animation: none !important; }
          .arb-bola { transition: none !important; }
        }
      `}</style>

      <div className="relative mx-auto max-w-xl">
        <header className="relative mb-8 text-center">
          <Link
            to="/fechas"
            aria-label="Volver a Fechas"
            className="absolute left-0 top-0 rounded-full bg-white/10 p-2 text-gray-200 transition hover:text-white"
          >
            <Home size={20} />
          </Link>
          <h1 className="bg-gradient-to-r from-red-300 via-pink-200 to-emerald-300 bg-clip-text text-[30px] font-extrabold leading-none tracking-tight text-transparent">
            Árbol de Navidad
          </h1>
          {fotos.length > 0 && (
            <p className="mt-2 text-[13px] text-pink-200/80">
              {fotos.length} {fotos.length === 1 ? "recuerdo colgado" : "recuerdos colgados"}
            </p>
          )}
        </header>

        {cargando ? (
          <p className="py-16 text-center text-sm text-gray-400">Armando el árbol...</p>
        ) : fotos.length === 0 ? (
          <p className="py-16 text-center text-sm text-gray-400">Todavía no hay fotos para colgar en el árbol 🎄</p>
        ) : (
          <div className="arb-wrap" style={{ "--n": filas.length } as CSSProperties}>
            {/* Estrella */}
            <svg className="arb-estrella" viewBox="0 0 24 24" aria-hidden="true">
              <polygon
                points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6"
                fill="#FDE68A"
                stroke="#FBBF24"
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </svg>

            <div className="arb-cuerpo">
              {/* Silueta verde del árbol */}
              <svg className="arb-forma" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="arbolVerde" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#22C55E" />
                    <stop offset="1" stopColor="#14532D" />
                  </linearGradient>
                </defs>
                <path
                  d="M50 0 L72 30 L66 30 L86 60 L78 60 L100 100 L0 100 L22 60 L14 60 L34 30 L28 30 Z"
                  fill="url(#arbolVerde)"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="1"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              {/* Fotos: fila 1 con 1, fila 2 con 2, fila 3 con 3... */}
              <div className="arb-filas">
                {filas.map((fila, k) => (
                  <div key={k} className="arb-fila">
                    {fila.map((foto, j) => {
                      const i = (k * (k + 1)) / 2 + j;
                      return (
                        <span key={foto.id} className="arb-item" style={{ animationDelay: `${Math.min(i * 35, 1500)}ms` }}>
                          <button
                            type="button"
                            className="arb-bola"
                            aria-label={foto.descripcion ? `Ver foto: ${foto.descripcion}` : "Ver foto"}
                            onClick={() => setAmpliada(foto)}
                            style={{ "--c": COLORES_BOLAS[i % COLORES_BOLAS.length] } as CSSProperties}
                          >
                            <img src={foto.url} alt={foto.descripcion} loading="lazy" decoding="async" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="arb-tronco" />
            <div className="arb-suelo" />
          </div>
        )}
      </div>

      {/* Foto ampliada */}
      {ampliada && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[rgba(20,10,35,0.8)] p-4 backdrop-blur-md"
          onClick={() => setAmpliada(null)}
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => setAmpliada(null)}
            className="absolute right-4 z-10 rounded-full bg-black/40 p-2 text-white transition hover:bg-black/60"
            style={{ top: "calc(env(safe-area-inset-top, 0px) + 16px)" }}
          >
            <X size={20} />
          </button>
          <img
            src={ampliada.url}
            alt={ampliada.descripcion}
            className="arb-aparece max-h-[85dvh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </section>
  );
}