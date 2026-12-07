import { useEffect, useState } from 'react'
import { api, mensajeError } from './api'

type Props = {
  barbero: { id: number; nombre: string }
  fecha: string
  puedeReservar: boolean
  confirmar: (hora: string) => void
}

export default function Horarios({ barbero, fecha, puedeReservar, confirmar }: Props) {
  const [horarios, setHorarios] = useState<string[] | null>(null)
  const [hora, setHora] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api<{ horarios: string[] }>(
      `/barberos/${barbero.id}/disponibilidad?fecha=${fecha}`,
      { signal: controller.signal },
    )
      .then((datos) => setHorarios(datos.horarios))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(mensajeError(error))
      })

    return () => controller.abort()
  }, [barbero.id, fecha])

  return (
    <section className="horarios" aria-labelledby="titulo-horarios">
      <h3 id="titulo-horarios">Turnos libres con {barbero.nombre}</h3>

      {error && <p role="alert">{error}</p>}
      {!error && horarios === null && <p role="status">Buscando horarios…</p>}
      {horarios?.length === 0 && <p>No hay turnos disponibles para este día.</p>}

      {horarios && horarios.length > 0 && (
        <fieldset>
          <legend>Elegí un horario</legend>
          <div className="horarios-grilla">
            {horarios.map((opcion) => (
              <label key={opcion} className="horario-opcion">
                <input
                  type="radio"
                  name="horario"
                  checked={hora === opcion}
                  onChange={() => setHora(opcion)}
                />
                {opcion}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {hora && (
        <div className="resumen-turno">
          <p>{barbero.nombre} · {fecha.split('-').reverse().join('/')} · {hora}</p>
          <button type="button" disabled={!puedeReservar} onClick={() => confirmar(hora)}>
            Confirmar turno
          </button>
        </div>
      )}
    </section>
  )
}