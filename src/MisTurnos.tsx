import { useEffect, useState } from 'react'
import { api, mensajeError } from './api'

type Turno = {
  id: number
  barbero: string
  inicio: string
}

type Props = {
  token: string
  ocupado: boolean
  cancelar: (id: number) => void
}

export default function MisTurnos({ token, ocupado, cancelar }: Props) {
  const [turnos, setTurnos] = useState<Turno[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api<Turno[]>('/mis-turnos', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(setTurnos)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(mensajeError(error))
      })

    return () => controller.abort()
  }, [token])

  return (
    <section className="panel">
      <h2>Mis turnos</h2>

      {error && <p role="alert">{error}</p>}
      {!error && turnos === null && <p role="status">Cargando tus turnos…</p>}
      {turnos?.length === 0 && <p>No tenés turnos próximos.</p>}

      {turnos && turnos.length > 0 && (
        <ul className="agenda-grilla">
          {turnos.map((turno) => (
            <li key={turno.id} className="agenda-turno">
              <strong>{turno.barbero}</strong>
              <time dateTime={turno.inicio}>
                {new Date(turno.inicio).toLocaleString('es-AR', {
                  timeZone: 'America/Argentina/Buenos_Aires',
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </time>
              <button type="button" disabled={ocupado} onClick={() => cancelar(turno.id)}>
                Cancelar turno
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}