// src/conponents/RetrocesoSeguro.tsx
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { rutaPadre } from "../utils/rutaPadre";

export default function RetrocesoSeguro() {
  const location = useLocation();
  const navigate = useNavigate();
  const hecho = useRef(false);

  // Si la app arranca en una página interna, pone el padre debajo en el historial
  useEffect(() => {
    if (hecho.current) return;
    hecho.current = true;

    const padre = rutaPadre(location.pathname);
    if (!padre) return;
    if (window.history.state?.idx !== 0) return;

    const actual = location.pathname + location.search;
    navigate(padre, { replace: true });
    navigate(actual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}