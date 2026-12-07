import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const BORDE = 24;      // px desde el borde izquierdo donde empieza el gesto
const DISTANCIA = 80;  // px mínimos hacia la derecha
const MAX_VERTICAL = 60;

export default function SwipeBack() {
  const navigate = useNavigate();
  const location = useLocation();
  const inicio = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const enRaiz = ["/", "/login"].includes(location.pathname.toLowerCase());

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      inicio.current = t.clientX <= BORDE ? { x: t.clientX, y: t.clientY } : null;
    };

    const onEnd = (e: TouchEvent) => {
      if (!inicio.current || enRaiz) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - inicio.current.x;
      const dy = Math.abs(t.clientY - inicio.current.y);
      inicio.current = null;
      if (dx > DISTANCIA && dy < MAX_VERTICAL) navigate(-1);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [location.pathname, navigate]);

  return null;
}