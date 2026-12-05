import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Mail, Lock, Heart } from "lucide-react";
import supabase from "../lib/supabase.js";
import errorSound from "../assets/error.mp3";
import openLoginSound from "../assets/OpenLoguin.mp3";
import fondoNubes from "../assets/nubes.png";

const HEART_PATH =
  "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const reproducirError = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    const audio = new Audio(errorSound);
    audioRef.current = audio;

    audio.play().catch((e) => console.warn("No se pudo reproducir el audio:", e));

    setTimeout(() => {
      audio.pause();
      audio.currentTime = 0;
    }, 1000);
  };

  const reproducirInicio = () => {
    const audio = new Audio(openLoginSound);
    audio.play().catch((e) => console.warn("No se pudo reproducir el audio:", e));
  };

  const abrirDespacio = () => {
    (["left", "right"] as const).forEach((lado) => {
      const puerta = document.createElement("div");
      puerta.style.cssText = `position:fixed;top:0;bottom:0;${lado}:0;width:50.5%;z-index:9999;background:linear-gradient(180deg,#1a0f2e,#2a1240,#1a0f2e);`;
      document.body.appendChild(puerta);

      const destino = lado === "left" ? "-100%" : "100%";
      const animacion = puerta.animate(
        [{ transform: "translateX(0)" }, { transform: `translateX(${destino})` }],
        { duration: 2500, delay: 300, easing: "ease-in-out", fill: "forwards" }
      );
      animacion.onfinish = () => puerta.remove();
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Completa ambos campos para continuar.");
      reproducirError();
      return;
    }

    setCargando(true);

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setCargando(false);

    if (authError) {
      setError("Correo o contraseña incorrectos.");
      reproducirError();
      return;
    }

    reproducirInicio();
    abrirDespacio();
    navigate("/");
  };

  const inputClase =
    "w-full h-[47px] rounded-2xl bg-[#1a0b2e]/50 border border-white/15 text-sm font-semibold text-white placeholder:text-white/95 placeholder:font-semibold focus:outline-none focus:border-pink-400/70 focus:bg-[#1a0b2e]/70 transition shadow-[inset_0_1px_6px_rgba(0,0,0,0.25)]";

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden text-white bg-gradient-to-b from-[#0d0618] via-[#190a2e] to-[#25103f]"
      style={{ fontFamily: "'Outfit', system-ui, -apple-system, 'Segoe UI', sans-serif" }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&display=swap');`}</style>

      {/* Imagen de nubes (se desvanece hacia arriba) */}
      <img
        src={fondoNubes}
        alt=""
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] w-full object-cover object-bottom"
        style={{
          WebkitMaskImage: "linear-gradient(to top, #000 0%, #000 34%, transparent 85%)",
          maskImage: "linear-gradient(to top, #000 0%, #000 34%, transparent 85%)",
        }}
      />

      {/* Contenido: ocupa toda la pantalla, centrado y con scroll si no cabe */}
      <div className="relative z-10 h-full overflow-y-auto overflow-x-hidden">
        <div className="min-h-full flex flex-col items-center justify-center px-6 py-10">
          {/* Parte de arriba */}
          <div className="relative w-full max-w-[22rem] flex flex-col items-center">
            {/* Corazón neón grande de fondo (pegado al logo para que siempre quede alineado) */}
            <div
              className="pointer-events-none absolute -z-10 left-1/2 -top-[88px] w-screen max-w-[520px] -translate-x-1/2"
              style={{
                WebkitMaskImage: "linear-gradient(to bottom, black 45%, transparent 85%)",
                maskImage: "linear-gradient(to bottom, black 45%, transparent 85%)",
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-full">
                <defs>
                  <linearGradient id="neonHeart" gradientUnits="userSpaceOnUse" x1="2" y1="0" x2="22" y2="0">
                    <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.55" />
                    <stop offset="0.45" stopColor="#A855F7" stopOpacity="0.55" />
                    <stop offset="0.7" stopColor="#E11D48" />
                    <stop offset="1" stopColor="#FB923C" />
                  </linearGradient>
                  <filter id="neonBlur" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="0.35" />
                  </filter>
                </defs>
                <path
                  d={HEART_PATH}
                  stroke="url(#neonHeart)"
                  strokeWidth="1"
                  filter="url(#neonBlur)"
                  opacity="0.6"
                />
                <path d={HEART_PATH} stroke="url(#neonHeart)" strokeWidth="0.22" opacity="0.85" />
              </svg>
            </div>

            {/* Logo: dos corazones entrelazados */}
            <svg
              viewBox="0 2 48 28"
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-[84px] drop-shadow-[0_0_10px_rgba(236,72,153,0.5)]"
            >
              <defs>
                <linearGradient id="logoGrad" x1="0" y1="0" x2="0.35" y2="1">
                  <stop offset="0" stopColor="#FB7FB8" />
                  <stop offset="0.5" stopColor="#E545A5" />
                  <stop offset="1" stopColor="#9B4DEB" />
                </linearGradient>
                <clipPath id="logoCruce">
                  <rect x="21.5" y="16" width="4" height="4.6" />
                </clipPath>
              </defs>
              <g transform="translate(0 2) scale(1.2)" stroke="url(#logoGrad)">
                <path d={HEART_PATH} />
              </g>
              <g transform="translate(18 2) scale(1.2)" stroke="url(#logoGrad)">
                <path d={HEART_PATH} />
              </g>
              {/* Cruce: el corazón izquierdo pasa por encima en la parte de abajo */}
              <g clipPath="url(#logoCruce)">
                <g transform="translate(0 2) scale(1.2)" stroke="url(#logoGrad)">
                  <path d={HEART_PATH} />
                </g>
              </g>
            </svg>

            <h1 className="text-[40px] leading-[35px] font-bold tracking-tight text-center">
              Nuestro
              <br />
              Espacio
            </h1>

            {/* Divisor con corazón */}
            <div className="flex items-center gap-3 w-full max-w-[15rem] mt-6 mb-3.5">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-white/30" />
              <Heart size={14} className="fill-pink-500 text-pink-500" />
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-white/30" />
            </div>

            <p className="text-[17px] leading-6 font-bold text-center">Bienvenidos a Nuestro Espacio</p>
            <p className="text-[13px] leading-[18px] font-semibold text-white/60 text-center mt-1 mb-3.5">
              Un lugar para celebrar lo que somos
            </p>

            {/* Tarjeta de vidrio */}
            <form
              onSubmit={handleSubmit}
              className="w-full flex flex-col gap-[18px] rounded-[28px] border border-white/25 backdrop-blur-2xl px-5 pt-7 pb-[30px] shadow-[0_10px_40px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.3)]"
              style={{
                background:
                  "linear-gradient(145deg, rgba(255,255,255,0.18) 0%, rgba(168,85,247,0.13) 45%, rgba(255,255,255,0.06) 100%)",
              }}
            >
              <div className="relative">
                <Mail
                  size={20}
                  strokeWidth={1.8}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-pink-500"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Correo electrónico"
                  autoComplete="email"
                  className={`${inputClase} pl-12 pr-4`}
                />
              </div>

              <div className="relative">
                <Lock
                  size={20}
                  strokeWidth={1.8}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-pink-500"
                />
                <input
                  type={mostrarPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña"
                  autoComplete="current-password"
                  className={`${inputClase} pl-12 pr-12`}
                />
                <button
                  type="button"
                  aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  onClick={() => setMostrarPassword(!mostrarPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/60 hover:text-white/90 transition"
                >
                  {mostrarPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>

              {error && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={cargando}
                className="flex h-[47px] items-center justify-center rounded-2xl bg-gradient-to-b from-[#FF5B8C] to-[#E5336E] text-[17px] font-bold shadow-[0_0_20px_rgba(255,77,125,0.35),inset_0_1px_0_rgba(255,255,255,0.3)] active:scale-95 transition disabled:opacity-60 disabled:active:scale-100"
              >
                {cargando ? (
                  <span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  "Entrar"
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  /* aquí puedes navegar a tu pantalla de recuperar contraseña */
                }}
                className="text-center text-[13px] font-semibold text-[#EE4B9E] hover:text-pink-300 transition"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </form>
          </div>

          {/* Candado-corazón y mensaje */}
          <div className="mt-4 flex flex-col items-center">
            <div className="flex h-[58px] w-[58px] items-center justify-center rounded-full border border-orange-400/50 bg-[#241040]/80 shadow-[0_0_20px_rgba(251,146,60,0.25)]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FB923C"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-8 w-8 drop-shadow-[0_0_6px_rgba(251,146,60,0.5)]"
              >
                <path d="M9.5 9V6.5a2.5 2.5 0 0 1 5 0V9" />
                <path d={HEART_PATH} transform="translate(3 6.25) scale(0.75)" strokeWidth="2.1" />
                <circle cx="12" cy="14.8" r="1" fill="#FB923C" stroke="none" />
              </svg>
            </div>
            <p className="mt-2 text-[13px] font-semibold text-white/70 text-center leading-[17px]">
              Tu espacio privado,
              <br />
              solo para ustedes
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;