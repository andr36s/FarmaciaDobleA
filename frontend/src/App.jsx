import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Inicio from "./pages/Inicio.jsx";
import Pedidos from "./pages/Pedidos.jsx";
import Despacho from "./pages/Despacho.jsx";
import Mapa from "./pages/Mapa.jsx";
import Transacciones from "./pages/Transacciones.jsx";

// Las páginas con gráficas usan recharts (librería pesada): se cargan solo
// cuando se visitan, para que el resto de la app abra más rápido.
const Analisis = lazy(() => import("./pages/Analisis.jsx"));
const Fidelizacion = lazy(() => import("./pages/Fidelizacion.jsx"));
const Prediccion = lazy(() => import("./pages/Prediccion.jsx"));
const Seguridad = lazy(() => import("./pages/Seguridad.jsx"));

const conCarga = (pagina) => <Suspense fallback={<p className="cargando">Cargando…</p>}>{pagina}</Suspense>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="pedidos" element={<Pedidos />} />
        <Route path="despacho" element={<Despacho />} />
        <Route path="mapa" element={<Mapa />} />
        <Route path="analisis" element={conCarga(<Analisis />)} />
        <Route path="fidelizacion" element={conCarga(<Fidelizacion />)} />
        <Route path="prediccion" element={conCarga(<Prediccion />)} />
        <Route path="transacciones" element={<Transacciones />} />
        <Route path="seguridad" element={conCarga(<Seguridad />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
