// Qué pantalla es "padre" de cada ruta (todo en minúsculas)
const padres: Record<string, string> = {
  // /juegos
  "/juegos/chispa": "/juegos",

  // /fechas
  "/sanvalentin": "/fechas",
  "/aniversario": "/fechas",
  "/floo": "/fechas",

  // /progreso
  "/metas": "/progreso",

  // /nosotros
  "/timeline": "/nosotros",
  "/album": "/nosotros",
  "/cartas": "/nosotros",
  "/playlist": "/nosotros",
  "/comidas": "/nosotros",
  "/peliculasseries": "/nosotros",
  "/figura": "/nosotros",
  "/capsula-del-tiempo": "/nosotros",
};

export function rutaPadre(pathname: string): string | null {
  const p = pathname.toLowerCase();
  if (p === "/" || p === "/login") return null;
  return padres[p] ?? "/";
}