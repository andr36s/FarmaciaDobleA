// ── Barra "¿Cómo funciona?" ──────────────────────────────────────
// Va arriba de cada página (la pone Layout). Muestra dónde estás
// (área › página) y, al desplegarla, la explicación de
// utils/explicaciones.js: proceso, complejidad, dónde está el código y la
// pregunta probable del profesor. Si se deja abierta, sigue abierta al
// cambiar de página (útil en la sustentación).

import { useId, useState } from "react";
import { useLocation } from "react-router-dom";
import { explicacionDe } from "../utils/explicaciones.js";
import { RUTAS, SECCIONES } from "../rutas.js";
import Icono from "./Icono.jsx";

const CLAVE = "fda_explicacion_abierta";

function leerAbierta() {
  try {
    return localStorage.getItem(CLAVE) === "1";
  } catch {
    return false;
  }
}

export default function ComoFunciona() {
  const { pathname } = useLocation();
  const [abierta, setAbierta] = useState(leerAbierta);
  const idCuerpo = useId();

  const explicacion = explicacionDe(pathname);
  if (!explicacion) return null; // Inicio, Guía: no llevan barra
  const pagina = RUTAS.find((r) => r.path === pathname);
  const area = SECCIONES.find((s) => s.id === pagina?.seccion) ?? SECCIONES[0];

  function alternar() {
    setAbierta((a) => {
      try {
        localStorage.setItem(CLAVE, a ? "0" : "1");
      } catch {
        /* sin almacenamiento: solo dura en esta página */
      }
      return !a;
    });
  }

  return (
    <section className={`como-funciona area-${area.id}`} aria-label="Explicación de la página">
      <div className="cf-fila">
        <p className="cf-miga">
          <span>
            <Icono nombre={area.icono} tamano={15} /> {area.titulo}
          </span>
          <span aria-hidden="true">›</span>
          <strong>{pagina?.etiqueta}</strong>
        </p>
        <button type="button" className="cf-boton" aria-expanded={abierta} aria-controls={idCuerpo} onClick={alternar}>
          {abierta ? "Ocultar explicación" : "¿Cómo funciona?"}
          <span className="cf-flecha" aria-hidden="true">▾</span>
        </button>
      </div>

      {abierta && (
        <div id={idCuerpo} className="cf-cuerpo">
          <p className="cf-resumen">{explicacion.resumen}</p>
          <div className="cf-columnas">
            <div>
              <h3>Proceso</h3>
              <ol>
                {explicacion.pasos.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
            </div>
            <div>
              {explicacion.complejidad && (
                <>
                  <h3>Complejidad</h3>
                  <p>{explicacion.complejidad}</p>
                </>
              )}
              <h3>Dónde está el código</h3>
              <ul className="cf-codigo">
                {explicacion.codigo.map(([archivo, que]) => (
                  <li key={archivo + que}>
                    <code>{archivo}</code> <span>{que}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="cf-pregunta">
            <p>
              <strong>Pregunta probable:</strong> {explicacion.pregunta.p}
            </p>
            <p>
              <strong>Respuesta:</strong> {explicacion.pregunta.r}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
