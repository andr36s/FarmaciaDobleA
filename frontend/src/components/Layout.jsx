// ── Estructura de la app: menú lateral + página actual ───────────
// El menú sale de rutas.js y solo muestra lo que el rol del usuario puede ver.
// También indica si la API está conectada.

import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { obtenerSalud } from "../api/cliente.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { RUTAS, SECCIONES } from "../rutas.js";
import ComoFunciona from "./ComoFunciona.jsx";
import Icono from "./Icono.jsx";

const INTERVALO_SALUD_MS = 15000;

/** "María Fernanda López" → "MF" (para el círculo del usuario). */
function iniciales(nombre = "") {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Estructura general: barra lateral con navegación + contenido de la página. */
export default function Layout() {
  const [conectado, setConectado] = useState(null); // null = comprobando
  const { usuario, tieneRol, cerrarSesion } = useAuth();
  const personal = tieneRol("admin", "empleado");
  const estadoApi = conectado === null ? "comprobando…" : conectado ? "en línea" : "sin conexión";

  // Menú: solo las páginas que el rol del usuario puede ver, agrupadas por sección.
  const visibles = RUTAS.filter((r) => tieneRol(...r.roles));
  const secciones = SECCIONES.map((s) => ({ ...s, rutas: visibles.filter((r) => r.seccion === s.id) })).filter(
    (s) => s.rutas.length > 0
  );

  // Consulta /api/salud periódicamente para mostrar si el backend responde.
  useEffect(() => {
    let activo = true;
    const comprobar = () =>
      obtenerSalud()
        .then((r) => activo && setConectado(r.baseDatos === "conectada"))
        .catch(() => activo && setConectado(false));
    comprobar();
    const id = setInterval(comprobar, INTERVALO_SALUD_MS);
    return () => {
      activo = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="marca">
          <span className="marca-logo" aria-hidden="true">+</span>
          <div>
            <strong>FarmaciaDobleA</strong>
            <small>Domicilios · Medellín</small>
          </div>
        </div>

        <nav className="menu">
          {secciones.map((s) => (
            <div key={s.id} className="menu-seccion">
              <span className="menu-seccion-titulo">{s.titulo}</span>
              {s.rutas.map((e) => (
                <NavLink
                  key={e.path}
                  to={e.path}
                  end={e.path === "/"}
                  className={({ isActive }) =>
                    `menu-enlace${isActive ? " activo" : ""}${e.destacado ? " destacado" : ""}`
                  }
                >
                  <Icono nombre={e.icono} className="menu-icono" />
                  <span>{e.etiqueta}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {/* Pie: usuario + estado de la API (el punto del avatar) + cerrar sesión, en una sola tarjeta. */}
        <div className="pie-sesion">
          <span
            className={`pie-avatar ${conectado === null ? "" : conectado ? "ok" : "error"}`}
            title={estadoApi}
            aria-hidden="true"
          >
            {iniciales(usuario?.nombre)}
          </span>
          <span className="pie-datos">
            <strong>{usuario?.nombre ?? "Sin sesión"}</strong>
            <small>
              {usuario ? `${usuario.rol} · ` : ""}
              <span className="pie-estado">{estadoApi}</span>
            </small>
          </span>
          {usuario && (
            <button type="button" className="pie-salir" onClick={cerrarSesion} title="Cerrar sesión" aria-label="Cerrar sesión">
              {/* Puerta de salida: el marco de la puerta y una flecha que sale. */}
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
            </button>
          )}
        </div>
      </aside>

      <main className="contenido">
        {/* Dónde estás y cómo funciona la página (solo personal: es para explicar el sistema). */}
        {personal && <ComoFunciona />}
        <Outlet />
      </main>
    </div>
  );
}
