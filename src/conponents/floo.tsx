import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import supabase from "../lib/supabase";
import { useCiclo } from "../lib/useCiclo";
import type { Registro } from "../lib/useCiclo";
import {
  aFecha, aISO, diferenciaDias, duraciones, formatear, historialCiclos, hoyISO,
  infoDia, periodoEnCurso, periodoParaTerminar, proximoPeriodo, errorAlIniciar,
} from "../lib/ciclo";
import type { Fase } from "../lib/ciclo";

const SINTOMAS = [
  ["cólicos", "😣"], ["cansancio", "🥱"], ["ánimo bajo", "😔"],
  ["hinchazón", "🎈"], ["dolor cabeza", "🤕"], ["buen ánimo", "😊"],
] as const;

const FASES: Record<Fase, { nombre: string; icono: string; fondo: string; celda: string }> = {
  menstrual: { nombre: "Menstrual", icono: "🩸", fondo: "from-[#EC4899] to-[#FB923C]", celda: "bg-[#EC4899] border-[#EC4899]" },
  fertil: { nombre: "Ventana fértil", icono: "🌸", fondo: "from-[#D946EF] to-[#EC4899]", celda: "bg-[#D946EF]/25 border-[#D946EF]/50" },
  ovulacion: { nombre: "Ovulación estimada", icono: "🥚", fondo: "from-[#D946EF] to-[#EC4899]", celda: "bg-[#D946EF]/50 border-[#FACC15]" },
  folicular: { nombre: "Folicular", icono: "🌱", fondo: "from-[#FACC15] to-[#FB923C]", celda: "bg-[#FACC15]/15 border-[#FACC15]/40" },
  lutea: { nombre: "Lútea", icono: "🌙", fondo: "from-[#47356B] to-[#D946EF]", celda: "bg-[#47356B]/50 border-[#7B5FB8]/50" },
  atraso: { nombre: "Atraso", icono: "⏳", fondo: "from-[#47356B] to-[#FB923C]", celda: "bg-transparent border-[#FB923C]/50" },
};

const TARJETA = "bg-[#2A1847] border border-white/10 rounded-3xl p-5 mb-5";
const CAMPO = "w-full bg-[#1B1033] border border-white/10 rounded-xl px-4 py-2.5 text-white";
const BOTON = "w-full rounded-xl py-3 font-semibold active:scale-[0.98] transition disabled:opacity-50";
const PRINCIPAL = `${BOTON} bg-gradient-to-r from-[#EC4899] to-[#FB923C]`;
const SECUNDARIO = `${BOTON} bg-[#1B1033] border border-white/10 text-gray-300`;
const PANTALLA = "min-h-screen bg-[#1B1033] text-white px-5 pt-24 pb-28";

export default function Ciclo() {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (sesion === undefined) return <div className={PANTALLA}>Cargando…</div>;
  if (!sesion) return <Acceso />;
  return <Panel key={sesion.user.id} userId={sesion.user.id} />;
}

function Acceso() {
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [nueva, setNueva] = useState(false);
  const [aviso, setAviso] = useState("");

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const credenciales = { email, password: clave };
    const { data, error } = nueva
      ? await supabase.auth.signUp(credenciales)
      : await supabase.auth.signInWithPassword(credenciales);
    if (error) setAviso(nueva ? "No se pudo crear la cuenta. Usa una clave de 6 caracteres o más." : "Correo o clave incorrectos.");
    else if (nueva && !data.session) setAviso("Revisa tu correo para confirmar la cuenta.");
  };

  return (
    <div className={PANTALLA}>
      <h1 className="text-3xl font-bold text-[#EC4899] mb-6">🌸 Ciclo</h1>
      <form onSubmit={enviar} className={`${TARJETA} space-y-3`}>
        <input type="email" required placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} className={CAMPO} />
        <input type="password" required minLength={6} placeholder="Clave" value={clave} onChange={(e) => setClave(e.target.value)} className={CAMPO} />
        <button className={PRINCIPAL}>{nueva ? "Crear cuenta" : "Entrar"}</button>
        <button type="button" onClick={() => setNueva(!nueva)} className="w-full text-sm text-gray-400 underline">
          {nueva ? "Ya tengo cuenta" : "Quiero crear una cuenta"}
        </button>
        {aviso && <p className="text-sm text-[#FB923C]">{aviso}</p>}
      </form>
    </div>
  );
}

/** "Hoy" se actualiza solo, aunque la app quede abierta de un día para otro */
function useHoy() {
  const [hoy, setHoy] = useState(hoyISO);
  useEffect(() => {
    const revisar = () => setHoy(hoyISO());
    const t = setInterval(revisar, 60_000);
    document.addEventListener("visibilitychange", revisar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", revisar);
    };
  }, []);
  return hoy;
}

function Panel({ userId }: { userId: string }) {
  const c = useCiclo(userId);
  const hoy = useHoy();
  const [sel, setSel] = useState(hoy);
  const [mes, setMes] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [ajustando, setAjustando] = useState(false);

  if (c.cargando) return <div className={PANTALLA}>Cargando tu calendario…</div>;

  const dur = duraciones(c.periodos, c.ajustes);
  const enCurso = periodoEnCurso(c.periodos, hoy);
  const proximo = proximoPeriodo(c.periodos, dur.ciclo, hoy);
  const infoHoy = infoDia(hoy, c.periodos, dur, hoy);
  const empiezaSel = c.periodos.find((p) => p.fecha_inicio === sel);
  const terminable = periodoParaTerminar(sel, c.periodos, hoy);
  const puedeIniciar = !errorAlIniciar(sel, c.periodos, hoy);
  const ciclos = historialCiclos(c.periodos);
  const hayAnterior = !!(localStorage.getItem("ciclo_historial_inicios") || localStorage.getItem("ciclo_ultima_fecha_inicio"));

  const inicioGrid = 1 - mes.getDay();
  const dias = Array.from({ length: 42 }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), inicioGrid + i, 12));
  const cambiarMes = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));

  return (
    <div className={PANTALLA}>
      <div className="flex justify-between items-start mb-5">
        <h1 className="text-3xl font-bold text-[#EC4899]">🌸 Ciclo</h1>
        <button onClick={() => supabase.auth.signOut()} className="text-xs text-gray-400 underline">Salir</button>
      </div>

      {c.error && <p role="alert" className="bg-[#FB923C]/20 border border-[#FB923C]/50 rounded-xl p-3 text-sm mb-4">{c.error}</p>}

      {c.periodos.length === 0 && hayAnterior && (
        <button onClick={c.importarAnterior} disabled={c.ocupado} className={`${SECUNDARIO} mb-4`}>
          Importar mis datos anteriores
        </button>
      )}

      {/* Hoy + acción principal */}
      <div className={`bg-gradient-to-br ${infoHoy ? FASES[infoHoy.fase].fondo : "from-[#47356B] to-[#2A1847]"} rounded-3xl p-6 mb-3`}>
        {infoHoy ? (
          <>
            <div className="text-4xl mb-2">{FASES[infoHoy.fase].icono}</div>
            <p className="text-sm text-white/80">Día {infoHoy.diaCiclo} del ciclo</p>
            <h2 className="text-2xl font-bold">{FASES[infoHoy.fase].nombre}</h2>
          </>
        ) : (
          <h2 className="text-xl font-bold">Anota el primer día que te bajó</h2>
        )}
        {proximo && !enCurso && (
          <p className="text-sm mt-2">
            {proximo.faltan > 0 && `Próximo periodo: ${formatear(proximo.fecha)} (en ${proximo.faltan} días)`}
            {proximo.faltan === 0 && "Tu periodo se espera hoy"}
            {proximo.faltan < 0 && `Atraso de ${-proximo.faltan} días (se esperaba el ${formatear(proximo.fecha)})`}
          </p>
        )}
      </div>

      <button
        disabled={c.ocupado}
        onClick={() => (enCurso ? c.terminar(enCurso.id, hoy) : c.iniciar(hoy))}
        className={`${PRINCIPAL} mb-5`}
      >
        {enCurso ? "✅ Hoy se me terminó" : "🩸 Me bajó hoy"}
      </button>

      {/* Calendario */}
      <div className={TARJETA}>
        <div className="flex items-center justify-between mb-4">
          <button aria-label="Mes anterior" onClick={() => cambiarMes(-1)} className="text-2xl px-3">‹</button>
          <h2 className="font-bold capitalize">{mes.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}</h2>
          <button aria-label="Mes siguiente" onClick={() => cambiarMes(1)} className="text-2xl px-3">›</button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {["D", "L", "M", "M", "J", "V", "S"].map((d, i) => (
            <div key={i} className="text-center text-xs text-gray-500 font-semibold">{d}</div>
          ))}
          {dias.map((f) => {
            const iso = aISO(f);
            const info = infoDia(iso, c.periodos, dur, hoy);
            const r = c.registros[iso];
            // predicción de periodo: rosado suave y borde punteado
            const color = !info ? "border-transparent"
              : info.estimado && info.fase === "menstrual" ? "bg-[#EC4899]/25 border-[#EC4899] border-dashed"
              : `${FASES[info.fase].celda} ${info.estimado ? "border-dashed" : ""}`;
            return (
              <button
                key={iso}
                onClick={() => setSel(iso)}
                aria-label={`${formatear(iso)}${info ? `, ${FASES[info.fase].nombre}` : ""}`}
                className={`relative aspect-square rounded-lg text-xs border ${color} ${f.getMonth() === mes.getMonth() ? "" : "opacity-30"} ${sel === iso ? "ring-2 ring-white" : ""} ${iso === hoy ? "font-bold underline underline-offset-4" : ""}`}
              >
                {f.getDate()}
                {r && (r.sintomas.length > 0 || r.nota.trim()) && (
                  <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-gray-400 mt-3">
          Rosado fuerte: periodo anotado · Punteado: predicción · Morado fuerte: ventana fértil / ovulación · Amarillo: folicular · Morado oscuro: lútea
        </p>
      </div>

      {/* Día seleccionado */}
      <div className={TARJETA}>
        <h2 className="font-bold text-lg">{formatear(sel)}</h2>
        {sel > hoy ? (
          <p className="text-gray-400 text-sm mt-2">Este día aún no llega.</p>
        ) : (
          <>
            <div className="space-y-2 my-4">
              {puedeIniciar && (
                <button disabled={c.ocupado} onClick={() => c.iniciar(sel)} className={PRINCIPAL}>🩸 Me bajó este día</button>
              )}
              {terminable && terminable.fecha_fin !== sel && (
                <button disabled={c.ocupado} onClick={() => c.terminar(terminable.id, sel)} className={SECUNDARIO}>✅ Terminó este día</button>
              )}
              {empiezaSel && (
                <button
                  disabled={c.ocupado}
                  onClick={() => window.confirm("¿Borrar este periodo?") && c.borrar(empiezaSel.id)}
                  className={SECUNDARIO}
                >
                  🗑️ Borrar este periodo
                </button>
              )}
            </div>
            <RegistroDiario key={sel} fecha={sel} registro={c.registros[sel]} guardar={c.guardarRegistro} />
          </>
        )}
      </div>

      {/* Ajustes */}
      <div className={TARJETA}>
        <button onClick={() => setAjustando(!ajustando)} className="w-full flex justify-between font-bold">
          <span>⚙️ Ajustes</span>
          <span className="text-gray-400 text-sm font-normal">ciclo {dur.ciclo} · periodo {dur.periodo} días</span>
        </button>
        {ajustando && (
          <form
            className="space-y-3 mt-4 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              c.guardarAjustes({
                duracion_ciclo: Number(f.get("ciclo")),
                duracion_periodo: Number(f.get("periodo")),
                usar_promedio: f.get("promedio") === "on",
              });
              setAjustando(false);
            }}
          >
            <label className="block">Duración del ciclo
              <input name="ciclo" type="number" required min={20} max={45} defaultValue={c.ajustes.duracion_ciclo} className={CAMPO} />
            </label>
            <label className="block">Duración del periodo
              <input name="periodo" type="number" required min={2} max={10} defaultValue={c.ajustes.duracion_periodo} className={CAMPO} />
            </label>
            <label className="flex gap-2 items-center">
              <input name="promedio" type="checkbox" defaultChecked={c.ajustes.usar_promedio} />
              Calcular con mi promedio real cuando haya datos
            </label>
            <button disabled={c.ocupado} className={PRINCIPAL}>Guardar</button>
          </form>
        )}
      </div>

      {/* Historial */}
      {c.periodos.length > 0 && (
        <div className={TARJETA}>
          <h2 className="font-bold text-lg mb-1">Historial</h2>
          <p className="text-xs text-gray-400 mb-3">{dur.promedioCiclo ? `Ciclo promedio: ${dur.promedioCiclo} días` : "Aún sin promedio"}</p>
          <div className="space-y-2">
            {[...c.periodos].reverse().map((p) => {
              const ciclo = ciclos.find((x) => x.desde === p.fecha_inicio);
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    setSel(p.fecha_inicio);
                    const f = aFecha(p.fecha_inicio);
                    setMes(new Date(f.getFullYear(), f.getMonth(), 1));
                  }}
                  className="w-full text-left bg-[#1B1033] border border-white/10 rounded-xl px-4 py-2.5 text-sm"
                >
                  <span className="block">🩸 {formatear(p.fecha_inicio)}</span>
                  <span className="text-gray-400 text-xs">
                    {p.fecha_fin ? `Duró ${diferenciaDias(p.fecha_inicio, p.fecha_fin) + 1} días` : "Sin fecha de fin"}
                    {ciclo && ` · ciclo de ${ciclo.dias} días`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-xs text-gray-500">Las predicciones son estimaciones. No sirven como método anticonceptivo ni reemplazan una consulta médica.</p>
    </div>
  );
}

function RegistroDiario({ fecha, registro, guardar }: {
  fecha: string;
  registro?: Registro;
  guardar: (fecha: string, cambio: Partial<Registro>) => void;
}) {
  const [nota, setNota] = useState(registro?.nota ?? "");
  const pendiente = useRef<string | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const sintomas = registro?.sintomas ?? [];

  const volcar = () => {
    window.clearTimeout(espera.current);
    if (pendiente.current !== null) guardar(fecha, { nota: pendiente.current });
    pendiente.current = null;
  };
  // si cambias de día o de pantalla, no se pierde lo escrito
  useEffect(() => volcar, []);

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        {SINTOMAS.map(([s, icono]) => {
          const activo = sintomas.includes(s);
          return (
            <button
              key={s}
              aria-pressed={activo}
              onClick={() => guardar(fecha, { sintomas: activo ? sintomas.filter((x) => x !== s) : [...sintomas, s] })}
              className={`px-3 py-1.5 rounded-full text-sm border ${activo ? "bg-gradient-to-r from-[#EC4899] to-[#FB923C] border-transparent" : "bg-[#1B1033] border-white/10 text-gray-300"}`}
            >
              {icono} {s}
            </button>
          );
        })}
      </div>
      <textarea
        rows={3}
        maxLength={2000}
        value={nota}
        placeholder="¿Algo que quieras recordar de este día?"
        onChange={(e) => {
          setNota(e.target.value);
          pendiente.current = e.target.value;
          window.clearTimeout(espera.current);
          espera.current = window.setTimeout(volcar, 800);
        }}
        onBlur={volcar}
        className={`${CAMPO} resize-none`}
      />
    </>
  );
}