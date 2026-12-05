export interface Periodo {
  id: string;
  fecha_inicio: string; // YYYY-MM-DD
  fecha_fin: string | null;
}

export interface Ajustes {
  duracion_ciclo: number;
  duracion_periodo: number;
  usar_promedio: boolean;
}

export const AJUSTES_INICIALES: Ajustes = { duracion_ciclo: 28, duracion_periodo: 5, usar_promedio: true };
export const MAX_ABIERTO = 10; // días que un periodo sin fin se considera "en curso"
export const MAX_PERIODO = 15; // igual que la restricción de la base de datos
export const MIN_ENTRE_INICIOS = 10;

/* ---------- Fechas en hora LOCAL (toISOString usa UTC y cambia el día) ---------- */
export function aISO(d: Date) {
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}
export function aFecha(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d, 12);
}
export const hoyISO = () => aISO(new Date());
export function sumarDias(iso: string, n: number) {
  const f = aFecha(iso);
  f.setDate(f.getDate() + n);
  return aISO(f);
}
export const diferenciaDias = (a: string, b: string) =>
  Math.round((aFecha(b).getTime() - aFecha(a).getTime()) / 86_400_000);
export const formatear = (iso: string) =>
  aFecha(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

/* ---------- Cálculos ---------- */
export function historialCiclos(periodos: Periodo[]) {
  return periodos.slice(1).map((p, i) => ({
    desde: periodos[i].fecha_inicio,
    hasta: p.fecha_inicio,
    dias: diferenciaDias(periodos[i].fecha_inicio, p.fecha_inicio),
  }));
}

const promedio = (v: number[]) => (v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null);

export function duraciones(periodos: Periodo[], aj: Ajustes) {
  // Solo los últimos 6 valores razonables (un mes sin anotar no daña el promedio)
  const ciclos = historialCiclos(periodos).map((c) => c.dias).filter((d) => d >= 20 && d <= 45).slice(-6);
  const sangrados = periodos
    .filter((p) => p.fecha_fin)
    .map((p) => diferenciaDias(p.fecha_inicio, p.fecha_fin!) + 1)
    .filter((d) => d >= 2 && d <= 10)
    .slice(-6);
  return {
    ciclo: (aj.usar_promedio && promedio(ciclos)) || aj.duracion_ciclo,
    periodo: (aj.usar_promedio && promedio(sangrados)) || aj.duracion_periodo,
    promedioCiclo: promedio(ciclos),
  };
}

export function periodoEnCurso(periodos: Periodo[], hoy: string) {
  const p = periodos[periodos.length - 1];
  if (!p || p.fecha_fin) return null;
  const d = diferenciaDias(p.fecha_inicio, hoy);
  return d >= 0 && d < MAX_ABIERTO ? p : null;
}

export function proximoPeriodo(periodos: Periodo[], ciclo: number, hoy: string) {
  const ultimo = periodos[periodos.length - 1];
  if (!ultimo) return null;
  const fecha = sumarDias(ultimo.fecha_inicio, ciclo);
  return { fecha, faltan: diferenciaDias(hoy, fecha) }; // negativo = atraso
}

export type Fase = "menstrual" | "fertil" | "ovulacion" | "folicular" | "lutea" | "atraso";

export interface InfoDia {
  fase: Fase;
  diaCiclo: number;
  estimado: boolean; // true = predicción, false = anotado por la usuaria
}

function faseDe(dia: number, largo: number, periodo: number): Fase {
  const ovulacion = largo - 14;
  if (dia <= periodo) return "menstrual";
  if (dia === ovulacion) return "ovulacion";
  if (dia >= ovulacion - 5 && dia <= ovulacion + 1) return "fertil";
  return dia < ovulacion ? "folicular" : "lutea";
}

export function infoDia(
  fecha: string,
  periodos: Periodo[],
  dur: { ciclo: number; periodo: number },
  hoy: string
): InfoDia | null {
  let i = periodos.length - 1;
  while (i >= 0 && periodos[i].fecha_inicio > fecha) i--;
  if (i < 0) return null;

  const p = periodos[i];
  const siguiente = periodos[i + 1];
  const dia = diferenciaDias(p.fecha_inicio, fecha) + 1;
  const largo = siguiente ? diferenciaDias(p.fecha_inicio, siguiente.fecha_inicio) : dur.ciclo;
  const abierto = periodoEnCurso(periodos, hoy)?.id === p.id;
  const finEstimado = sumarDias(p.fecha_inicio, dur.periodo - 1);

  // 1) Días de sangrado anotados
  const finReal = p.fecha_fin ?? (abierto ? hoy : p.fecha_inicio);
  if (fecha <= finReal) return { fase: "menstrual", diaCiclo: dia, estimado: false };
  if (!p.fecha_fin && fecha <= finEstimado) return { fase: "menstrual", diaCiclo: dia, estimado: true };

  // 2) Ciclo ya cerrado por el siguiente periodo
  if (siguiente) {
    if (largo > 60) return null; // hueco sin datos
    return { fase: faseDe(dia, largo, 0), diaCiclo: dia, estimado: false };
  }

  // 3) Ciclo actual
  if (dia <= dur.ciclo) return { fase: faseDe(dia, dur.ciclo, 0), diaCiclo: dia, estimado: fecha > hoy };

  // 4) Pasó la fecha esperada y no se anotó nada: es atraso, no se inventa un periodo
  if (fecha <= hoy) return { fase: "atraso", diaCiclo: dia, estimado: false };

  // 5) Predicciones futuras
  const esperado = sumarDias(p.fecha_inicio, dur.ciclo);
  const base = esperado > hoy ? esperado : sumarDias(hoy, 1);
  if (fecha < base) return null;
  const diaPred = (diferenciaDias(base, fecha) % dur.ciclo) + 1;
  return { fase: faseDe(diaPred, dur.ciclo, dur.periodo), diaCiclo: diaPred, estimado: true };
}

/* ---------- Validaciones al anotar ---------- */
export function errorAlIniciar(fecha: string, periodos: Periodo[], hoy: string) {
  if (!fecha) return "Elige una fecha.";
  if (fecha > hoy) return "No puedes anotar un día que aún no llega.";
  const cerca = periodos.find(
    (p) =>
      Math.abs(diferenciaDias(p.fecha_inicio, fecha)) < MIN_ENTRE_INICIOS ||
      (p.fecha_fin && fecha >= p.fecha_inicio && fecha <= p.fecha_fin)
  );
  return cerca ? `Ya tienes un periodo anotado el ${formatear(cerca.fecha_inicio)}. Bórralo si te equivocaste.` : null;
}

/** Periodo al que se le puede poner (o corregir) el fin en esa fecha */
export function periodoParaTerminar(fecha: string, periodos: Periodo[], hoy: string) {
  if (fecha > hoy) return null;
  const p = [...periodos].reverse().find((x) => x.fecha_inicio <= fecha);
  return p && diferenciaDias(p.fecha_inicio, fecha) < MAX_PERIODO ? p : null;
}
