/**
 * ANMA Hub — Las solicitudes del programa, en un solo lugar.
 *
 * Lo usan dos: el panel, para avisar cuantas estan sin contestar sin que haya
 * que entrar a la pestana, y la pestana misma, para trabajarlas. Por eso el
 * estado vive aca arriba y baja por props: si cada uno pidiera lo suyo serian
 * dos llamadas por cada carga del panel y, peor, dos numeros que pueden no
 * coincidir — el chip diciendo 3 y la lista mostrando 4.
 *
 * Nunca tira: si el endpoint falla o la tabla todavia no existe, devuelve la
 * lista vacia y el motivo. El panel tiene que abrir igual.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'

export function useProgramaInbox({ activo = true } = {}) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(activo)
  const [err, setErr] = useState('')
  const [pendiente, setPendiente] = useState(false)

  const llamar = useCallback(async (metodo, body) => {
    const { data: { session } } = await supabase.auth.getSession()
    const token = session?.access_token
    if (!token) throw new Error('Se cerró la sesión. Volvé a entrar.')
    const resp = await fetch('/api/primeros', {
      method: metodo,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const json = await resp.json().catch(() => ({ ok: false }))
    if (!json.ok) throw new Error(json.message || 'No se pudo.')
    return json
  }, [])

  const recargar = useCallback(async () => {
    setLoading(true); setErr('')
    try {
      const json = await llamar('GET')
      setRows(json.rows || [])
      setPendiente(!!json.pendiente)
    } catch (e) {
      setErr(e.message)
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [llamar])

  useEffect(() => { if (activo) recargar() }, [activo, recargar])

  /** Cambia una fila ya mismo y la revierte si el servidor dice que no. */
  const cambiar = useCallback(async (id, cambios) => {
    const antes = rows
    setRows(rs => rs.map(r => (r.id === id ? { ...r, ...cambios } : r)))
    try {
      await llamar('POST', { id, ...cambios })
    } catch (e) {
      setRows(antes)
      throw e
    }
  }, [rows, llamar])

  const cuentas = useMemo(() => {
    const c = { nuevo: 0, contactado: 0, adentro: 0, descartado: 0 }
    rows.forEach(r => { c[r.estado] = (c[r.estado] || 0) + 1 })
    return c
  }, [rows])

  return { rows, loading, err, pendiente, recargar, cambiar, llamar, cuentas, sinContestar: cuentas.nuevo }
}
