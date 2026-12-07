export async function api<T>(ruta: string, opciones?: RequestInit): Promise<T> {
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

export function mensajeError(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrió un error.'
}