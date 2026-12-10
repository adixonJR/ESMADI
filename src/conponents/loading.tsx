import { useEffect, useRef, useState } from "react";

const HEART_PATH =
  "M12 21.35c-.3 0-.6-.1-.83-.32C7.14 17.9 3 14.14 3 9.86 3 6.98 5.2 4.75 8 4.75c1.62 0 3.16.79 4 2.08.84-1.29 2.38-2.08 4-2.08 2.8 0 5 2.23 5 5.11 0 4.28-4.14 8.04-8.17 11.17-.23.22-.53.32-.83.32z";

interface LoadingScreenProps {
  onFinish: () => void;
  soundEnabled?: boolean;
}

export default function LoadingScreen({
  onFinish,
  soundEnabled = true,
}: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Se sortean una sola vez para que los corazones de fondo no salten
  const [hearts] = useState(() =>
    Array.from({ length: 9 }, () => ({
      left: Math.random() * 100,
      size: 10 + Math.random() * 16,
      duration: 6 + Math.random() * 6,
      delay: -Math.random() * 5,
    }))
  );

  // --- Sonido de "carga": tick suave que sube de tono ---
  const playLoadingTick = (currentProgress: number) => {
    if (!soundEnabled) return;

    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const now = ctx.currentTime;

      const baseFreq = 440;
      const freq = baseFreq + (currentProgress / 100) * 440;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {
      // Si el navegador bloquea autoplay, fallamos en silencio
    }
  };

  // --- Sonido de "ding" suave al terminar (ahora suena completo, sin cortarse) ---
  const playChime = (): number => {
    if (!soundEnabled || !audioCtxRef.current) return 0;
    const ctx = audioCtxRef.current;
    const now = ctx.currentTime;

    const notas = [880, 1108.7, 1318.5]; // acorde un poco más completo
    let finalStop = 0;

    notas.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.04 + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1 + i * 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = now + i * 0.06;
      const stop = now + 1.2 + i * 0.06;
      osc.start(start);
      osc.stop(stop);
      finalStop = Math.max(finalStop, stop);
    });

    // Devuelve cuánto falta (en ms) para que termine de sonar del todo
    return Math.max(0, (finalStop - now) * 1000);
  };

  useEffect(() => {
    const duration = 1000;
    const interval = 20;
    const step = 100 / (duration / interval);
    let lastTick = 0;

    let current = 0;

    const timer = setInterval(() => {
      current = Math.min(100, current + step);
      setProgress(current);

      if (Math.floor(current / 8) > lastTick) {
        lastTick = Math.floor(current / 8);
        playLoadingTick(current);
      }

      if (current >= 100) {
        clearInterval(timer);
        const restante = playChime();
        // Espera a que el sonido termine completo antes de navegar
        setTimeout(onFinish, Math.max(500, restante));
      }
    }, interval);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Distancia entre los dos corazones: 56px al empezar, 0 al unirse
  const gap = 56 * (1 - Math.pow(progress / 100, 2));
  const unidos = progress >= 100;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#1a0f2e] via-[#2a1240] to-[#1a0f2e] text-white">
      {/* Corazones flotantes de fondo */}
      <div className="pointer-events-none absolute inset-0">
        {hearts.map((h, i) => (
          <svg
            key={i}
            viewBox="0 0 24 24"
            className="absolute select-none opacity-0"
            style={{
              left: `${h.left}%`,
              bottom: "-10%",
              width: `${h.size}px`,
              height: `${h.size}px`,
              animation: `floatUp ${h.duration}s linear ${h.delay}s infinite`,
              fill: i % 2 === 0 ? "#ff6fa5" : "#c084fc",
            }}
          >
            <path d="M12 21.35c-.3 0-.6-.1-.83-.32C7.14 17.9 3 14.14 3 9.86 3 6.98 5.2 4.75 8 4.75c1.62 0 3.16.79 4 2.08.84-1.29 2.38-2.08 4-2.08 2.8 0 5 2.23 5 5.11 0 4.28-4.14 8.04-8.17 11.17-.23.22-.53.32-.83.32z" />
          </svg>
        ))}
      </div>

      {/* Resplandor central */}
      <div className="absolute h-72 w-72 rounded-full bg-pink-500/20 blur-3xl" />

      {/* Dos corazones que se unen a medida que carga */}
      <div className="relative mb-8 flex h-24 w-48 items-center justify-center">
        {!unidos ? (
          <>
            {/* Chispa entre ambos: crece al acercarse */}
            <div
              className="absolute h-10 w-10 rounded-full bg-amber-200/60 blur-lg"
              style={{ transform: `scale(${0.3 + progress / 70})`, opacity: progress / 100 }}
            />
            {[-1, 1].map((lado) => (
              <div
                key={lado}
                className="absolute"
                style={{ transform: `translateX(${lado * gap}px) rotate(${(lado * gap) / 3}deg)` }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`h-14 w-14 ${
                    lado < 0
                      ? "fill-pink-400 drop-shadow-[0_0_10px_rgba(244,114,182,0.8)]"
                      : "fill-purple-400 drop-shadow-[0_0_10px_rgba(192,132,252,0.8)]"
                  }`}
                  style={{ animation: `latido 0.5s ease-in-out ${lado < 0 ? 0 : 0.25}s infinite` }}
                >
                  <path d={HEART_PATH} />
                </svg>
              </div>
            ))}
          </>
        ) : (
          <>
            <div
              className="absolute h-20 w-20 rounded-full border-2 border-pink-200"
              style={{ animation: "onda 0.8s ease-out forwards" }}
            />
            {/* Corazoncitos que salen disparados */}
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="absolute" style={{ transform: `rotate(${i * 36}deg)` }}>
                <svg
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 ${i % 2 ? "fill-purple-300" : "fill-pink-300"}`}
                  style={{ animation: "estallido 0.8s ease-out forwards" }}
                >
                  <path d={HEART_PATH} />
                </svg>
              </div>
            ))}
            <svg
              viewBox="0 0 24 24"
              className="relative h-20 w-20 drop-shadow-[0_0_18px_rgba(244,114,182,0.95)]"
              style={{ animation: "fusion 0.9s ease-out both" }}
            >
              <defs>
                <linearGradient id="union" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="20%" stopColor="#f472b6" />
                  <stop offset="85%" stopColor="#c084fc" />
                </linearGradient>
              </defs>
              <path d={HEART_PATH} fill="url(#union)" />
            </svg>
          </>
        )}
      </div>

      {/* Texto */}
      <div className="mb-1 bg-gradient-to-r from-pink-300 via-purple-300 to-pink-300 bg-clip-text text-3xl font-bold tracking-wide text-transparent">
        Chispa
      </div>
      <p className="mb-8 text-xs text-white/50">Uniendo nuestros corazones...</p>

      {/* Barra de progreso */}
      <div className="h-1.5 w-56 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-pink-400 via-fuchsia-400 to-purple-400 shadow-[0_0_10px_rgba(244,114,182,0.7)] transition-all duration-75 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>

      <span className="mt-3 text-xs text-white/40">
        {Math.floor(progress)}%
      </span>

      {/* Keyframes personalizados */}
      <style>{`
        @keyframes latido {
          0%, 100% { transform: scale(1); }
          30% { transform: scale(1.18); }
        }
        @keyframes fusion {
          0% { transform: scale(0.6); }
          30% { transform: scale(1.45); }
          50% { transform: scale(1); }
          70% { transform: scale(1.2); }
          100% { transform: scale(1.05); }
        }
        @keyframes onda {
          from { transform: scale(0.4); opacity: 1; }
          to { transform: scale(2.6); opacity: 0; }
        }
        @keyframes estallido {
          from { transform: translateY(0) scale(0.4); opacity: 1; }
          to { transform: translateY(-72px) scale(1); opacity: 0; }
        }
        @keyframes floatUp {
          0% { transform: translateY(0) scale(0.8); opacity: 0; }
          10% { opacity: 0.9; }
          90% { opacity: 0.5; }
          100% { transform: translateY(-110vh) scale(1.1); opacity: 0; }
        }
      `}</style>
    </div>
  );
}