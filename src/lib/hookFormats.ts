import { useEffect, useState } from 'react'
import type { HookFormat } from '../types'
import { getSupabase } from './supabase'

const TABLE = 'cp_hook_formats'

export async function fetchHookFormats(): Promise<HookFormat[]> {
  const sb = getSupabase()
  if (!sb) return []
  const { data, error } = await sb
    .from(TABLE)
    .select('*')
    .order('sort_order', { ascending: true })
  if (error) {
    console.warn('[cp_hook_formats] fetch error:', error.message)
    return []
  }
  return (data ?? []) as HookFormat[]
}

export async function createHookFormat(input: {
  name: string
  account_id: string | null
  content_kind: HookFormat['content_kind']
  sort_order: number
}): Promise<HookFormat | null> {
  const sb = getSupabase()
  if (!sb) return null
  const { data, error } = await sb.from(TABLE).insert(input).select().single()
  if (error) {
    console.warn('[cp_hook_formats] create error:', error.message)
    return null
  }
  return data as HookFormat
}

export async function deleteHookFormat(id: string): Promise<boolean> {
  const sb = getSupabase()
  if (!sb) return false
  const { error } = await sb.from(TABLE).delete().eq('id', id)
  if (error) {
    console.warn('[cp_hook_formats] delete error:', error.message)
    return false
  }
  return true
}

/** 포맷 목록을 불러오고 추가·삭제까지 관리하는 훅 */
export function useHookFormats() {
  const [formats, setFormats] = useState<HookFormat[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let alive = true
    void fetchHookFormats().then((rows) => {
      if (!alive) return
      setFormats(rows)
      setLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [])

  async function addFormat(input: {
    name: string
    account_id: string | null
    content_kind: HookFormat['content_kind']
  }) {
    const created = await createHookFormat({
      ...input,
      sort_order: formats.length + 100,
    })
    if (created) setFormats((current) => [...current, created])
    return created
  }

  async function removeFormat(id: string) {
    const ok = await deleteHookFormat(id)
    if (ok) setFormats((current) => current.filter((f) => f.id !== id))
    return ok
  }

  return { formats, loaded, addFormat, removeFormat }
}
