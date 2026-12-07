import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type ConsultarApi = <T>(ruta: string, opciones?: RequestInit) => Promise<T>
type Franja = { desde: string; hasta: string }
type Horario = Franja & { dia: number }

const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

function franjasDelDia(horarios: Horario[], dia: number): Franja[] {
  return horarios
    .filter((horario) => horario.dia === dia)
    .map(({ desde, hasta }) => ({
      desde: desde.slice(0, 5),
      hasta: hasta.slice(0, 5),
    }))
}

function mensajeError(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrió un error.'
}

export default function EditorHorarios({
  api,
  token,
}: {
  api: ConsultarApi
  token: string
}) {
  const [horarios, setHorarios] = useState<Horario[] | null>(null)
  const [dia, setDia] = useState(0)
  const [franjas, setFranjas] = useState<Franja[]>([])
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api<Horario[]>('/barberos/mis-horarios', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((datos) => {
        setHorarios(datos)
        setFranjas(franjasDelDia(datos, 0))
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(mensajeError(error))
      })

    return () => controller.abort()
  }, [api, token])

  function cambiarDia(nuevoDia: number) {
    setDia(nuevoDia)
    setFranjas(franjasDelDia(horarios ?? [], nuevoDia))
    setAviso('')
    setError('')
  }

  function editarFranja(indice: number, campo: keyof Franja, valor: string) {
    setFranjas((actuales) =>
      actuales.map((franja, posicion) =>
        posicion === indice ? { ...franja, [campo]: valor } : franja,
      ),
    )
    setAviso('')
    setError('')
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (guardando) return

    setGuardando(true)
    setAviso('')
    setError('')

    try {
      const resultado = await api<{ dia: number; franjas: Franja[] }>(
        `/barberos/mis-horarios/${dia}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ franjas }),
        },
      )

      const guardadas = resultado.franjas.map((franja) => ({
        ...franja,
        dia: resultado.dia,
      }))

      setHorarios((actuales) => [
        ...(actuales ?? []).filter((horario) => horario.dia !== resultado.dia),
        ...guardadas,
      ])
      setFranjas(franjasDelDia(guardadas, resultado.dia))
      setAviso(`Horarios del ${dias[resultado.dia].toLowerCase()} guardados.`)
    } catch (error) {
      setError(mensajeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section>
      <h2>Horarios de atención</h2>
      <p>Las franjas se repiten todas las semanas. Las reservas ya confirmadas se conservan.</p>
      {error && <p role="alert">{error}</p>}
      {aviso && <p role="status">{aviso}</p>}
      {horarios === null && !error && <p role="status">Cargando horarios…</p>}

      {horarios !== null && (
        <form onSubmit={guardar}>
          <fieldset disabled={guardando}>
            <legend>Configurá las franjas del día</legend>

            <label>
              Día
              <select
                value={dia}
                onChange={(evento) => cambiarDia(Number(evento.target.value))}
              >
                {dias.map((nombre, indice) => (
                  <option key={nombre} value={indice}>{nombre}</option>
                ))}
              </select>
            </label>

            {franjas.length === 0 && <p>Sin franjas de atención para este día.</p>}

            {franjas.map((franja, indice) => (
              <div key={indice}>
                <label>
                  Desde
                  <input
                    type="time"
                    step={1800}
                    value={franja.desde}
                    onChange={(evento) => editarFranja(indice, 'desde', evento.target.value)}
                    required
                  />
                </label>

                <label>
                  Hasta
                  <input
                    type="time"
                    step={1800}
                    value={franja.hasta}
                    onChange={(evento) => editarFranja(indice, 'hasta', evento.target.value)}
                    required
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setFranjas((actuales) => actuales.filter((_, posicion) => posicion !== indice))
                    setAviso('')
                    setError('')
                  }}
                >
                  Quitar franja
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                setFranjas((actuales) => [...actuales, { desde: '', hasta: '' }])
                setAviso('')
                setError('')
              }}
            >
              Agregar franja
            </button>
            <button type="submit">Guardar horarios</button>
          </fieldset>
        </form>
      )}
    </section>
  )
}