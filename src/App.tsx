import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api, mensajeError } from './api'
import AgendaBarbero from './AgendaBarbero'
import Calendario from './Calendario'
import Horarios from './Horarios'
import MisTurnos from './MisTurnos'
import Portada from './Portada'

type Barbero = { id: number; nombre: string }
type Vista = 'inicio' | 'reservas' | 'cuenta'
type Sesion = { access_token: string; nombre: string }

export default function App() {
  const [vista, setVista] = useState<Vista>('inicio')
  const [barberos, setBarberos] = useState<Barbero[] | null>(null)
  const [barberoId, setBarberoId] = useState('')
  const [fecha, setFecha] = useState('')
  const [sesion, setSesion] = useState<Sesion | null>(null)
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
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setErrorBarberos(mensajeError(error))
      })

    return () => controller.abort()
  }, [])

  const barbero = barberos?.find((opcion) => String(opcion.id) === barberoId)
  const nombre = sesion?.nombre ?? ''
  const nombreVisible = nombre.charAt(0).toLocaleUpperCase('es-AR') + nombre.slice(1)

  function limpiarMensajes() {
    setAviso('')
    setError('')
  }

  function abrirCuenta() {
    limpiarMensajes()
    setRegistrando(false)
    setVista('cuenta')
  }

  function cerrarSesion() {
    limpiarMensajes()
    setSesion(null)
    setVista('inicio')
  }

  async function ejecutar(operacion: () => Promise<void>, actualizarTurnos = false) {
    setOcupado(true)
    limpiarMensajes()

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
          body: JSON.stringify({ nombre: datos.get('nombre'), email, clave }),
        })

        setRegistrando(false)
        setAviso('Cuenta creada. Ya podés iniciar sesión.')
        return
      }

      const nuevaSesion = await api<Sesion>('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, clave }),
      })

      setSesion(nuevaSesion)
      setVista('reservas')
    })
  }

  function confirmar(hora: string) {
    if (!barbero || !fecha || !sesion || ocupado) return

    void ejecutar(async () => {
      await api('/reservas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sesion.access_token}`,
        },
        body: JSON.stringify({ barbero_id: barbero.id, fecha, hora }),
      })

      setAviso('Turno confirmado.')
    }, true)
  }

  function cancelar(id: number) {
    if (!sesion || ocupado) return

    void ejecutar(async () => {
      await api(`/reservas/${id}/cancelar`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${sesion.access_token}` },
      })

      setAviso('Turno cancelado.')
    }, true)
  }

  if (mostrarAgenda) {
    return <AgendaBarbero api={api} volver={() => setMostrarAgenda(false)} />
  }

  return (
    <main>
      <header className="barra-app">
        <button type="button" className="marca" onClick={() => setVista('inicio')}>
          Barbería Distrito
        </button>

        <nav className="barra-acciones" aria-label="Navegación principal">
          <button type="button" onClick={() => setVista('reservas')}>
            Reservar turno
          </button>

          <button type="button" disabled={ocupado} onClick={() => setMostrarAgenda(true)}>
            Acceso barberos
          </button>

          {sesion ? (
            <button type="button" disabled={ocupado} onClick={cerrarSesion}>
              Cerrar sesión
            </button>
          ) : (
            <button type="button" disabled={ocupado} onClick={abrirCuenta}>
              Mi cuenta
            </button>
          )}
        </nav>
      </header>

      {aviso && <p role="status">{aviso}</p>}
      {error && <p role="alert">{error}</p>}

      {vista === 'inicio' && <Portada reservar={() => setVista('reservas')} />}

      {vista === 'reservas' && sesion && (
        <section className="bienvenida" aria-labelledby="titulo-bienvenida">
          <h1 id="titulo-bienvenida">Hola, {nombreVisible}</h1>
          <p>Te damos la bienvenida a Barbería Distrito.</p>
          <p>Elegí tu barbero y la fecha de tu próximo corte.</p>
        </section>
      )}

      {vista === 'reservas' && (
        <section className="panel">
          <h2>Reservar turno</h2>
          <p>Elegí un barbero y una fecha para consultar los horarios libres.</p>

          {errorBarberos && <p role="alert">{errorBarberos}</p>}
          {!errorBarberos && barberos === null && <p role="status">Cargando barberos…</p>}

          {barberos && (
            <fieldset className="equipo">
              <legend>Elegí tu barbero</legend>
              <div className="equipo-grilla">
                {barberos.map((opcion) => (
                  <button
                    key={opcion.id}
                    type="button"
                    aria-pressed={barberoId === String(opcion.id)}
                    onClick={() => setBarberoId(String(opcion.id))}
                  >
                    {opcion.nombre}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <Calendario fecha={fecha} elegirFecha={setFecha} />

          {barbero && fecha && (
            <Horarios
              key={`${barbero.id}-${fecha}-${actualizacion}`}
              barbero={barbero}
              fecha={fecha}
              puedeReservar={Boolean(sesion) && !ocupado}
              confirmar={confirmar}
            />
          )}

          {!sesion && (
            <button type="button" className="boton-secundario" onClick={abrirCuenta}>
              Iniciá sesión para confirmar tu turno
            </button>
          )}
        </section>
      )}

      {vista === 'cuenta' && !sesion && (
        <form className="panel cuenta-panel" onSubmit={enviarFormulario}>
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
              minLength={registrando ? 8 : 1}
              maxLength={registrando ? 15 : 128}
              required
            />
          </label>

          {registrando && <p>Usá una contraseña de entre 8 y 15 caracteres.</p>}

          <div className="acciones-formulario">
            <button type="submit" disabled={ocupado}>
              {registrando ? 'Crear cuenta' : 'Ingresar'}
            </button>
            <button
              type="button"
              className="boton-secundario"
              disabled={ocupado}
              onClick={() => {
                setRegistrando((valor) => !valor)
                limpiarMensajes()
              }}
            >
              {registrando ? 'Ya tengo cuenta' : 'Crear una cuenta'}
            </button>
          </div>
        </form>
      )}

      {vista === 'reservas' && sesion && (
        <MisTurnos
          key={actualizacion}
          token={sesion.access_token}
          ocupado={ocupado}
          cancelar={cancelar}
        />
      )}
    </main>
  )
}