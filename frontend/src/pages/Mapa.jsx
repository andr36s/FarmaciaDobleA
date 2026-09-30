// ── Mapa: grafo de comunas y ruta más corta desde la sede ────────

import { useEffect, useState } from "react";
import GrafoSVG from "../components/GrafoSVG.jsx";
import { obtenerGrafo, obtenerRuta } from "../api/cliente.js";
import { km } from "../utils/formato.js";
import BannerActividad from "../components/BannerActividad.jsx";

const DESTINO_INICIAL = "popular";

// Requisitos de la Actividad 2 que se cumplen en esta página.
const REQUISITOS = [
  "Representación visual del grafo",
  "Dijkstra interactivo con selección de destino",
  "Tabla de distancias desde la sede a cada comuna",
];

export default function Mapa() {
  const [grafo, setGrafo] = useState(null);
  const [destino, setDestino] = useState(DESTINO_INICIAL);
  const [ruta, setRuta] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    obtenerGrafo()
      .then(setGrafo)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    obtenerRuta(destino)
      .then((r) => {
        setRuta(r);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [destino]);

  const nombre = (id) => grafo?.nodos.find((n) => n.id === id)?.nombre ?? id;

  // Tabla de distancias ordenada de la más cercana a la más lejana.
  const distancias = ruta
    ? Object.entries(ruta.distancias).sort(([, a], [, b]) => (a ?? Infinity) - (b ?? Infinity))
    : [];

  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>Mapa de comunas</h1>
          <p className="texto-suave">
            Grafo no dirigido y ponderado (km). Pulsa una comuna para ver la ruta más corta desde la sede.
          </p>
        </div>
      </header>

      <BannerActividad actividad={2} requisitos={REQUISITOS} />

      {error && <div className="aviso aviso-error">{error}</div>}
      {!grafo && !error && <p className="cargando">Cargando mapa…</p>}

      {grafo && (
        <div className="mapa-grid">
          <div className="panel">
            <div className="panel-cabecera">
              <label className="etiqueta-campo en-linea">
                Destino
                <select className="campo" value={destino} onChange={(e) => setDestino(e.target.value)}>
                  {grafo.nodos
                    .filter((n) => n.id !== grafo.sede)
                    .map((n) => (
                      <option key={n.id} value={n.id}>{n.nombre}</option>
                    ))}
                </select>
              </label>
              <div className="leyenda">
                <span><i className="ley-sede" /> Sede</span>
                <span><i className="ley-ruta" /> Ruta más corta</span>
                <span><i className="ley-destino" /> Destino</span>
              </div>
            </div>
            <div className="mapa-grande">
              <GrafoSVG
                nodos={grafo.nodos}
                aristas={grafo.aristas}
                sede={grafo.sede}
                ruta={ruta?.camino ?? []}
                destino={destino}
                onSeleccionar={setDestino}
              />
            </div>
          </div>

          <div className="columna">
            {ruta && (
              <div className="panel">
                <h2>Ruta a {nombre(destino)}</h2>
                <ol className="ruta-pasos">
                  {ruta.caminoNombres.map((n, i) => (
                    <li key={n} className={i === 0 ? "origen" : i === ruta.caminoNombres.length - 1 ? "fin" : ""}>{n}</li>
                  ))}
                </ol>
                <dl className="metricas">
                  <div><dt>Distancia (ida)</dt><dd>{km(ruta.distancia)}</dd></div>
                  <div><dt>Tramos</dt><dd>{ruta.camino.length - 1}</dd></div>
                  <div><dt>Operaciones</dt><dd>{ruta.operaciones}</dd></div>
                </dl>
                <p className="texto-suave">
                  Dijkstra elige en cada paso la comuna no visitada más cercana y relaja sus vías. Con
                  V = {grafo.nodos.length} comunas y E = {grafo.aristas.length} vías, la versión con arreglo cuesta
                  O(V²): {grafo.nodos.length}² + 2·{grafo.aristas.length} = {ruta.operaciones} operaciones.
                </p>
              </div>
            )}

            <div className="panel">
              <h2>Distancias desde {nombre(grafo.sede)}</h2>
              <div className="tabla-contenedor">
                <table className="tabla tabla-compacta">
                  <thead>
                    <tr>
                      <th>Comuna</th>
                      <th className="derecha">Distancia mínima</th>
                    </tr>
                  </thead>
                  <tbody>
                    {distancias.map(([id, valor]) => (
                      <tr
                        key={id}
                        className={`${id === destino ? "fila-activa" : ""}${id !== grafo.sede ? " fila-clicable" : ""}`}
                        onClick={id !== grafo.sede ? () => setDestino(id) : undefined}
                      >
                        <td>{nombre(id)}{id === grafo.sede && <span className="etiqueta">sede</span>}</td>
                        <td className="derecha">{valor === null ? "—" : km(valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
