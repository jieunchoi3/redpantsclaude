import type { BrandAnalysis, BrandKind, BrandProfile, BrandShot } from '../types'
import { TABLES } from './constants'
import { normalizeBrandAnalysis } from './brandAnalysis'
import { getSupabase } from './supabase'

function readableError(message: string): string {
  if (/cp_brand_|schema cache|does not exist|relation|kind_id/i.test(message)) {
    return '브랜딩 항목을 저장할 공간이 아직 없어요. supabase/v8_brand_kinds.sql 을 실행해 주세요.'
  }
  return message
}

function asProfile(row: BrandProfile): BrandProfile {
  return {
    ...row,
    handle: row.handle?.replace(/^@/, '') || null,
    analysis: normalizeBrandAnalysis(row.analysis),
  }
}

function asKind(row: BrandKind): BrandKind {
  return row
}

function asShot(row: BrandShot & { kind?: string | null }): BrandShot | null {
  const image = row.image_url?.trim() || null
  const body = row.body?.trim() || null
  if (!row.kind_id || (!image && !body)) return null
  return {
    id: row.id,
    profile_id: row.profile_id,
    kind_id: row.kind_id,
    image_url: image,
    body,
    created_at: row.created_at,
  }
}

export async function fetchBranding(): Promise<{
  profiles: BrandProfile[]
  kinds: BrandKind[]
  shots: BrandShot[]
  error: string | null
}> {
  const sb = getSupabase()
  if (!sb) {
    return {
      profiles: [],
      kinds: [],
      shots: [],
      error: 'Supabase가 연결되지 않았어요.',
    }
  }

  const [profileResult, kindResult, shotResult] = await Promise.all([
    sb
      .from(TABLES.brandProfiles)
      .select('*')
      .eq('archived', false)
      .order('created_at', { ascending: false }),
    sb
      .from(TABLES.brandKinds)
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    sb
      .from(TABLES.brandShots)
      .select('*')
      .order('created_at', { ascending: false }),
  ])

  const error = profileResult.error ?? kindResult.error ?? shotResult.error
  return {
    profiles: ((profileResult.data ?? []) as BrandProfile[]).map(asProfile),
    kinds: ((kindResult.data ?? []) as BrandKind[]).map(asKind),
    shots: ((shotResult.data ?? []) as BrandShot[])
      .map(asShot)
      .filter((shot): shot is BrandShot => Boolean(shot)),
    error: error ? readableError(error.message) : null,
  }
}

export async function createBrandProfile(input: {
  name: string
  handle?: string
}): Promise<{ profile: BrandProfile | null; error: string | null }> {
  const sb = getSupabase()
  if (!sb) return { profile: null, error: 'Supabase가 연결되지 않았어요.' }

  const { data, error } = await sb
    .from(TABLES.brandProfiles)
    .insert({
      name: input.name.trim(),
      handle: input.handle?.trim().replace(/^@/, '') || null,
    })
    .select()
    .single()

  if (error) return { profile: null, error: readableError(error.message) }
  return { profile: asProfile(data as BrandProfile), error: null }
}

export async function updateBrandProfile(
  id: string,
  patch: Partial<Pick<BrandProfile, 'name' | 'handle' | 'notes' | 'analysis' | 'archived'>>,
): Promise<{ profile: BrandProfile | null; error: string | null }> {
  const sb = getSupabase()
  if (!sb) return { profile: null, error: 'Supabase가 연결되지 않았어요.' }

  const next: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }
  if (patch.name !== undefined) next.name = patch.name.trim()
  if (patch.handle !== undefined) {
    next.handle = patch.handle?.trim().replace(/^@/, '') || null
  }
  if (patch.notes !== undefined) next.notes = patch.notes
  if (patch.analysis !== undefined) next.analysis = patch.analysis
  if (patch.archived !== undefined) next.archived = patch.archived

  const { data, error } = await sb
    .from(TABLES.brandProfiles)
    .update(next)
    .eq('id', id)
    .select()
    .single()

  if (error) return { profile: null, error: readableError(error.message) }
  return { profile: asProfile(data as BrandProfile), error: null }
}

export async function createBrandKind(
  name: string,
  sortOrder: number,
): Promise<{ kind: BrandKind | null; error: string | null }> {
  const sb = getSupabase()
  if (!sb) return { kind: null, error: 'Supabase가 연결되지 않았어요.' }

  const { data, error } = await sb
    .from(TABLES.brandKinds)
    .insert({ name: name.trim(), sort_order: sortOrder })
    .select()
    .single()

  if (error) {
    if (/duplicate|unique/i.test(error.message)) {
      return { kind: null, error: '같은 이름의 항목이 이미 있어요.' }
    }
    return { kind: null, error: readableError(error.message) }
  }
  return { kind: data as BrandKind, error: null }
}

export async function deleteBrandKind(id: string): Promise<string | null> {
  const sb = getSupabase()
  if (!sb) return 'Supabase가 연결되지 않았어요.'
  const { error } = await sb.from(TABLES.brandKinds).delete().eq('id', id)
  return error ? readableError(error.message) : null
}

export async function createBrandShot(input: {
  profile_id: string
  kind_id: string
  image_url?: string | null
  body?: string | null
}): Promise<{ shot: BrandShot | null; error: string | null }> {
  const sb = getSupabase()
  if (!sb) return { shot: null, error: 'Supabase가 연결되지 않았어요.' }

  const image = input.image_url?.trim() || null
  const body = input.body?.trim() || null
  if (!image && !body) {
    return { shot: null, error: '이미지나 텍스트 중 하나는 있어야 해요.' }
  }

  const { data, error } = await sb
    .from(TABLES.brandShots)
    .insert({
      profile_id: input.profile_id,
      kind_id: input.kind_id,
      image_url: image,
      body,
    })
    .select()
    .single()

  if (error) return { shot: null, error: readableError(error.message) }
  return { shot: asShot(data as BrandShot), error: null }
}

export async function deleteBrandShot(id: string): Promise<string | null> {
  const sb = getSupabase()
  if (!sb) return 'Supabase가 연결되지 않았어요.'
  const { error } = await sb.from(TABLES.brandShots).delete().eq('id', id)
  return error ? readableError(error.message) : null
}

export type { BrandAnalysis }
