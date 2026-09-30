/**
 * Tarjeta de indicador (KPI).
 * Cuando cambia el valor, el número hace un pequeño "pulso": la key
 * fuerza a React a volver a montar el <span> y la animación CSS se repite.
 */
export default function Tarjeta({ titulo, valor, detalle, icono, color = "verde" }) {
  return (
    <div className={`tarjeta tarjeta-${color}`}>
      <div className="tarjeta-cabecera">
        <span className="tarjeta-titulo">{titulo}</span>
        {icono && <span className="tarjeta-icono" aria-hidden="true">{icono}</span>}
      </div>
      <span key={valor} className="tarjeta-valor">
        {valor}
      </span>
      {detalle && <span className="tarjeta-detalle">{detalle}</span>}
    </div>
  );
}
