import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import EditorHorarios from './EditorHorarios'

type ConsultarApi = <T>(ruta: string, opciones?: RequestInit) => Promise<T>

type TurnoAgenda = {
  id: number
  inicio: string
  cliente: string | null
}

type ResultadoAgenda =
  | { turnos: TurnoAgenda[] }
  | { error: string }

function mensajeError(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrió un error.'
}

function TurnosDelDia({
  api,
  fecha,
  token,
}: {
  api: ConsultarApi
  fecha: string
  token: string
}) {
  const [resultado, setResultado] = useState<ResultadoAgenda | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    api<TurnoAgenda[]>(`/barberos/mi-agenda?fecha=${fecha}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((turnos) => setResultado({ turnos }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResultado({ error: mensajeError(error) })
        }
      })

    return () => controller.abort()
  }, [api, fecha, token])

  if (resultado === null) return <p role="status">Cargando agenda…</p>
  if ('error' in resultado) return <p role="alert">{resultado.error}</p>
  if (resultado.turnos.length === 0) return <p>No hay reservas para esta fecha.</p>

  return (
    <ul>
      {resultado.turnos.map((turno) => (
        <li key={turno.id}>
          {new Date(turno.inicio).toLocaleTimeString('es-AR', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'America/Argentina/Buenos_Aires',
          })}
          {' · '}
          {turno.cliente ?? 'Cliente sin identificar'}
        </li>
      ))}
    </ul>
  )
}

export default function AgendaBarbero({
  api,
  volver,
}: {
  api: ConsultarApi
  volver: () => void
}) {
  const [token, setToken] = useState('')
  const [fecha, setFecha] = useState('')
  const [ingresando, setIngresando] = useState(false)
  const [error, setError] = useState('')

  async function iniciarSesion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (ingresando) return

    const datos = new FormData(evento.currentTarget)
    setIngresando(true)
    setError('')

    try {
      const sesion = await api<{ access_token: string }>('/barberos/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: datos.get('email'),
          clave: datos.get('clave'),
        }),
      })
      setToken(sesion.access_token)
    } catch (error) {
      setError(mensajeError(error))
    } finally {
      setIngresando(false)
    }
  }

  return (
    <main>
      <button type="button" onClick={volver}>
        Volver a reservas
      </button>
      <h1>Mi agenda</h1>

      {token ? (
        <>
          <button type="button" onClick={() => setToken('')}>
            Cerrar sesión de barbero
          </button>

          <label>
            Fecha
            <input
              type="date"
              value={fecha}
              onChange={(evento) => setFecha(evento.target.value)}
            />
          </label>

          {fecha && <TurnosDelDia key={fecha} api={api} fecha={fecha} token={token} />}
          {fecha && <EditorHorarios key={fecha} api={api} token={token} fecha={fecha} />}
        </>
      ) : (
        <form onSubmit={iniciarSesion}>
          <label>
            Correo del barbero
            <input name="email" type="email" autoComplete="username" required />
          </label>

          <label>
            Contraseña
            <input
              name="clave"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
            />
          </label>

          <button type="submit" disabled={ingresando}>
            Ingresar
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </main>
  )
}