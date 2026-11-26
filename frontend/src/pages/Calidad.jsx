// ── Calidad de datos: diagnóstico y limpieza ─────────────────────
// Dueño: Solorzano. Empleado: ve el reporte. Admin: ejecuta la limpieza.

import { useEffect, useState } from "react";
import { obtenerCalidad, limpiarDatos } from "../api/inteligencia.js";
import { useAuth } from "../auth/AuthContext.jsx";
import Tarjeta from "../components/Tarjeta.jsx";
import { entero } from "../utils/formato.js";

const TIPOS = {
  vacio: "Vacío",
  formato: "Formato inválido",
  duplicado: "Duplicado",
  fuera_de_rango: "Fuera de rango",
  no_normalizado: "Sin normalizar",
};

export default function Calidad() {
  const { tieneRol } = useAuth();
  const [reporte, setReporte] = useState(null);
  const [limpieza, setLimpieza] = useState(null); // resultado de la última limpieza
  const [error, setError] = useState(null);
  const [limpiando, setLimpiando] = useState(false);

  useEffect(() => {
    obtenerCalidad()
      .then(setReporte)
      .catch((e) => setError(e.message));
  }, []);

  async function limpiar() {
    if (!confirm("Se corregirán automáticamente los registros corregibles. Los rechazados no se tocan. ¿Continuar?")) return;
    setLimpiando(true);
    setError(null);
    try {
      const r = await limpiarDatos();
      setLimpieza(r);
      setReporte(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setLimpiando(false);
    }
  }

  const suma = (campo) => (reporte ?? []).reduce((s, m) => s + m[campo], 0);
  const total = suma("total");

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Calidad de datos</h1>
          <p className="texto-suave">Vacíos, formatos, duplicados, rangos y normalización en cada colección.</p>
        </div>
        {tieneRol("admin") && (
          <button className="boton boton-primario" onClick={limpiar} disabled={limpiando || !reporte}>
            {limpiando ? "Limpiando…" : "Ejecutar limpieza"}
          </button>
        )}
      </header>

      {error && <div className="aviso aviso-error">{error}</div>}
      {limpieza && (
        <div className="aviso aviso-exito">
          Limpieza aplicada: {entero(suma("corregidos"))} registros corregidos. Los rechazados necesitan revisión manual.
        </div>
      )}
      {!reporte && !error && <p className="cargando">Revisando las colecciones…</p>}

      {reporte && (
        <>
          <div className="grid-tarjetas grid-5">
            <Tarjeta titulo="Registros revisados" valor={entero(total)} icono="🔎" />
            <Tarjeta titulo="Válidos" valor={entero(suma("validos"))} detalle={`${((suma("validos") / Math.max(total, 1)) * 100).toFixed(1)} %`} icono="✅" />
            <Tarjeta
              titulo={limpieza ? "Corregidos ahora" : "Corregibles"}
              valor={entero(suma("corregidos"))}
              icono="🧹"
              color="azul"
            />
            <Tarjeta titulo="Rechazados" valor={entero(suma("rechazados"))} detalle="revisión manual" icono="⛔" color="rojo" />
          </div>

          <div className="graficas-dos">
            {reporte.map((m) => (
              <div key={m.modulo} className="panel">
                <div className="panel-cabecera">
                  <h2 style={{ textTransform: "capitalize" }}>{m.modulo}</h2>
                  <span className="texto-suave">
                    {entero(m.validos)} de {entero(m.total)} válidos
                  </span>
                </div>
                <div className="barra" title="Porcentaje de registros válidos">
                  <div className="barra-relleno" style={{ width: `${(m.validos / Math.max(m.total, 1)) * 100}%` }} />
                </div>
                {m.problemas.length === 0 ? (
                  <p className="texto-suave">Sin problemas.</p>
                ) : (
                  <table className="tabla tabla-compacta">
                    <thead>
                      <tr>
                        <th>Campo</th>
                        <th>Problema</th>
                        <th className="derecha">Cantidad</th>
                      </tr>
                    </thead>
                    <tbody>
                      {m.problemas.map((p) => (
                        <tr key={`${p.campo}-${p.tipo}`}>
                          <td><code>{p.campo}</code></td>
                          <td>{TIPOS[p.tipo] ?? p.tipo}</td>
                          <td className="derecha">{p.cantidad}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {m.ejemplos.length > 0 && (
                  <details className="detalles">
                    <summary>Ejemplos</summary>
                    <ul className="lista-simple">
                      {m.ejemplos.map((e) => (
                        <li key={String(e.id)}>
                          <span>
                            <strong>{String(e.id)}</strong> · {e.problemas.join(", ")}
                            {Object.keys(e.cambios).length > 0 && (
                              <span className="linea-secundaria">
                                → {Object.entries(e.cambios).map(([k, v]) => `${k}: "${v}"`).join(", ")}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
