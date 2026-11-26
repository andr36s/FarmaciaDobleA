// ── Franja de actividad ──────────────────────────────────────────
// Muestra debajo del título a qué actividad académica pertenece la página.

import { useId, useState } from "react";
import { ACTIVIDADES } from "../utils/actividades.js";

/**
 * Franja que indica a qué actividad académica pertenece la página y, al
 * desplegarla, qué requisitos de esa actividad se cumplen aquí.
 *   actividad: 1, 2 o 3 · titulo: nombre de la actividad · requisitos: string[]
 */
export default function BannerActividad({ actividad, titulo = ACTIVIDADES[actividad]?.titulo, requisitos = [] }) {
  const [abierto, setAbierto] = useState(false);
  const idLista = useId();

  return (
    <section className={`banner-actividad act-${actividad}`} aria-label={`Actividad ${actividad}`}>
      <div className="banner-fila">
        <p className="banner-texto">
          <strong>Actividad {actividad}</strong>
          <span>{titulo}</span>
        </p>
        {requisitos.length > 0 && (
          <button
            type="button"
            className="banner-boton"
            aria-expanded={abierto}
            aria-controls={idLista}
            onClick={() => setAbierto((a) => !a)}
          >
            {abierto ? "Ocultar requisitos" : "Ver requisitos"}
            <span className="banner-flecha" aria-hidden="true">▾</span>
          </button>
        )}
      </div>
      {abierto && (
        <ul id={idLista} className="banner-requisitos">
          {requisitos.map((r) => (
            <li key={r}>
              <span aria-hidden="true">✅</span> {r}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
