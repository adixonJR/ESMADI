import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type TouchEvent,
} from "react";
import { Link } from "react-router-dom";
import { createClient } from "@supabase/supabase-js";
import {
  Search,
  X,
  Home,
  Plus,
  Heart,
  User,
  Image as ImageIcon,
  Trash2,
  ChevronLeft,
  ChevronRight,
  BookOpen,
} from "lucide-react";

// ---------- Cliente Supabase ----------
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

interface Foto {
  id: string;
  image_path: string | null;
  imagen_url?: string;
  descripcion: string;
  tags: string[];
  alto: "s" | "m" | "l";
  favorito: boolean;
  created_at: string;
}

type Pagina =
  | { tipo: "portada" }
  | { tipo: "foto"; foto: Foto }
  | { tipo: "nueva" }
  | { tipo: "vacia" };

function extraerTags(texto: string): string[] {
  const encontrados = texto.match(/#[\p{L}0-9_]+/gu) || [];
  return Array.from(new Set(encontrados.map((t) => t.toLowerCase())));
}

function quitarTags(texto: string): string {
  return texto
    .replace(/#[\p{L}0-9_]+/gu, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function urlFoto(path: string | null) {
  if (!path) return undefined;
  return supabase.storage.from("fotos").getPublicUrl(path).data.publicUrl;
}

// ---------- Constantes visuales del libro ----------
const DURACION_VOLTEO = 850;
const EASE = "cubic-bezier(0.45, 0.05, 0.25, 1)";
const PAPEL_DER =
  "linear-gradient(90deg, #d9cfb5 0%, #efe6cf 5%, #faf5e6 35%, #f6efdb 100%)";
const PAPEL_IZQ =
  "linear-gradient(270deg, #d9cfb5 0%, #efe6cf 5%, #faf5e6 35%, #f6efdb 100%)";
const LINEAS =
  "repeating-linear-gradient(180deg, transparent 0px, transparent 25px, rgba(120,100,70,0.16) 25px, rgba(120,100,70,0.16) 26px)";
const LETRA = '"Segoe Script","Bradley Hand","Comic Sans MS",cursive';

const cara: CSSProperties = {
  position: "absolute",
  inset: 0,
  overflow: "hidden",
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
};

// Dos paginas a la vez en pantallas anchas, una sola en celular
function useDosPaginas() {
  const consulta = "(min-width: 700px)";
  const [dos, setDos] = useState(
    () => typeof window !== "undefined" && window.matchMedia(consulta).matches
  );
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const f = () => setDos(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return dos;
}

// ---------- Una pagina del libro ----------
interface Acciones {
  ampliar: (id: string) => void;
  favorito: (id: string) => void;
  guardarTexto: (id: string, texto: string) => void;
  agregar: () => void;
  total: number;
}

function PaginaView({
  pagina,
  numero,
  lado,
  acc,
}: {
  pagina: Pagina;
  numero: number;
  lado: "izq" | "der" | "solo";
  acc: Acciones;
}) {
  const radio =
    lado === "izq" ? "8px 0 0 8px" : lado === "der" ? "0 8px 8px 0" : "8px";

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: lado === "izq" ? PAPEL_IZQ : PAPEL_DER,
        borderRadius: radio,
        overflow: "hidden",
        color: "#3a2c1c",
      }}
    >
      {pagina.tipo === "portada" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <Heart size={38} className="text-[#EC4899] fill-[#EC4899] mb-4" />
          <h2 className="text-2xl font-bold" style={{ fontFamily: LETRA }}>
            Nuestro Álbum
          </h2>
          <div className="w-12 h-px bg-[#b8860b]/60 my-4" />
          <p className="text-sm opacity-70" style={{ fontFamily: LETRA }}>
            {acc.total === 0
              ? "Todavía no hay recuerdos"
              : `${acc.total} recuerdo${acc.total !== 1 ? "s" : ""}`}
          </p>
          <p className="text-xs opacity-50 mt-6">Pasa la página para empezar</p>
        </div>
      )}

      {pagina.tipo === "nueva" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <button
            onClick={acc.agregar}
            className="flex flex-col items-center gap-2 text-[#8a6d3b] hover:text-pink-500 transition"
          >
            <span className="w-14 h-14 rounded-full border-2 border-dashed border-current flex items-center justify-center">
              <Plus size={26} />
            </span>
            <span className="text-sm" style={{ fontFamily: LETRA }}>
              Agregar recuerdo
            </span>
          </button>
        </div>
      )}

      {pagina.tipo === "foto" && (
        <FotoPagina foto={pagina.foto} acc={acc} />
      )}

      {pagina.tipo !== "vacia" && (
        <span
          className="absolute bottom-2 text-[10px] opacity-40"
          style={{ [lado === "izq" ? "left" : "right"]: 14 }}
        >
          {numero}
        </span>
      )}
    </div>
  );
}

function FotoPagina({ foto, acc }: { foto: Foto; acc: Acciones }) {
  const inicial = [foto.descripcion, ...foto.tags].filter(Boolean).join(" ");
  const [texto, setTexto] = useState(inicial);

  return (
    <div className="absolute inset-0 flex flex-col gap-2 p-[7%] pb-7">
      {foto.imagen_url && (
        <div
          onClick={() => acc.ampliar(foto.id)}
          className="relative flex-1 min-h-0 bg-[#fffdf6] p-1.5 rounded shadow-[0_2px_6px_rgba(60,40,20,0.35)] cursor-zoom-in"
          style={{ transform: "rotate(-0.8deg)" }}
        >
          <img
            src={foto.imagen_url}
            alt={foto.descripcion}
            draggable={false}
            decoding="async"
            className="w-full h-full object-cover block"
          />
          <button
            onClick={(e) => {
              e.stopPropagation();
              acc.favorito(foto.id);
            }}
            className="absolute top-3 right-3 bg-black/30 backdrop-blur-sm rounded-full p-1"
          >
            <Heart
              size={14}
              className={
                foto.favorito ? "text-pink-400 fill-pink-400" : "text-white/90"
              }
            />
          </button>
        </div>
      )}

      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          if (texto !== inicial) acc.guardarTexto(foto.id, texto);
        }}
        placeholder="Escribe algo aquí... #etiqueta"
        className={`w-full resize-none outline-none rounded px-2 text-[15px] leading-[26px] placeholder:text-[#3a2c1c]/35 focus:bg-black/[0.03] ${
          foto.imagen_url ? "h-[27%]" : "flex-1"
        }`}
        style={{
          background: LINEAS,
          fontFamily: LETRA,
          color: "#3a2c1c",
          backgroundAttachment: "local",
        }}
      />
    </div>
  );
}

// ---------- Album ----------
function Album() {
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const { data, error } = await supabase
        .from("album")
        .select("*")
        .order("created_at", { ascending: true }); // el libro va en orden cronologico
      if (cancelado) return;
      if (!error && data) {
        setFotos(
          data.map((f) => ({
            ...f,
            tags: f.tags ?? [],
            imagen_url: urlFoto(f.image_path),
          }))
        );
      }
      setCargando(false);
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  // ---------- Busqueda y favoritos ----------
  const [busqueda, setBusqueda] = useState("");
  const [soloFavoritos, setSoloFavoritos] = useState(false);

  const fotosFiltradas = useMemo(() => {
    let base = fotos;
    if (soloFavoritos) base = base.filter((f) => f.favorito);
    const q = busqueda.trim().toLowerCase();
    if (!q) return base;
    const qNum = q.startsWith("#") ? q : `#${q}`;
    return base.filter(
      (f) =>
        f.tags.some((t) => t.includes(qNum) || t.includes(q)) ||
        f.descripcion.toLowerCase().includes(q)
    );
  }, [fotos, busqueda, soloFavoritos]);

  const etiquetasAlbum = useMemo(() => {
    const conteo = new Map<string, number>();
    fotos.forEach((f) =>
      f.tags.forEach((t) => conteo.set(t, (conteo.get(t) ?? 0) + 1))
    );
    return Array.from(conteo.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15);
  }, [fotos]);

  // ---------- Paginas del libro ----------
  const paginas = useMemo<Pagina[]>(
    () => [
      { tipo: "portada" },
      ...fotosFiltradas.map((foto) => ({ tipo: "foto" as const, foto })),
      { tipo: "nueva" },
    ],
    [fotosFiltradas]
  );

  const dos = useDosPaginas();
  const paso = dos ? 2 : 1;
  const ultimo = paginas.length - 1;
  const indiceMax = dos ? ultimo - (ultimo % 2) : ultimo;

  const [indice, setIndice] = useState(0);
  const [volteo, setVolteo] = useState<"sig" | "ant" | null>(null);

  // Mantiene el indice valido (cambio de pantalla, filtros, fotos eliminadas)
  useEffect(() => {
    setIndice((i) => {
      let n = dos ? i - (i % 2) : i;
      if (n > indiceMax) n = indiceMax;
      return Math.max(0, n);
    });
  }, [dos, indiceMax]);

  useEffect(() => {
    setIndice(0);
    setVolteo(null);
  }, [busqueda, soloFavoritos]);

  const pag = (i: number): Pagina => paginas[i] ?? { tipo: "vacia" };

  const irSiguiente = useCallback(() => {
    if (volteo || indice + paso > indiceMax) return;
    setVolteo("sig");
  }, [volteo, indice, paso, indiceMax]);

  const irAnterior = useCallback(() => {
    if (volteo || indice - paso < 0) return;
    setVolteo("ant");
  }, [volteo, indice, paso]);

  function terminarVolteo() {
    setIndice((i) => (volteo === "sig" ? i + paso : i - paso));
    setVolteo(null);
  }

  // Teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement?.tagName;
      if (el === "TEXTAREA" || el === "INPUT") return;
      if (e.key === "ArrowRight") irSiguiente();
      if (e.key === "ArrowLeft") irAnterior();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [irSiguiente, irAnterior]);

  // Deslizar con el dedo
  const toqueX = useRef<number | null>(null);
  function inicioToque(e: TouchEvent) {
    const t = e.target as HTMLElement;
    toqueX.current = t.tagName === "TEXTAREA" ? null : e.touches[0].clientX;
  }
  function finToque(e: TouchEvent) {
    if (toqueX.current === null) return;
    const dx = e.changedTouches[0].clientX - toqueX.current;
    toqueX.current = null;
    if (dx < -50) irSiguiente();
    else if (dx > 50) irAnterior();
  }

  // ---------- Acciones sobre las fotos ----------
  async function alternarFavorito(id: string) {
    const foto = fotos.find((f) => f.id === id);
    if (!foto) return;
    const nuevo = !foto.favorito;
    setFotos((p) => p.map((f) => (f.id === id ? { ...f, favorito: nuevo } : f)));
    const { error } = await supabase
      .from("album")
      .update({ favorito: nuevo })
      .eq("id", id);
    if (error)
      setFotos((p) =>
        p.map((f) => (f.id === id ? { ...f, favorito: !nuevo } : f))
      );
  }

  async function guardarTexto(id: string, texto: string) {
    const descripcion = quitarTags(texto);
    const tags = extraerTags(texto);
    setFotos((p) => p.map((f) => (f.id === id ? { ...f, descripcion, tags } : f)));
    await supabase.from("album").update({ descripcion, tags }).eq("id", id);
  }

  // ---------- Foto ampliada ----------
  const [fotoAmpliadaId, setFotoAmpliadaId] = useState<string | null>(null);
  const fotoAmpliada = useMemo(
    () => fotos.find((f) => f.id === fotoAmpliadaId) || null,
    [fotos, fotoAmpliadaId]
  );

  useEffect(() => {
    if (!fotoAmpliada) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFotoAmpliadaId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fotoAmpliada]);

  async function eliminarFoto(id: string) {
    const foto = fotos.find((f) => f.id === id);
    setFotos((p) => p.filter((f) => f.id !== id));
    setFotoAmpliadaId(null);
    await supabase.from("album").delete().eq("id", id);
    if (foto?.image_path) {
      await supabase.storage.from("fotos").remove([foto.image_path]);
    }
  }

  // ---------- Modal para agregar ----------
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nuevoArchivo, setNuevoArchivo] = useState<File | null>(null);
  const [nuevaPreview, setNuevaPreview] = useState<string | null>(null);
  const [nuevaDescripcion, setNuevaDescripcion] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [errorSubida, setErrorSubida] = useState<string | null>(null);

  const tagsDetectados = useMemo(
    () => extraerTags(nuevaDescripcion),
    [nuevaDescripcion]
  );

  function manejarImagen(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setNuevoArchivo(archivo);
    setNuevaPreview(URL.createObjectURL(archivo));
  }

  function cerrarModal() {
    setModalAbierto(false);
    setNuevoArchivo(null);
    setNuevaPreview(null);
    setNuevaDescripcion("");
    setErrorSubida(null);
  }

  async function guardarFoto() {
    if (!nuevoArchivo && !nuevaDescripcion.trim()) return;
    setSubiendo(true);
    setErrorSubida(null);
    try {
      let image_path: string | null = null;
      if (nuevoArchivo) {
        const ext = nuevoArchivo.name.split(".").pop();
        const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const { error: subeError } = await supabase.storage
          .from("fotos")
          .upload(path, nuevoArchivo);
        if (subeError) throw subeError;
        image_path = path;
      }

      const { data, error: insertError } = await supabase
        .from("album")
        .insert({
          image_path,
          descripcion: quitarTags(nuevaDescripcion),
          tags: tagsDetectados,
          alto: "m",
          favorito: false,
        })
        .select()
        .single();
      if (insertError) throw insertError;

      // Se agrega al final y el libro salta a esa pagina
      const posicion = fotos.length + 1;
      setBusqueda("");
      setSoloFavoritos(false);
      setFotos((p) => [
        ...p,
        { ...data, tags: data.tags ?? [], imagen_url: urlFoto(image_path) },
      ]);
      setTimeout(() => setIndice(dos ? posicion - (posicion % 2) : posicion), 0);
      cerrarModal();
    } catch (err) {
      setErrorSubida(
        err instanceof Error ? err.message : "No se pudo guardar la foto"
      );
    } finally {
      setSubiendo(false);
    }
  }

  const acc: Acciones = {
    ampliar: setFotoAmpliadaId,
    favorito: alternarFavorito,
    guardarTexto,
    agregar: () => setModalAbierto(true),
    total: fotos.length,
  };

  const desenfocado = fotoAmpliada !== null;

  // ---------- Tamaño del libro ----------
  const anchoLibro = dos
    ? "min(94vw, calc((100vh - 230px) * 1.5), 920px)"
    : "min(88vw, calc((100vh - 230px) * 0.75), 420px)";

  // ---------- Contenido de las paginas segun el estado ----------
  function renderLibro() {
    if (dos) {
      const izq = volteo === "ant" ? pag(indice - 2) : pag(indice);
      const der = volteo === "sig" ? pag(indice + 3) : pag(indice + 1);
      return (
        <>
          <div className="absolute top-0 bottom-0 left-0 w-1/2">
            <PaginaView pagina={izq} numero={volteo === "ant" ? indice - 1 : indice + 1} lado="izq" acc={acc} />
          </div>
          <div className="absolute top-0 bottom-0 right-0 w-1/2">
            <PaginaView pagina={der} numero={volteo === "sig" ? indice + 4 : indice + 2} lado="der" acc={acc} />
          </div>

          {volteo === "sig" && (
            <Hoja
              style={{ left: "50%", width: "50%", transformOrigin: "left center", animation: `volSig ${DURACION_VOLTEO}ms ${EASE} forwards` }}
              onFin={terminarVolteo}
              frente={<PaginaView pagina={pag(indice + 1)} numero={indice + 2} lado="der" acc={acc} />}
              dorso={<PaginaView pagina={pag(indice + 2)} numero={indice + 3} lado="izq" acc={acc} />}
            />
          )}
          {volteo === "ant" && (
            <Hoja
              style={{ left: 0, width: "50%", transformOrigin: "right center", animation: `volAnt ${DURACION_VOLTEO}ms ${EASE} forwards` }}
              onFin={terminarVolteo}
              frente={<PaginaView pagina={pag(indice)} numero={indice + 1} lado="izq" acc={acc} />}
              dorso={<PaginaView pagina={pag(indice - 1)} numero={indice} lado="der" acc={acc} />}
            />
          )}
          {/* Sombra del lomo */}
          <div
            className="absolute top-0 bottom-0 left-1/2 w-10 -translate-x-1/2 pointer-events-none z-20"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(60,40,20,0.28) 50%, transparent)",
            }}
          />
        </>
      );
    }

    // Celular: una pagina
    const base = volteo === "sig" ? pag(indice + 1) : pag(indice);
    return (
      <>
        <PaginaView pagina={base} numero={volteo === "sig" ? indice + 2 : indice + 1} lado="solo" acc={acc} />
        {volteo && (
          <Hoja
            style={{
              left: 0,
              width: "100%",
              transformOrigin: "left center",
              animation: `${volteo === "sig" ? "volSig" : "volAntM"} ${DURACION_VOLTEO}ms ${EASE} forwards`,
            }}
            onFin={terminarVolteo}
            frente={
              <PaginaView
                pagina={volteo === "sig" ? pag(indice) : pag(indice - 1)}
                numero={volteo === "sig" ? indice + 1 : indice}
                lado="solo"
                acc={acc}
              />
            }
            dorso={<PaginaView pagina={{ tipo: "vacia" }} numero={0} lado="solo" acc={acc} />}
          />
        )}
      </>
    );
  }

  const textoIndicador = dos
    ? `${indice + 1}–${Math.min(indice + 2, paginas.length)} de ${paginas.length}`
    : `${indice + 1} de ${paginas.length}`;

  return (
    <section className="relative min-h-screen bg-[#241539] overflow-hidden">
      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: scale(.94); } to { opacity: 1; transform: scale(1); } }
        @keyframes volSig { from { transform: rotateY(0deg); } to { transform: rotateY(-180deg); } }
        @keyframes volAnt { from { transform: rotateY(0deg); } to { transform: rotateY(180deg); } }
        @keyframes volAntM { from { transform: rotateY(-180deg); } to { transform: rotateY(0deg); } }
        @media (prefers-reduced-motion: reduce) {
          [data-hoja] { animation-duration: 1ms !important; }
        }
      `}</style>

      <div
        className="px-3 sm:px-6 pt-6 pb-32 mx-auto flex flex-col items-center"
        style={{
          filter: desenfocado ? "blur(6px)" : "none",
          transition: "filter 300ms ease-out",
        }}
      >
        {/* Busqueda */}
        <div className="w-full max-w-xl">
          <div className="flex items-center gap-2 bg-white/10 rounded-full px-4 py-3 mb-2">
            <Search size={18} className="text-gray-300" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por #playa, #cine..."
              className="bg-transparent outline-none text-sm text-gray-200 placeholder-gray-400 flex-1"
            />
            {busqueda && (
              <button
                onClick={() => setBusqueda("")}
                className="text-gray-300 hover:text-white"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {etiquetasAlbum.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
              {etiquetasAlbum.map(([t, n]) => (
                <button
                  key={t}
                  onClick={() => setBusqueda(busqueda === t ? "" : t)}
                  className={`shrink-0 text-xs px-3 py-1 rounded-full border transition ${
                    busqueda.trim().toLowerCase() === t
                      ? "bg-pink-500 border-pink-400 text-white"
                      : "bg-white/10 border-white/10 text-pink-300 hover:bg-pink-500/25"
                  }`}
                >
                  {t} <span className="opacity-60">{n}</span>
                </button>
              ))}
            </div>
          )}

          {(busqueda || soloFavoritos) && (
            <div className="flex items-center justify-between px-1 mb-1">
              <p className="text-xs text-gray-400">
                {fotosFiltradas.length} recuerdo
                {fotosFiltradas.length !== 1 ? "s" : ""}
                {soloFavoritos && (
                  <span className="text-pink-400"> · favoritos</span>
                )}
              </p>
              <button
                onClick={() => {
                  setBusqueda("");
                  setSoloFavoritos(false);
                }}
                className="text-[11px] text-gray-400 hover:text-white underline"
              >
                Ver todos
              </button>
            </div>
          )}
        </div>

        {/* Libro */}
        {cargando ? (
          <p className="text-gray-400 text-sm py-24">Abriendo el libro...</p>
        ) : (
          <>
            <div
              className="relative mt-4"
              style={{
                width: anchoLibro,
                aspectRatio: dos ? "3 / 2" : "3 / 4",
                perspective: "2400px",
              }}
              onTouchStart={inicioToque}
              onTouchEnd={finToque}
            >
              {/* Tapa de cuero detras de las hojas */}
              <div
                className="absolute -inset-2 rounded-xl"
                style={{
                  background:
                    "linear-gradient(135deg, #4a2d7a 0%, #2d1a52 55%, #1B1033 100%)",
                  boxShadow:
                    "0 18px 40px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(250,204,21,0.18)",
                }}
              />
              <div className="absolute inset-0">{renderLibro()}</div>
            </div>

            {/* Control de paginas */}
            <div className="flex items-center gap-4 mt-6 text-gray-300">
              <button
                onClick={irAnterior}
                disabled={indice === 0 || !!volteo}
                aria-label="Página anterior"
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 transition"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="text-xs tabular-nums w-28 text-center">
                {textoIndicador}
              </span>
              <button
                onClick={irSiguiente}
                disabled={indice >= indiceMax || !!volteo}
                aria-label="Página siguiente"
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 transition"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* ---------- Foto ampliada ---------- */}
      {fotoAmpliada && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{
            backdropFilter: "blur(14px)",
            backgroundColor: "rgba(20, 10, 35, 0.7)",
          }}
          onClick={() => setFotoAmpliadaId(null)}
        >
          <div
            className="relative w-full max-w-xl rounded-3xl overflow-hidden bg-[#2a1b45] shadow-2xl animate-[fadeIn_0.22s_ease-out]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setFotoAmpliadaId(null)}
              aria-label="Cerrar"
              className="absolute top-3 right-3 z-10 bg-black/40 hover:bg-black/60 transition rounded-full p-1.5 text-white"
            >
              <X size={18} />
            </button>

            <div className="w-full max-h-[70vh] bg-black/30 flex items-center justify-center">
              {fotoAmpliada.imagen_url ? (
                <img
                  src={fotoAmpliada.imagen_url}
                  alt={fotoAmpliada.descripcion}
                  className="w-full max-h-[70vh] object-contain"
                />
              ) : (
                <div className="w-full h-64 flex items-center justify-center">
                  <ImageIcon size={40} className="text-white/20" />
                </div>
              )}
            </div>

            <div className="p-5">
              <div className="flex items-start justify-between gap-3 mb-2">
                <p className="text-sm text-white/90 flex-1 whitespace-pre-wrap">
                  {fotoAmpliada.descripcion}
                </p>
                <button
                  onClick={() => alternarFavorito(fotoAmpliada.id)}
                  aria-label="Favorito"
                  className="shrink-0"
                >
                  <Heart
                    size={20}
                    className={
                      fotoAmpliada.favorito
                        ? "text-pink-400 fill-pink-400"
                        : "text-white/60 hover:text-white"
                    }
                  />
                </button>
              </div>

              {fotoAmpliada.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {fotoAmpliada.tags.map((t) => (
                    <span
                      key={t}
                      className="text-xs bg-pink-500/20 text-pink-300 px-2 py-1 rounded-full"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              <button
                onClick={() => eliminarFoto(fotoAmpliada.id)}
                className="w-full flex items-center justify-center gap-2 bg-red-500/15 hover:bg-red-500/25 transition text-red-300 rounded-full py-2.5 text-sm font-medium"
              >
                <Trash2 size={16} />
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Barra de navegacion inferior ---------- */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 w-max max-w-[92vw] z-40">
        <div className="flex items-center justify-center gap-7 sm:gap-9 md:gap-11 bg-white/10 backdrop-blur rounded-full px-7 sm:px-9 py-4 border border-white/10">
          <Link to="/nosotros" className="text-gray-300 hover:text-white transition">
            <Home size={24} />
          </Link>
          <button
            onClick={() => setIndice(0)}
            aria-label="Ir a la portada"
            className="text-gray-300 hover:text-white transition"
          >
            <BookOpen size={24} />
          </button>
          <button
            onClick={() => setModalAbierto(true)}
            aria-label="Agregar recuerdo"
            className="text-white bg-pink-500 hover:bg-pink-600 transition rounded-full p-2.5 -mt-7 shadow-lg shadow-pink-500/40"
          >
            <Plus size={24} />
          </button>
          <button
            onClick={() => setSoloFavoritos((p) => !p)}
            aria-label="Solo favoritos"
            className={`transition ${
              soloFavoritos ? "text-pink-400" : "text-gray-300 hover:text-white"
            }`}
          >
            <Heart size={24} className={soloFavoritos ? "fill-pink-400" : ""} />
          </button>
          <Link to="/perfil" className="text-gray-300 hover:text-white transition">
            <User size={24} />
          </Link>
        </div>
      </div>

      {/* ---------- Modal: agregar recuerdo ---------- */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60"
          onClick={cerrarModal}
        >
          <div
            className="w-full max-w-md sm:max-w-lg bg-[#2a1b45] rounded-t-3xl p-6 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-white">Agregar recuerdo</h3>
              <button onClick={cerrarModal} className="text-gray-300 hover:text-white">
                <X size={22} />
              </button>
            </div>

            <label className="block mb-4 cursor-pointer">
              <div className="w-full h-40 rounded-2xl bg-white/10 border border-dashed border-white/20 flex items-center justify-center overflow-hidden">
                {nuevaPreview ? (
                  <img src={nuevaPreview} className="w-full h-full object-cover" />
                ) : (
                  <div className="text-gray-400 text-sm flex flex-col items-center gap-2">
                    <ImageIcon size={26} />
                    Toca para subir una foto
                  </div>
                )}
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={manejarImagen}
              />
            </label>

            <textarea
              value={nuevaDescripcion}
              onChange={(e) => setNuevaDescripcion(e.target.value)}
              placeholder="Escribe algo lindo... #playa #cine"
              rows={3}
              className="w-full bg-white/10 rounded-2xl px-4 py-3 text-sm text-gray-200 placeholder-gray-500 outline-none resize-none mb-2"
            />

            {tagsDetectados.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {tagsDetectados.map((t) => (
                  <span
                    key={t}
                    className="text-xs bg-pink-500/20 text-pink-300 px-2 py-1 rounded-full"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}

            {errorSubida && <p className="text-red-400 text-xs mb-3">{errorSubida}</p>}

            <button
              onClick={guardarFoto}
              disabled={subiendo}
              className="w-full bg-pink-500 hover:bg-pink-600 transition rounded-full py-3 font-bold text-white disabled:opacity-50"
            >
              {subiendo ? "Guardando..." : "Guardar recuerdo"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// Hoja que se voltea: frente y dorso
function Hoja({
  style,
  frente,
  dorso,
  onFin,
}: {
  style: CSSProperties;
  frente: React.ReactNode;
  dorso: React.ReactNode;
  onFin: () => void;
}) {
  return (
    <div
      data-hoja
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) onFin();
      }}
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        zIndex: 10,
        transformStyle: "preserve-3d",
        willChange: "transform",
        pointerEvents: "none",
        ...style,
      }}
    >
      <div style={cara}>{frente}</div>
      <div style={{ ...cara, transform: "rotateY(180deg)" }}>{dorso}</div>
    </div>
  );
}

export default Album;