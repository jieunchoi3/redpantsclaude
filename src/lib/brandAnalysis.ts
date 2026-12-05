import { callGemini, callGeminiImages, parseJsonFromAi } from './gemini'
import { imageSourceToPayload } from './videoFrames'
import type { BrandAnalysis, BrandKind, BrandShot } from '../types'

export function normalizeBrandAnalysis(value: unknown): BrandAnalysis | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<BrandAnalysis>
  const text = (field: unknown) => (typeof field === 'string' ? field.trim() : '')
  const analysis: BrandAnalysis = {
    profile: text(raw.profile),
    bio: text(raw.bio),
    editing: text(raw.editing),
    summary: text(raw.summary),
    pattern: text(raw.pattern),
    takeaway: text(raw.takeaway),
    analyzed_at:
      typeof raw.analyzed_at === 'string' && raw.analyzed_at
        ? raw.analyzed_at
        : new Date().toISOString(),
  }
  if (
    !analysis.profile &&
    !analysis.bio &&
    !analysis.editing &&
    !analysis.summary &&
    !analysis.pattern
  ) {
    return null
  }
  return analysis
}

function pickImages(shots: BrandShot[]): BrandShot[] {
  const groups = new Map<string, BrandShot[]>()
  for (const shot of shots) {
    if (!shot.image_url) continue
    const list = groups.get(shot.kind_id) ?? []
    list.push(shot)
    groups.set(shot.kind_id, list)
  }
  const picked: BrandShot[] = []
  let added = true
  while (picked.length < 6 && added) {
    added = false
    for (const list of groups.values()) {
      const next = list.shift()
      if (!next) continue
      picked.push(next)
      added = true
      if (picked.length === 6) break
    }
  }
  return picked
}

export async function analyzeBrandShots(
  name: string,
  handle: string | null,
  shots: BrandShot[],
  kinds: BrandKind[],
): Promise<BrandAnalysis> {
  const kindName = new Map(kinds.map((kind) => [kind.id, kind.name]))
  const images = pickImages(shots)
  const notes = shots
    .filter((shot) => shot.body)
    .slice(0, 12)
    .map((shot) => `[${kindName.get(shot.kind_id) ?? '항목'}]\n${shot.body}`)
    .join('\n\n')
  if (images.length === 0 && !notes) {
    throw new Error('분석할 이미지나 텍스트가 없어요.')
  }

  const order = images
    .map(
      (shot, index) =>
        `${index + 1}. ${kindName.get(shot.kind_id) ?? '항목'}`,
    )
    .join('\n')
  const prompt = `너는 인스타그램 계정 브랜딩을 비교하는 편집자다.
계정: ${name}${handle ? ` (@${handle.replace(/^@/, '')})` : ''}
아래 자료에 있는 것만 적어라. 안 보이는 수치, 팔로워 수, 대사는 만들지 마라.
${notes ? `\n텍스트:\n${notes}` : ''}
${order ? `\n이미지 순서:\n${order}` : ''}

JSON만 반환:
{
  "summary": "항목별로 반복되는 점을 짧게",
  "pattern": "이 계정이 반복하는 브랜딩을 한 줄로",
  "takeaway": "비슷하게 가져올 수 있는 점 한 줄"
}`

  const text =
    images.length > 0
      ? (
          await callGeminiImages(
            prompt,
            await Promise.all(
              images.map((shot) => imageSourceToPayload(shot.image_url!)),
            ),
          )
        ).text
      : await callGemini(prompt)
  const parsed = normalizeBrandAnalysis(parseJsonFromAi(text))
  if (!parsed) throw new Error('분석 결과를 읽지 못했어요.')
  return parsed
}
