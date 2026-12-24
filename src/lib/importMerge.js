/**
 * ANMA Hub — Fusionar filas importadas con una lista que ya existe.
 *
 * Esto vivia adentro de DataContext, atado a localStorage y a React. Lo
 * necesita tambien el servidor, para dejarle el catalogo cargado a alguien del
 * programa antes de que entre por primera vez. Copiar la logica hubiera sido
 * el peor camino posible: dos lugares decidiendo distinto que es "el mismo
 * producto" es como se duplica un catalogo entero sin que nadie se entere.
 *
 * Asi que la parte que decide quedo aca, pura: entra una lista y unas filas,
 * sale la lista nueva y la cuenta de que paso. No toca storage, no sabe de
 * React y no tiene fecha propia — el reloj y los ids se los pasa quien la
 * llama, para que el resultado sea el mismo en los dos lados y se pueda
 * probar.
 *
 * La regla de deduplicacion es por NOMBRE normalizado, no por id: una lista de
 * precios no trae ids. Si el nombre ya esta, se actualiza esa fila y se le
 * respeta el id; si no, entra una nueva. Nunca se borra nada.
 */

/** El nombre con el que se compara cada entidad. */
export const nameKeyDe = (key) => (key === 'clients' ? 'company' : 'name')

const norm = (v) => String(v || '').toLowerCase().trim()

/**
 * @param {Array}  lista      Lo que ya hay guardado.
 * @param {Array}  filas      Lo que vino del parser (con _status, _row, _raw).
 * @param {object} opts
 * @param {string} opts.nameKey      Campo por el que se compara.
 * @param {Array}  [opts.supplierList] Para resolver supplierId desde el nombre.
 * @param {number} [opts.ts]         Marca de tiempo para los updatedAt.
 * @param {Function} [opts.nextId]   Generador de ids.
 * @returns {{lista:Array, nuevos:number, actualizados:number, omitidos:number, total:number}}
 */
export function mergeEntidades(lista, filas, opts = {}) {
  const nameKey = opts.nameKey || 'name'
  const ts = opts.ts || Date.now()
  let semilla = ts
  const nextId = opts.nextId || (() => { semilla += 1; return semilla })

  const base = Array.isArray(lista) ? lista : []
  const entrantes = Array.isArray(filas) ? filas : []

  let nuevos = 0, actualizados = 0, omitidos = 0

  // Indice por nombre normalizado para no recorrer la lista por cada fila.
  const byName = new Map(base.map(x => [norm(x?.[nameKey]), x]))
  const supplierByName = opts.supplierList
    ? new Map(opts.supplierList.map(s => [norm(s?.name), s]))
    : null

  const salida = [...base]

  for (const fila of entrantes) {
    if (!fila || fila._status === 'empty') { omitidos++; continue }

    // Sacar la metadata del parser: no se guarda.
    const { _row, _raw, _status, supplierName, ...datos } = fila
    datos.updatedAt = ts

    if (supplierName && supplierByName) {
      const match = supplierByName.get(norm(supplierName))
      if (match) datos.supplierId = match.id
    }

    const clave = norm(datos[nameKey])
    if (!clave) { omitidos++; continue }

    const existente = byName.get(clave)
    if (existente) {
      const idx = salida.findIndex(x => x?.id === existente.id)
      if (idx > -1) {
        salida[idx] = { ...salida[idx], ...datos, id: existente.id }
        byName.set(clave, salida[idx])
      }
      actualizados++
    } else {
      const nuevo = { ...datos, id: nextId() }
      salida.push(nuevo)
      byName.set(clave, nuevo)
      nuevos++
    }
  }

  return { lista: salida, nuevos, actualizados, omitidos, total: entrantes.length }
}
