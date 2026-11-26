// ── Mapa de comunas en SVG ───────────────────────────────────────
// Dibuja el grafo (comunas y vías con sus km), destaca la sede y resalta el
// camino de Dijkstra que reciba. Lo usan Mapa y Despacho.

import { useLayoutEffect, useMemo, useRef } from "react";

// Lienzo de 800x600 donde el backend ubica los nodos (se usa si no hay nodos).
const ANCHO = 800;
const ALTO = 600;

/** Clave única para una arista no dirigida: "a|b" con los ids ordenados. */
const claveArista = (a, b) => [a, b].sort().join("|");

/**
 * Dibuja el grafo de comunas.
 * @param nodos       [{ id, nombre, x, y }]
 * @param aristas     [{ origen, destino, km }]
 * @param sede        id de la comuna sede
 * @param ruta        ids del camino a resaltar (de la sede al destino)
 * @param destino     id del destino (se marca aunque no haya ruta)
 * @param onSeleccionar(id)  si se pasa, los nodos se pueden pulsar
 * @param compacto    versión pequeña (sin etiquetas de km)
 */
export default function GrafoSVG({
  nodos = [],
  aristas = [],
  sede,
  ruta = [],
  destino,
  onSeleccionar,
  compacto = false,
}) {
  const posicion = useMemo(() => Object.fromEntries(nodos.map((n) => [n.id, n])), [nodos]);

  const aristasEnRuta = useMemo(() => {
    const claves = new Set();
    for (let i = 0; i < ruta.length - 1; i++) claves.add(claveArista(ruta[i], ruta[i + 1]));
    return claves;
  }, [ruta]);

  const nodosEnRuta = useMemo(() => new Set(ruta), [ruta]);

  // Trazo de la ruta como "M x y L x y ...": se usa para dibujarla y para mover la moto.
  const trazo = ruta
    .map((id, i) => (posicion[id] ? `${i === 0 ? "M" : "L"} ${posicion[id].x} ${posicion[id].y}` : ""))
    .join(" ");
  const claveRuta = ruta.join(">");

  // La animación SMIL de la moto se inicia a mano cada vez que cambia la ruta.
  // (Con begin="0s" un elemento agregado después de cargar la página
  // aparecería ya al final del recorrido.)
  // useLayoutEffect: arranca antes de pintar, así la moto nunca se ve en (0, 0).
  const animacionMoto = useRef(null);
  useLayoutEffect(() => {
    animacionMoto.current?.beginElement?.();
  }, [claveRuta]);

  const duracionMoto = `${Math.max(1.2, ruta.length * 0.55)}s`;

  // Se recorta el lienzo al área que ocupan los nodos (más un margen para
  // los nombres), así el mapa aprovecha todo el espacio disponible.
  const viewBox = useMemo(() => {
    if (nodos.length === 0) return `0 0 ${ANCHO} ${ALTO}`;
    const xs = nodos.map((n) => n.x);
    const ys = nodos.map((n) => n.y);
    const margenX = 75;
    const minX = Math.min(...xs) - margenX;
    const minY = Math.min(...ys) - 35;
    const ancho = Math.max(...xs) - Math.min(...xs) + 2 * margenX;
    const alto = Math.max(...ys) - Math.min(...ys) + 35 + 50;
    return `${minX} ${minY} ${ancho} ${alto}`;
  }, [nodos]);

  return (
    <svg
      className={`grafo${compacto ? " grafo-compacto" : ""}`}
      viewBox={viewBox}
      role="img"
      aria-label="Mapa de comunas de Medellín"
    >
      {/* Aristas */}
      {aristas.map((a) => {
        const p1 = posicion[a.origen];
        const p2 = posicion[a.destino];
        if (!p1 || !p2) return null;
        const enRuta = aristasEnRuta.has(claveArista(a.origen, a.destino));
        return (
          <line
            key={claveArista(a.origen, a.destino)}
            className={`arista${enRuta ? " en-ruta" : ""}`}
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
          />
        );
      })}

      {/* Ruta resaltada: se "dibuja" sola con una animación de trazo */}
      {ruta.length > 1 && (
        <path key={`trazo-${claveRuta}`} className="ruta-trazo" d={trazo} pathLength="1" />
      )}

      {/* Etiquetas de km en el punto medio de cada arista */}
      {!compacto &&
        aristas.map((a) => {
          const p1 = posicion[a.origen];
          const p2 = posicion[a.destino];
          if (!p1 || !p2) return null;
          const enRuta = aristasEnRuta.has(claveArista(a.origen, a.destino));
          const x = (p1.x + p2.x) / 2;
          const y = (p1.y + p2.y) / 2;
          return (
            <g key={`km-${claveArista(a.origen, a.destino)}`} className={`km${enRuta ? " en-ruta" : ""}`}>
              <rect x={x - 17} y={y - 10} width="34" height="20" rx="10" />
              <text x={x} y={y + 4}>{a.km}</text>
            </g>
          );
        })}

      {/* Nodos */}
      {nodos.map((n) => {
        const esSede = n.id === sede;
        const esDestino = n.id === destino;
        const clases = [
          "nodo",
          esSede && "sede",
          esDestino && "destino",
          nodosEnRuta.has(n.id) && "en-ruta",
          onSeleccionar && !esSede && "clicable",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <g
            key={n.id}
            className={clases}
            transform={`translate(${n.x} ${n.y})`}
            onClick={onSeleccionar && !esSede ? () => onSeleccionar(n.id) : undefined}
          >
            <title>{esSede ? `${n.nombre} (sede de la farmacia)` : n.nombre}</title>
            <circle r={esSede ? 22 : 13} />
            {esSede && <path className="cruz" d="M-4 -12h8v8h8v8h-8v8h-8v-8h-8v-8h8z" />}
            <text className="nodo-nombre" y={esSede ? 40 : 30}>
              {n.nombre}
            </text>
          </g>
        );
      })}

      {/* Moto que recorre la ruta */}
      {ruta.length > 1 && (
        <g key={`moto-${claveRuta}`} className="moto">
          <circle r="15" />
          <text y="6">🛵</text>
          <animateMotion
            ref={animacionMoto}
            dur={duracionMoto}
            begin="indefinite"
            fill="freeze"
            path={trazo}
            calcMode="linear"
          />
        </g>
      )}
    </svg>
  );
}
