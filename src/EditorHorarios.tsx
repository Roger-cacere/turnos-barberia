import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type ConsultarApi = <T>(ruta: string, opciones?: RequestInit) => Promise<T>
type Franja = { desde: string; hasta: string }
type Horario = { fecha: string; franjas: Franja[] }

function normalizarFranjas(franjas: Franja[]): Franja[] {
  return franjas.map(({ desde, hasta }) => ({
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
  fecha,
}: {
  api: ConsultarApi
  token: string
  fecha: string
}) {
  const [franjas, setFranjas] = useState<Franja[] | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const ruta = `/barberos/mis-horarios/${fecha}`

  useEffect(() => {
    const controller = new AbortController()

    api<Horario>(ruta, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((datos) => setFranjas(normalizarFranjas(datos.franjas)))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(mensajeError(error))
      })

    return () => controller.abort()
  }, [api, ruta, token])

  function editarFranja(indice: number, campo: keyof Franja, valor: string) {
    setFranjas((actuales) =>
      (actuales ?? []).map((franja, posicion) =>
        posicion === indice ? { ...franja, [campo]: valor } : franja,
      ),
    )
    setAviso('')
    setError('')
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (franjas === null || guardando) return

    setGuardando(true)
    setAviso('')
    setError('')

    try {
      const datos = await api<Horario>(ruta, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ franjas }),
      })

      setFranjas(normalizarFranjas(datos.franjas))
      setAviso('Horarios guardados para esta fecha.')
    } catch (error) {
      setError(mensajeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section>
      <h2>Horarios de atención · {fecha.split('-').reverse().join('/')}</h2>
      {error && <p role="alert">{error}</p>}
      {aviso && <p role="status">{aviso}</p>}
      {franjas === null && !error && <p role="status">Cargando horarios…</p>}

      {franjas !== null && (
        <form onSubmit={guardar}>
          <fieldset disabled={guardando}>
            <legend>Franjas para esta fecha</legend>
            {franjas.length === 0 && <p>Esta fecha no tiene franjas de atención.</p>}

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
                    setFranjas(franjas.filter((_, posicion) => posicion !== indice))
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
                setFranjas([...franjas, { desde: '', hasta: '' }])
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