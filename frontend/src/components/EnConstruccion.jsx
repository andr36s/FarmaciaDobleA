// Página provisional para los módulos del proyecto final que aún no existen.
// Cada dueño la reemplaza al implementar su página.

const DUENOS = { A: "Gómez", B: "Solorzano" };

export default function EnConstruccion({ titulo, dueno, descripcion }) {
  return (
    <section>
      <header className="encabezado">
        <div>
          <h1>{titulo}</h1>
          <p className="texto-suave">En construcción · {DUENOS[dueno] ?? dueno}</p>
        </div>
      </header>
      <div className="panel">
        <p>{descripcion}</p>
        <p className="texto-suave">Contrato: docs/CONTRATOS.md</p>
      </div>
    </section>
  );
}
