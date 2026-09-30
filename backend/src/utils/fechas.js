// Fecha "AAAA-MM-DD" según la hora LOCAL del servidor. (toISOString usa UTC y,
// según la zona horaria, podría devolver el día anterior o el siguiente.)
export function fechaLocalISO(fecha) {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}
