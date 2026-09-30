// ── Despacho: la página principal de la demo ─────────────────────
// Muestra en vivo cómo trabajan juntas las estructuras:
//   COLA (FIFO)  → el pedido del frente sale al atender o cancelar
//   DIJKSTRA     → la ruta más corta se resalta en el mapa
//   COMBUSTIBLE  → km, litros y costo del viaje de ida y vuelta
//   PILA (LIFO)  → cada acción se apila; "Deshacer" revierte la del tope

import { useCallback, useEffect, useState } from "react";
import Tarjeta from "../components/Tarjeta.jsx";
import GrafoSVG from "../components/GrafoSVG.jsx";
import {
  obtenerEstadoDespacho,
  obtenerGrafo,
  obtenerConfig,
  atenderPedido,
  cancelarPedido,
  deshacerAccion,
} from "../api/cliente.js";
import { pesos, km, litros, hora, esperar } from "../utils/formato.js";
import BannerActividad from "../components/BannerActividad.jsx";

const DURACION_SALIDA_MS = 650; // debe coincidir con la animación CSS "sale-*"
const DURACION_REGRESO_MS = 1400;

// Requisitos de la Actividad 2 que se cumplen en esta página.
const REQUISITOS = [
  "Cola FIFO para gestionar pedidos",
  "Pila LIFO para deshacer acciones",
  "Grafo de 16 comunas de Medellín",
  "Dijkstra para ruta más corta",
  "Cálculo de distancia y combustible",
];

export default function Despacho() {
  const [estado, setEstado] = useState(null);
  const [grafo, setGrafo] = useState(null);
  const [config, setConfig] = useState(null);
  const [ultimo, setUltimo] = useState(null); // resumen del último despacho
  const [aviso, setAviso] = useState(null); // { tipo: "exito" | "error" | "info", texto }
  const [ocupado, setOcupado] = useState(false);
  // Animaciones: qué pedido de la cola sale / regresa, y si el tope de la pila sale.
  const [animCola, setAnimCola] = useState(null); // { codigo, tipo: "atendido" | "cancelado" | "regresa" }
  const [pilaSaliendo, setPilaSaliendo] = useState(false);

  const recargarEstado = useCallback(async () => {
    setEstado(await obtenerEstadoDespacho());
  }, []);

  useEffect(() => {
    Promise.all([obtenerEstadoDespacho(), obtenerGrafo(), obtenerConfig()])
      .then(([e, g, c]) => {
        setEstado(e);
        setGrafo(g);
        setConfig(c);
      })
      .catch((error) => setAviso({ tipo: "error", texto: error.message }));
  }, []);

  /** Envuelve cada acción: bloquea los botones y muestra errores. */
  async function ejecutar(accion) {
    if (ocupado) return;
    setOcupado(true);
    setAviso(null);
    try {
      await accion();
    } catch (error) {
      setAviso({ tipo: "error", texto: error.message });
      await recargarEstado().catch(() => {});
    } finally {
      setAnimCola((a) => (a?.tipo === "regresa" ? a : null));
      setPilaSaliendo(false);
      setOcupado(false);
    }
  }

  const atender = () =>
    ejecutar(async () => {
      const r = await atenderPedido();
      // 1) Se muestra la ruta y el resumen mientras el pedido sale de la cola.
      setUltimo({ ...r, revertido: false });
      setAnimCola({ codigo: r.pedido.codigo, tipo: "atendido" });
      await esperar(DURACION_SALIDA_MS);
      // 2) Se actualiza la cola, la pila y los acumulados.
      await recargarEstado();
      setAnimCola(null);
      setAviso({
        tipo: "exito",
        texto: `Pedido #${r.pedido.codigo} entregado en ${r.pedido.comuna}: ${km(r.distanciaTotalKm)} ida y vuelta, ${litros(r.litros)}, ${pesos(r.costoCombustible)}.`,
      });
    });

  const cancelar = () =>
    ejecutar(async () => {
      const r = await cancelarPedido();
      setAnimCola({ codigo: r.pedido.codigo, tipo: "cancelado" });
      await esperar(DURACION_SALIDA_MS);
      await recargarEstado();
      setAnimCola(null);
      setAviso({ tipo: "info", texto: `Pedido #${r.pedido.codigo} cancelado. No suma kilómetros.` });
    });

  const deshacer = () =>
    ejecutar(async () => {
      const r = await deshacerAccion();
      // 1) La acción del tope sale de la pila.
      setPilaSaliendo(true);
      await esperar(DURACION_SALIDA_MS);
      // 2) El pedido reaparece al FRENTE de la cola, resaltado.
      await recargarEstado();
      setPilaSaliendo(false);
      setAnimCola({ codigo: r.deshecho.pedidoCodigo, tipo: "regresa" });
      if (r.deshecho.tipo === "ATENDER") {
        setUltimo((u) => (u?.pedido.codigo === r.deshecho.pedidoCodigo ? { ...u, revertido: true } : u));
      }
      const detalleKm = r.deshecho.tipo === "ATENDER" ? ` y se restan ${km(r.deshecho.km)}` : "";
      setAviso({
        tipo: "info",
        texto: `Se deshizo ${r.deshecho.tipo} del pedido #${r.deshecho.pedidoCodigo}: vuelve al frente de la cola${detalleKm}.`,
      });
      setTimeout(() => setAnimCola(null), DURACION_REGRESO_MS);
    });

  if (!estado || !grafo) {
    return (
      <section>
        <Encabezado />
        {aviso ? <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div> : <p className="cargando">Cargando despacho…</p>}
      </section>
    );
  }

  const colaVacia = estado.tamanoCola === 0;
  const pilaVacia = estado.tamanoPila === 0;

  return (
    <section className="despacho">
      <Encabezado sede={grafo.nodos.find((n) => n.id === grafo.sede)?.nombre} />

      <div className="grid-tarjetas">
        <Tarjeta titulo="Pedidos en cola" valor={estado.tamanoCola} detalle="pendientes por despachar" icono="📦" />
        <Tarjeta titulo="Km acumulados" valor={km(estado.kmAcumulados)} detalle={`${estado.entregas} entregas (ida y vuelta)`} icono="🛣️" color="azul" />
        <Tarjeta titulo="Gasolina" valor={litros(estado.litrosTotales)} detalle={config ? `moto a ${config.rendimientoKmL} km/L` : ""} icono="⛽" color="ambar" />
        <Tarjeta titulo="Costo combustible" valor={pesos(estado.costoTotal)} detalle={config ? `${pesos(config.precioLitroCOP)} por litro` : ""} icono="💰" color="verde-oscuro" />
      </div>

      {/* ── Controles ── */}
      <div className="barra-acciones panel">
        <div className="acciones">
          <button className="boton boton-primario boton-grande" onClick={atender} disabled={ocupado || colaVacia}>
            ✓ Atender siguiente
          </button>
          <button className="boton boton-peligro" onClick={cancelar} disabled={ocupado || colaVacia}>
            ✕ Cancelar frente
          </button>
          <button className="boton boton-ambar" onClick={deshacer} disabled={ocupado || pilaVacia}>
            ↶ Deshacer
            {!pilaVacia && <span className="boton-contador">{estado.tamanoPila}</span>}
          </button>
        </div>
        <div aria-live="polite" className="zona-aviso">
          {aviso && <div className={`aviso aviso-${aviso.tipo}`}>{aviso.texto}</div>}
        </div>
      </div>

      {/* ── Cola ── */}
      <div className="panel">
        <div className="panel-cabecera">
          <h2>Cola de pedidos <span className="etiqueta">FIFO</span></h2>
          <span className="texto-suave">El primero que llega es el primero en salir · encolar y desencolar O(1)</span>
        </div>
        {colaVacia ? (
          <p className="vacio">🎉 No hay pedidos pendientes. La cola está vacía.</p>
        ) : (
          <div className="cola">
            <div className="cola-extremo">
              <span>FRENTE</span>
              <small>sale primero</small>
            </div>
            <ol className="cola-lista">
              {estado.cola.map((p, i) => {
                const anim = animCola?.codigo === p.codigo ? animCola.tipo : "";
                return (
                  <li
                    key={p.codigo}
                    className={`pedido-cola${i === 0 ? " es-frente" : ""}${anim ? ` anim-${anim}` : ""}`}
                  >
                    {anim === "atendido" && <span className="sello sello-ok">Atendido ✓</span>}
                    {anim === "cancelado" && <span className="sello sello-no">Cancelado ✕</span>}
                    {anim === "regresa" && <span className="sello sello-vuelve">↶ Regresó</span>}
                    <span className="pedido-posicion">
                      {anim ? " " : i === 0 ? "Siguiente" : `#${i + 1} en fila`}
                    </span>
                    <strong className="pedido-codigo">#{p.codigo}</strong>
                    <span className="pedido-cliente" title={p.cliente}>{p.cliente}</span>
                    <span className="pedido-comuna">📍 {p.comuna}</span>
                    <span className="pedido-total">{pesos(p.total)} · {p.items} ítem{p.items > 1 ? "s" : ""}</span>
                  </li>
                );
              })}
            </ol>
            <div className="cola-extremo final">
              <span>FINAL</span>
              <small>entran los nuevos</small>
            </div>
          </div>
        )}
      </div>

      <div className="despacho-inferior">
        {/* ── Último despacho: ruta + combustible ── */}
        <div className="panel">
          <div className="panel-cabecera">
            <h2>Último despacho <span className="etiqueta">Dijkstra</span></h2>
            {ultimo && (
              <span className={`estado-despacho ${ultimo.revertido ? "revertido" : "ok"}`}>
                {ultimo.revertido ? "↶ Revertido" : "✓ Entregado"}
              </span>
            )}
          </div>

          <div className="despacho-detalle">
            <div className="mapa-mini">
              <GrafoSVG
                key={ultimo?.entregaId ?? "vacio"}
                nodos={grafo.nodos}
                aristas={grafo.aristas}
                sede={grafo.sede}
                ruta={ultimo && !ultimo.revertido ? ultimo.ruta : []}
                destino={ultimo?.pedido.comunaDestino}
                compacto
              />
            </div>

            {ultimo ? (
              <div className={`resumen${ultimo.revertido ? " resumen-revertido" : ""}`}>
                <p className="resumen-pedido">
                  Pedido <strong>#{ultimo.pedido.codigo}</strong> · {ultimo.pedido.cliente}
                </p>
                <ol className="ruta-pasos">
                  {ultimo.rutaNombres.map((nombre, i) => (
                    <li key={nombre} className={i === 0 ? "origen" : i === ultimo.rutaNombres.length - 1 ? "fin" : ""}>
                      {nombre}
                    </li>
                  ))}
                </ol>
                <dl className="metricas">
                  <div><dt>Ida</dt><dd>{km(ultimo.distanciaIdaKm)}</dd></div>
                  <div><dt>Ida y vuelta</dt><dd>{km(ultimo.distanciaTotalKm)}</dd></div>
                  <div><dt>Gasolina</dt><dd>{litros(ultimo.litros)}</dd></div>
                  <div><dt>Costo</dt><dd>{pesos(ultimo.costoCombustible)}</dd></div>
                </dl>
                <p className="texto-suave formula">
                  {km(ultimo.distanciaTotalKm)} ÷ {config?.rendimientoKmL} km/L = {litros(ultimo.litros)} ×{" "}
                  {pesos(config?.precioLitroCOP)} · Dijkstra hizo {ultimo.operacionesDijkstra} operaciones (O(V²))
                </p>
              </div>
            ) : (
              <p className="vacio">
                Pulsa <strong>Atender siguiente</strong>: se calculará la ruta más corta desde la sede y se verá
                resaltada en el mapa.
              </p>
            )}
          </div>
        </div>

        {/* ── Pila de acciones ── */}
        <div className="panel">
          <div className="panel-cabecera">
            <h2>Pila de acciones <span className="etiqueta">LIFO</span></h2>
            <span className="texto-suave">{estado.tamanoPila} en la pila</span>
          </div>
          {pilaVacia ? (
            <p className="vacio">Sin acciones. Cada atención o cancelación se apila aquí.</p>
          ) : (
            <ol className="pila">
              {estado.pila.map((a, i) => (
                <li
                  key={`${a.tipo}-${a.pedidoCodigo}-${a.fecha}`}
                  className={`accion accion-${a.tipo.toLowerCase()}${i === 0 ? " es-tope" : ""}${
                    i === 0 && pilaSaliendo ? " saliendo" : ""
                  }`}
                >
                  {i === 0 && <span className="tope">TOPE</span>}
                  <span className="accion-tipo">{a.tipo === "ATENDER" ? "✓ ATENDER" : "✕ CANCELAR"}</span>
                  <span className="accion-pedido">#{a.pedidoCodigo}</span>
                  <span className="accion-km">{a.tipo === "ATENDER" ? `+${km(a.km)}` : "0 km"}</span>
                  <span className="accion-hora">{hora(a.fecha)}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="texto-suave nota-pila">
            Deshacer saca la acción del <strong>tope</strong> (la más reciente) y devuelve el pedido al frente de la cola.
            El historial vive en memoria: se reinicia si se reinicia el servidor.
          </p>
        </div>
      </div>
    </section>
  );
}

function Encabezado({ sede }) {
  return (
    <>
      <header className="encabezado">
        <div>
          <h1>Despacho de domicilios</h1>
          <p className="texto-suave">
            Cola → ruta más corta con Dijkstra → gasolina → pila para deshacer
            {sede && (
              <>
                {" "}· Sede: <strong>{sede}</strong>
              </>
            )}
          </p>
        </div>
      </header>
      <BannerActividad actividad={2} requisitos={REQUISITOS} />
    </>
  );
}
