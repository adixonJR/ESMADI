import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import supabase from "../lib/supabase";

async function prepararNotificaciones() {
  const permiso = await LocalNotifications.requestPermissions();

  if (permiso.display !== "granted") {
    console.log("Permiso denegado");
    return false;
  }

  // Los canales solo existen en Android
  if (Capacitor.getPlatform() === "android") {
    await LocalNotifications.createChannel({
      id: "general",
      name: "General",
      importance: 5,
    });
  }

  return true;
}

// Notificación de prueba (sale a los 5 segundos)
export async function pedirPermisoNotificaciones() {
  if (!(await prepararNotificaciones())) return;

  await LocalNotifications.schedule({
    notifications: [
      {
        id: 100,
        title: "Hola ❤️",
        body: "Esta es una prueba de notificación",
        channelId: "general",
        schedule: {
          at: new Date(Date.now() + 5000),
        },
      },
    ],
  });

  console.log("Notificación programada");
}

async function notificar(titulo: string, texto: string) {
  const permiso = await LocalNotifications.checkPermissions();
  if (permiso.display !== "granted") return;

  // Sin "schedule", la notificación sale al instante
  await LocalNotifications.schedule({
    notifications: [
      {
        id: Math.floor(Math.random() * 2147483647),
        title: titulo,
        body: texto.length > 100 ? `${texto.slice(0, 100)}...` : texto,
        channelId: "general",
      },
    ],
  });
}

// Quién está usando este teléfono
function usuarioDeEsteTelefono() {
  return localStorage.getItem("usuario") ?? "Esmeralda";
}

let escuchando = false;

// Avisa cuando la otra persona escribe una carta o una respuesta
export function escucharCartas() {
  if (escuchando) return; // evita notificaciones duplicadas
  escuchando = true;

  prepararNotificaciones().catch(console.error);

  supabase
    .channel("notificaciones-cartas")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "cartas" },
      (payload) => {
        const carta = payload.new as { autor: string; titulo: string };
        if (carta.autor === usuarioDeEsteTelefono()) return;
        notificar(`${carta.autor} te escribió una carta 💌`, carta.titulo).catch(
          console.error
        );
      }
    )
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "respuestas" },
      (payload) => {
        const resp = payload.new as { autor: string; contenido: string };
        if (resp.autor === usuarioDeEsteTelefono()) return;
        notificar(`${resp.autor} respondió en Cartas ❤️`, resp.contenido).catch(
          console.error
        );
      }
    )
    .subscribe();
}