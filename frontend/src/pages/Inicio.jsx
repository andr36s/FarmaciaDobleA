// ── Inicio: mapa del proyecto por actividad académica ────────────

import { Link } from "react-router-dom";
import { ACTIVIDADES } from "../utils/actividades.js";

const TECNOLOGIAS = ["JavaScript", "Node.js", "Express", "MongoDB", "React", "Vite", "Recharts"];

export default function Inicio() {
  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>FarmaciaDobleA — Mapa del Proyecto</h1>
          <p className="texto-suave">Programación Avanzada · Institución Universitaria Pascual Bravo</p>
        </div>
      </header>

      <div className="mapa-proyecto">
        {Object.values(ACTIVIDADES).map((a) => (
          <article key={a.numero} className={`actividad-tarjeta act-${a.numero}`}>
            <div className="actividad-cabecera">
              <span className="actividad-icono" aria-hidden="true">{a.icono}</span>
              <div>
                <span className="actividad-numero">Actividad {a.numero}</span>
                <h2>{a.nombre}</h2>
              </div>
            </div>
            <p>{a.descripcion}</p>
            <nav className="actividad-paginas" aria-label={`Páginas de la actividad ${a.numero}`}>
              {a.paginas.map((p) => (
                <Link key={p.ruta} to={p.ruta} className="chip-pagina">
                  {p.texto} →
                </Link>
              ))}
            </nav>
          </article>
        ))}
      </div>

      <div className="panel">
        <h2>Tecnologías</h2>
        <ul className="chips-tecnologia">
          {TECNOLOGIAS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="nota-proyecto texto-suave">
          Todas las estructuras de datos (cola, pila, grafo, Dijkstra, ventana deslizante) están implementadas a mano,
          sin librerías externas.
        </p>
      </div>
    </section>
  );
}
