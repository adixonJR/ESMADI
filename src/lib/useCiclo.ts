import { useCallback, useEffect, useRef, useState } from "react";
import  supabase  from "./supabase";
import { AJUSTES_INICIALES, errorAlIniciar, hoyISO } from "./ciclo";
import type { Ajustes, Periodo } from "./ciclo";

export interface Registro {
  sintomas: string[];
  nota: string;
}

const FECHA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;

function leerLocal<T>(clave: string, defecto: T): T {
  try {
    const valor = localStorage.getItem(clave);
    return valor ? (JSON.parse(valor) as T) : defecto;
  } catch {
    return defecto;
  }
}

export function useCiclo(userId: string) {
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [registros, setRegistros] = useState<Record<string, Registro>>({});
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_INICIALES);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<Record<string, Registro>>({});
  const cola = useRef<Promise<unknown>>(Promise.resolve()); // guarda en orden
  const pendientes = useRef(0); // guardados de registros aún en vuelo

  const cargar = useCallback(async () => {
    const [p, r, a] = await Promise.all([
      supabase.from("periodos").select("id, fecha_inicio, fecha_fin").order("fecha_inicio"),
      supabase.from("registros_diarios").select("fecha, sintomas, nota").order("fecha", { ascending: false }).limit(1000),
      supabase.from("ajustes_ciclo").select("duracion_ciclo, duracion_periodo, usar_promedio").maybeSingle(),
    ]);
    if (p.error || r.error || a.error) {
      setError("No se pudieron cargar tus datos. Revisa tu conexión.");
    } else {
      setPeriodos((p.data ?? []) as Periodo[]);
      // Si hay guardados pendientes, lo local es más nuevo que el servidor: no lo pisamos
      if (pendientes.current === 0) {
        const filas = (r.data ?? []) as { fecha: string; sintomas: string[] | null; nota: string | null }[];
        ref.current = Object.fromEntries(
          filas.map((x) => [x.fecha, { sintomas: x.sintomas ?? [], nota: x.nota ?? "" }])
        );
        setRegistros(ref.current);
      }
      if (a.data) setAjustes(a.data as Ajustes);
      setError(null);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar, userId]);

  const ejecutar = async (accion: () => PromiseLike<{ error: unknown }>) => {
    setOcupado(true);
    setError(null);
    const { error } = await accion();
    if (!error) await cargar();
    else setError("No se pudo guardar. Revisa que las fechas no se crucen e inténtalo de nuevo.");
    setOcupado(false);
  };

  const iniciar = async (fecha: string) => {
    const problema = errorAlIniciar(fecha, periodos, hoyISO());
    if (problema) return setError(problema);
    await ejecutar(() => supabase.from("periodos").insert({ user_id: userId, fecha_inicio: fecha }));
  };

  const terminar = (id: string, fecha: string | null) =>
    ejecutar(() => supabase.from("periodos").update({ fecha_fin: fecha }).eq("id", id));

  const borrar = (id: string) => ejecutar(() => supabase.from("periodos").delete().eq("id", id));

  const guardarRegistro = useCallback(
    (fecha: string, cambio: Partial<Registro>) => {
      const nuevo = { ...(ref.current[fecha] ?? { sintomas: [], nota: "" }), ...cambio };
      ref.current = { ...ref.current, [fecha]: nuevo };
      setRegistros(ref.current);
      pendientes.current += 1;
      cola.current = cola.current.then(async () => {
        try {
          const { error } = await supabase
            .from("registros_diarios")
            .upsert({ user_id: userId, fecha, ...nuevo }, { onConflict: "user_id,fecha" });
          if (error) setError("No se guardó el registro del día.");
        } catch {
          setError("No se guardó el registro del día.");
        } finally {
          pendientes.current -= 1;
        }
      });
    },
    [userId]
  );

  const guardarAjustes = async (nuevo: Ajustes) => {
    await ejecutar(() => supabase.from("ajustes_ciclo").upsert({ user_id: userId, ...nuevo }));
  };

  /** Sube lo que tenías guardado en el navegador con la versión anterior */
  const importarAnterior = async () => {
    setOcupado(true);
    try {
      const lista = leerLocal<string[]>("ciclo_historial_inicios", []);
      const legacy = localStorage.getItem("ciclo_ultima_fecha_inicio");
      if (!lista.length && legacy) lista.push(legacy);
      const inicios = [...new Set(lista)].filter((f) => FECHA_VALIDA.test(f));

      if (inicios.length) {
        const { error } = await supabase
          .from("periodos")
          .upsert(
            inicios.map((fecha_inicio) => ({ user_id: userId, fecha_inicio })),
            { onConflict: "user_id,fecha_inicio", ignoreDuplicates: true }
          );
        if (error) throw error;
      }

      const viejos = leerLocal<Record<string, Partial<Registro>>>("ciclo_registros", {});
      const filas = Object.entries(viejos)
        .filter(([fecha]) => FECHA_VALIDA.test(fecha))
        .map(([fecha, r]) => ({
          user_id: userId,
          fecha,
          sintomas: Array.isArray(r?.sintomas) ? r.sintomas : [],
          nota: String(r?.nota ?? "").slice(0, 2000),
        }));
      if (filas.length) {
        const { error } = await supabase.from("registros_diarios").upsert(filas, { onConflict: "user_id,fecha" });
        if (error) throw error;
      }

      ["ciclo_historial_inicios", "ciclo_ultima_fecha_inicio", "ciclo_registros"].forEach((k) => localStorage.removeItem(k));
      await cargar();
    } catch {
      setError("No se pudo importar. Tus datos anteriores siguen en este navegador.");
    }
    setOcupado(false);
  };

  return { periodos, registros, ajustes, cargando, ocupado, error, iniciar, terminar, borrar, guardarRegistro, guardarAjustes, importarAnterior };
}