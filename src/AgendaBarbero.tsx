import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import EditorHorarios from './EditorHorarios'

type ConsultarApi = <T>(ruta: string, opciones?: RequestInit) => Promise<T>

type TurnoAgenda = {
  id: number
  inicio: string
  cliente: string | null
}

type ResultadoAgenda = { turnos: TurnoAgenda[] } | { error: string }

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
    <ul className="agenda-grilla" aria-label="Reservas del día">
      {resultado.turnos.map((turno) => (
        <li key={turno.id} className="agenda-turno">
          <time dateTime={turno.inicio}>
            {new Date(turno.inicio).toLocaleTimeString('es-AR', {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'America/Argentina/Buenos_Aires',
            })}
          </time>
          <strong>{turno.cliente ?? 'Cliente sin identificar'}</strong>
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
      <header className="barra-app">
        <h1>{token ? 'Mi agenda' : 'Acceso barberos'}</h1>
        <nav className="barra-acciones" aria-label="Accesos de la agenda">
          <button type="button" onClick={volver}>Volver a reservas</button>

          {token && (
            <button
              type="button"
              onClick={() => {
                setToken('')
                setFecha('')
              }}
            >
              Cerrar sesión
            </button>
          )}
        </nav>
      </header>

      {token ? (
        <>
          <section className="panel">
            <h2>Reservas del día</h2>
            <label>
              Fecha de la agenda
              <input
                type="date"
                value={fecha}
                onChange={(evento) => setFecha(evento.target.value)}
              />
            </label>

            {fecha ? (
              <TurnosDelDia key={fecha} api={api} fecha={fecha} token={token} />
            ) : (
              <p>Elegí una fecha para ver las reservas y editar sus horarios.</p>
            )}
          </section>

          {fecha && <EditorHorarios key={fecha} api={api} token={token} fecha={fecha} />}
        </>
      ) : (
        <form className="panel" onSubmit={iniciarSesion}>
          <h2>Ingresá a tu agenda</h2>
          <p>
            Este acceso es para Nico, Mati y Leo. Si querés reservar un turno,
            volvé a Reservas y creá una cuenta de cliente desde «Mi cuenta».
          </p>
          <p>Usá el correo y la contraseña que te asignó la barbería.</p>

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
            {ingresando ? 'Ingresando…' : 'Ingresar'}
          </button>

          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </main>
  )
}