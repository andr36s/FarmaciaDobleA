// ── Punto de entrada: conecta a MongoDB, prepara el despacho y levanta el servidor ──

import app from "./app.js";
import { conectarDB } from "./config/db.js";
import { PORT, JWT_SECRET } from "./config/parametros.js";
import * as despacho from "./servicios/despacho.js";

async function iniciar() {
  try {
    await conectarDB();
  } catch (error) {
    console.error("❌ No se pudo conectar a MongoDB:", error.message);
    console.error("   Revisa que Mongo esté corriendo y el valor de MONGO_URI en backend/.env");
    process.exit(1);
  }

  // Reconstruye en memoria el grafo, la cola de pendientes y los km acumulados.
  let resumen;
  try {
    resumen = await despacho.inicializar();
  } catch (error) {
    console.error("❌ No se pudo preparar el despacho:", error.message);
    console.error("   Prueba a reiniciar los datos con: npm run seed:todo");
    process.exit(1);
  }
  console.log(
    `🛵 Despacho listo: ${resumen.comunas} comunas, ${resumen.vias} vías, ` +
      `${resumen.enCola} pedidos en cola, ${resumen.km} km acumulados`
  );
  if (resumen.comunas === 0) {
    console.warn("⚠️  El grafo está vacío. Ejecuta primero: npm run seed:todo");
  }

  // Con la llave de ejemplo cualquiera que lea el repositorio podría fabricar tokens.
  if (JWT_SECRET === "cambia_esta_llave_jwt") {
    console.warn("⚠️  JWT_SECRET usa la llave de ejemplo. Define una propia en backend/.env");
  }

  app.listen(PORT, () => {
    console.log(`🚀 Servidor escuchando en http://localhost:${PORT}/api`);
  });
}

iniciar();
