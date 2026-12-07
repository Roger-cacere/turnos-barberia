export default function Portada({ reservar }: { reservar: () => void }) {
  return (
    <section className="portada">
      <img
        src="/barberia-portada.png"
        alt="Un barbero haciendo un corte en Barbería Distrito"
        width={1672}
        height={941}
      />

      <div className="portada-contenido">
        <h1>Barbería Distrito</h1>
        <p>
          Cortes clásicos, degradados y arreglo de barba.
          Elegí con quién atenderte y reservá tu próximo turno.
        </p>
        <button type="button" onClick={reservar}>Reservar turno</button>
      </div>
    </section>
  )
}