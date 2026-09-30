// Crea un Error con código HTTP. El manejador central de app.js responde
// con ese status y el mensaje (siempre en español).
export function errorHttp(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

