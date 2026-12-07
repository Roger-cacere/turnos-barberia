import { useState } from 'react'

const zona = 'America/Argentina/Buenos_Aires'
const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function fechaLocal() {
  const partes = new Intl.DateTimeFormat('es-AR', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const parte = (tipo: string) =>
    partes.find((elemento) => elemento.type === tipo)?.value ?? ''

  return `${parte('year')}-${parte('month')}-${parte('day')}`
}

export default function Calendario({
  fecha,
  elegirFecha,
}: {
  fecha: string
  elegirFecha: (fecha: string) => void
}) {
  const [hoy] = useState(fechaLocal)
  const [desplazamiento, setDesplazamiento] = useState(0)

  const anioActual = Number(hoy.slice(0, 4))
  const mesActual = Number(hoy.slice(5, 7)) - 1
  const mes = new Date(anioActual, mesActual + desplazamiento, 1, 12)
  const anio = mes.getFullYear()
  const numeroMes = mes.getMonth()

  const espacios = (mes.getDay() + 6) % 7
  const cantidadDias = new Date(anio, numeroMes + 1, 0).getDate()
  const mesVisible = mes.toLocaleDateString('es-AR', {
    month: 'long',
    year: 'numeric',
  })
  const prefijo = `${anio}-${String(numeroMes + 1).padStart(2, '0')}`

  return (
    <div className="calendario" role="group" aria-label="Elegí una fecha">
      <div className="calendario-cabecera">
        <button
          type="button"
          aria-label="Mes anterior"
          disabled={desplazamiento === 0}
          onClick={() => setDesplazamiento(0)}
        >
          ‹
        </button>

        <strong aria-live="polite">{mesVisible}</strong>

        <button
          type="button"
          aria-label="Mes siguiente"
          disabled={desplazamiento === 1}
          onClick={() => setDesplazamiento(1)}
        >
          ›
        </button>
      </div>

      <div className="calendario-grilla">
        {dias.map((dia) => <span key={dia}>{dia}</span>)}

        {Array.from({ length: espacios }, (_, indice) => (
          <span key={`espacio-${indice}`} aria-hidden="true" />
        ))}

        {Array.from({ length: cantidadDias }, (_, indice) => {
          const dia = indice + 1
          const valor = `${prefijo}-${String(dia).padStart(2, '0')}`

          return (
            <button
              key={valor}
              type="button"
              disabled={valor < hoy}
              aria-pressed={fecha === valor}
              aria-current={valor === hoy ? 'date' : undefined}
              aria-label={`${dia} de ${mesVisible}`}
              onClick={() => elegirFecha(valor)}
            >
              {dia}
            </button>
          )
        })}
      </div>
    </div>
  )
}