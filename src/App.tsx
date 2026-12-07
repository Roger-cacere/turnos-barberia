import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import AgendaBarbero from './AgendaBarbero'

type Barbero = {
  id: number
  nombre: string
}

type Turno = {
  id: number
  barbero: string
  inicio: string
}

async function api<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch(`/api${ruta}`, opciones)

  if (!respuesta.ok) {
    const datos = await respuesta.json().catch(() => null)
    const mensaje =
      typeof datos?.detail === 'string'
        ? datos.detail
        : `No se pudo completar la operación (${respuesta.status}).`

    throw new Error(mensaje)
  }

  return respuesta.json()
}

function mensajeError(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrió un error.'
}

function Horarios({
  barbero,
  fecha,
  puedeReservar,
  confirmar,
}: {
  barbero: Barbero
  fecha: string
  puedeReservar: boolean
  confirmar: (hora: string) => void
}) {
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
      .catch((error) => {
        if (!controller.signal.aborted) setError(mensajeError(error))
      })

    return () => controller.abort()
  }, [barbero.id, fecha])

  return (
    <section>
      <h2>Turnos libres con {barbero.nombre}</h2>

      {error && <p role="alert">{error}</p>}
      {!error && horarios === null && (
        <p role="status">Buscando horarios…</p>
      )}
      {horarios?.length === 0 && (
        <p>No hay turnos disponibles para este día.</p>
      )}

      {horarios && horarios.length > 0 && (
        <fieldset>
          <legend>Elegí un horario</legend>
          {horarios.map((opcion) => (
            <label key={opcion}>
              <input
                type="radio"
                name="horario"
                checked={hora === opcion}
                onChange={() => setHora(opcion)}
              />
              {opcion}
            </label>
          ))}
        </fieldset>
      )}

      {hora && (
        <>
          <p>
            {barbero.nombre} · {fecha.split('-').reverse().join('/')} · {hora}
          </p>
          <button
            type="button"
            disabled={!puedeReservar}
            onClick={() => confirmar(hora)}
          >
            Confirmar turno
          </button>
        </>
      )}
    </section>
  )
}

function MisTurnos({
  token,
  ocupado,
  cancelar,
}: {
  token: string
  ocupado: boolean
  cancelar: (id: number) => void
}) {
  const [turnos, setTurnos] = useState<Turno[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api<Turno[]>('/mis-turnos', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(setTurnos)
      .catch((error) => {
        if (!controller.signal.aborted) setError(mensajeError(error))
      })

    return () => controller.abort()
  }, [token])

  return (
    <section>
      <h2>Mis turnos</h2>

      {error && <p role="alert">{error}</p>}
      {!error && turnos === null && (
        <p role="status">Cargando tus turnos…</p>
      )}
      {turnos?.length === 0 && <p>No tenés turnos próximos.</p>}

      {turnos && turnos.length > 0 && (
        <ul>
          {turnos.map((turno) => (
            <li key={turno.id}>
              {turno.barbero} ·{' '}
              {new Date(turno.inicio).toLocaleString('es-AR', {
                timeZone: 'America/Argentina/Buenos_Aires',
                dateStyle: 'short',
                timeStyle: 'short',
              })}{' '}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => cancelar(turno.id)}
              >
                Cancelar turno
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function App() {
  const [barberos, setBarberos] = useState<Barbero[] | null>(null)
  const [barberoId, setBarberoId] = useState('')
  const [fecha, setFecha] = useState('')
  const [token, setToken] = useState('')
  const [mostrarAgenda, setMostrarAgenda] = useState(false)
  const [registrando, setRegistrando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [actualizacion, setActualizacion] = useState(0)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const [errorBarberos, setErrorBarberos] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api<Barbero[]>('/barberos', { signal: controller.signal })
      .then(setBarberos)
      .catch((error) => {
        if (!controller.signal.aborted) {
          setErrorBarberos(mensajeError(error))
        }
      })

    return () => controller.abort()
  }, [])

  const barbero = barberos?.find((opcion) => String(opcion.id) === barberoId)

  async function ejecutar(
    operacion: () => Promise<void>,
    actualizarTurnos = false,
  ) {
    setOcupado(true)
    setError('')
    setAviso('')

    try {
      await operacion()
    } catch (error) {
      setError(mensajeError(error))
    } finally {
      if (actualizarTurnos) setActualizacion((valor) => valor + 1)
      setOcupado(false)
    }
  }

  function enviarFormulario(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (ocupado) return

    const datos = new FormData(evento.currentTarget)
    const email = datos.get('email')
    const clave = datos.get('clave')

    void ejecutar(async () => {
      if (registrando) {
        await api('/clientes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nombre: datos.get('nombre'),
            email,
            clave,
          }),
        })

        setRegistrando(false)
        setAviso('Cuenta creada. Ya podés iniciar sesión.')
        return
      }

      const sesion = await api<{ access_token: string }>('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, clave }),
      })

      setToken(sesion.access_token)
    })
  }

  function confirmar(hora: string) {
    if (!barbero || !fecha || !token || ocupado) return

    void ejecutar(async () => {
      await api('/reservas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ barbero_id: barbero.id, fecha, hora }),
      })

      setAviso('Turno confirmado.')
    }, true)
  }

  function cancelar(id: number) {
    if (!token || ocupado) return

    void ejecutar(async () => {
      await api(`/reservas/${id}/cancelar`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      })

      setAviso('Turno cancelado.')
    }, true)
  }

  if (mostrarAgenda) {
    return <AgendaBarbero api={api} volver={() => setMostrarAgenda(false)} /> }

  return (
    <main>
      <h1>Turnos de barbería</h1>

      <button type="button" disabled={ocupado} onClick={() => setMostrarAgenda(true)}>
        Acceso barberos
      </button>

      {token ? (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            setToken('')
            setAviso('')
            setError('')
          }}
        >
          Cerrar sesión
        </button>
      ) : (
        <form onSubmit={enviarFormulario}>
          <h2>{registrando ? 'Crear cuenta' : 'Iniciar sesión'}</h2>

          {registrando && (
            <label>
              Nombre
              <input name="nombre" autoComplete="name" maxLength={100} required />
            </label>
          )}

          <label>
            Correo
            <input name="email" type="email" autoComplete="username" required />
          </label>

          <label>
            Contraseña
            <input
              key={registrando ? 'registro' : 'login'}
              name="clave"
              type="password"
              autoComplete={registrando ? 'new-password' : 'current-password'}
              minLength={registrando ? 12 : 1}
              maxLength={128}
              required
            />
          </label>

          {registrando && (
            <p>Usá una contraseña de entre 12 y 128 caracteres.</p>
          )}

          <button type="submit" disabled={ocupado}>
            {registrando ? 'Crear cuenta' : 'Ingresar'}
          </button>

          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              setRegistrando((valor) => !valor)
              setError('')
              setAviso('')
            }}
          >
            {registrando ? 'Ya tengo cuenta' : 'Quiero crear una cuenta'}
          </button>
        </form>
      )}

      {aviso && <p role="status">{aviso}</p>}
      {error && <p role="alert">{error}</p>}
      {errorBarberos && <p role="alert">{errorBarberos}</p>}
      {!errorBarberos && barberos === null && (
        <p role="status">Cargando barberos…</p>
      )}

      <section>
        <h2>Reservar turno</h2>
        <p>Elegí un barbero y una fecha para consultar los turnos libres de ese día.</p>

        <label>
          Barbero
          <select
            value={barberoId}
            onChange={(evento) => setBarberoId(evento.target.value)}
          >
            <option value="">Elegí un barbero</option>
            {barberos?.map((opcion) => (
              <option key={opcion.id} value={opcion.id}>
                {opcion.nombre}
              </option>
            ))}
          </select>
        </label>

        <label>
          Fecha
          <input
            type="date"
            value={fecha}
            onChange={(evento) => setFecha(evento.target.value)}
          />
        </label>

        {!token && <p>Iniciá sesión para confirmar un turno.</p>}

        {barbero && fecha && (
          <Horarios
            key={`${barbero.id}-${fecha}-${actualizacion}`}
            barbero={barbero}
            fecha={fecha}
            puedeReservar={Boolean(token) && !ocupado}
            confirmar={confirmar}
          />
        )}
      </section>

      {token && (
        <MisTurnos
          key={`${token}-${actualizacion}`}
          token={token}
          ocupado={ocupado}
          cancelar={cancelar}
        />
      )}
    </main>
  )
}