// ── Vaciar transacciones (antes de la generación del docente) ────
// Uso: npm run txn:vaciar
// Borra SOLO las colecciones de transacciones y anomalías y no inserta nada.
// Sirve para que los idTxn que envíe el generador del docente no choquen con
// los del seed (1 a 500), que la API rechazaría con 409.
// Los pedidos, clientes, el grafo y la configuración no se tocan.
//
// Importante: la ventana deslizante vive en la memoria del servidor, así que
// después de vaciar hay que reiniciar el backend (Ctrl+C y npm run dev).

import { conectarDB, desconectarDB } from "../config/db.js";
import Transaccion from "../models/Transaccion.js";
import Anomalia from "../models/Anomalia.js";

async function vaciar() {
  await conectarDB();

  const [transacciones, anomalias] = await Promise.all([
    Transaccion.deleteMany({}),
    Anomalia.deleteMany({}),
  ]);

  console.log("\n✅ Colecciones vaciadas");
  console.log(`   Transacciones borradas: ${transacciones.deletedCount}`);
  console.log(`   Anomalías borradas:     ${anomalias.deletedCount}`);
  console.log("   Reinicia el backend (npm run dev) para limpiar la ventana deslizante en memoria.");
}

vaciar()
  .catch((error) => {
    console.error("❌ Error al vaciar las transacciones:", error.message);
    process.exitCode = 1;
  })
  .finally(() => desconectarDB());
