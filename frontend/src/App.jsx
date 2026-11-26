// ── Rutas de la aplicación ───────────────────────────────────────
// Arma las páginas a partir de rutas.js: cada una dentro del Layout (menú)
// y protegida por rol. /login queda fuera, sin sesión.

import { Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import RutaProtegida from "./components/RutaProtegida.jsx";
import Login from "./pages/Login.jsx";
import { RUTAS, RUTA_LOGIN } from "./rutas.js";

// Las rutas salen de rutas.js (una sola fuente para rutas, menú y roles).
// Las páginas con lazy() necesitan Suspense mientras se descargan.
const conCarga = (pagina) => <Suspense fallback={<p className="cargando">Cargando…</p>}>{pagina}</Suspense>;

export default function App() {
  return (
    <Routes>
      <Route path={RUTA_LOGIN} element={<Login />} />
      <Route element={<Layout />}>
        {RUTAS.map(({ path, roles, componente: Pagina }) => {
          const elemento = <RutaProtegida roles={roles}>{conCarga(<Pagina />)}</RutaProtegida>;
          return path === "/" ? (
            <Route key={path} index element={elemento} />
          ) : (
            <Route key={path} path={path.slice(1)} element={elemento} />
          );
        })}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
