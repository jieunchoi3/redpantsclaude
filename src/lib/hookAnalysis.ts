import type {
  HookAnalysis,
  HookElement,
  HookElementKey,
  HookMetrics,
  HookSourceKind,
} from '../types'
import { callGeminiImages, parseJsonFromAi, type GeminiImagePayload } from './gemini'

export const HOOK_ELEMENT_KEYS: HookElementKey[] = [
  'text',
  'visual',
  'audio',
  'caption',
]

export const HOOK_ELEMENT_LABELS: Record<HookElementKey, string> = {
  text: '자막 · 화면 텍스트',
  visual: '시각 (첫 장면)',
  audio: '청각 (대사 · 음악 · 효과음)',
  caption: '캡션 첫 줄',
}

export const HOOK_CTA_OPTIONS = [
  'comment 키워드',
  'link in bio',
  '친구 태그',
  '저장 유도',
  '팔로우 유도',
  '없음',
]

function emptyElement(): HookElement {
  return { content: '', key: false }
}

export function emptyElements(): Record<HookElementKey, HookElement> {
  return {
    text: emptyElement(),
    visual: emptyElement(),
    audio: emptyElement(),
    caption: emptyElement(),
  }
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(/[,\s]/g, ''))
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function normalizeElements(
  value: unknown,
): Record<HookElementKey, HookElement> | undefined {
  if (!value || typeof value !== 'object') return undefined
  const row = value as Record<string, unknown>
  const result = emptyElements()
  let any = false
  for (const key of HOOK_ELEMENT_KEYS) {
    const item = row[key]
    if (typeof item === 'string') {
      result[key] = { content: item.trim(), key: false }
      any = any || item.trim() !== ''
    } else if (item && typeof item === 'object') {
      const el = item as Record<string, unknown>
      const content = typeof el.content === 'string' ? el.content.trim() : ''
      const isKey = el.key === true || el.key === 'true'
      result[key] = { content, key: isKey }
      any = any || content !== '' || isKey
    }
  }
  return any ? result : undefined
}

function normalizeMetrics(value: unknown): HookMetrics | undefined {
  if (!value || typeof value !== 'object') return undefined
  const row = value as Record<string, unknown>
  const metrics: HookMetrics = {
    views: toNumber(row.views),
    likes: toNumber(row.likes),
    saves: toNumber(row.saves),
    shares: toNumber(row.shares),
  }
  return Object.values(metrics).some((v) => v !== null) ? metrics : undefined
}

export function normalizeHookAnalysis(value: unknown): HookAnalysis | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const text = (key: string) =>
    typeof row[key] === 'string' ? (row[key] as string).trim() : ''
  const analysis: HookAnalysis = {
    hook_line: text('hook_line'),
    visual: text('visual'),
    spoken: text('spoken'),
    structure: text('structure'),
    why: text('why'),
    pattern: text('pattern'),
    takeaway: text('takeaway'),
    analyzed_at: text('analyzed_at') || new Date().toISOString(),
  }
  const kind = row.content_kind
  if (kind === 'reel' || kind === 'card') analysis.content_kind = kind
  const elements = normalizeElements(row.elements)
  if (elements) analysis.elements = elements
  if (row.card && typeof row.card === 'object') {
    const card = row.card as Record<string, unknown>
    const cover_text =
      typeof card.cover_text === 'string' ? card.cover_text.trim() : ''
    const design_note =
      typeof card.design_note === 'string' ? card.design_note.trim() : ''
    if (cover_text || design_note) analysis.card = { cover_text, design_note }
  }
  if (typeof row.format_id === 'string' && row.format_id)
    analysis.format_id = row.format_id
  if (text('cta')) analysis.cta = text('cta')
  const metrics = normalizeMetrics(row.metrics)
  if (metrics) analysis.metrics = metrics
  if (typeof row.phrase_group === 'string' && row.phrase_group)
    analysis.phrase_group = row.phrase_group

  const hasCore = analysis.hook_line || analysis.pattern || analysis.why
  const hasStructure =
    analysis.content_kind ||
    analysis.elements ||
    analysis.card ||
    analysis.format_id ||
    analysis.cta ||
    analysis.metrics ||
    analysis.phrase_group
  if (!hasCore && !hasStructure) return null
  return analysis
}

/** 훅에서 "이게 훅"으로 체크된 요소들 */
export function keyElements(analysis: HookAnalysis | null): HookElementKey[] {
  if (!analysis?.elements) return []
  return HOOK_ELEMENT_KEYS.filter((key) => analysis.elements?.[key]?.key)
}

export function analysisSearchText(analysis: HookAnalysis | null): string {
  if (!analysis) return ''
  return [
    analysis.hook_line,
    analysis.visual,
    analysis.spoken,
    analysis.structure,
    analysis.why,
    analysis.pattern,
    analysis.takeaway,
    ...HOOK_ELEMENT_KEYS.map((key) => analysis.elements?.[key]?.content ?? ''),
    analysis.card?.cover_text ?? '',
    analysis.card?.design_note ?? '',
    analysis.cta ?? '',
  ].join('\n')
}

export function buildReelAnalysisPrompt(input: {
  sourceKind: HookSourceKind
  accountNames: string[]
  link: string
  note: string
  frameCount: number
}): string {
  const accounts =
    input.accountNames.length > 0 ? input.accountNames.join(', ') : '미지정'
  const source =
    input.sourceKind === 'own'
      ? '이 계정이 직접 올린 콘텐츠'
      : '잘 걸린 남의 릴스를 모아 둔 레퍼런스'
  return `당신은 숏폼 훅 분석가입니다.
첨부 이미지는 릴스(또는 숏폼)에서 시간 순서대로 뽑은 프레임 ${input.frameCount}장입니다. 첫 장이 초반 훅입니다.
화면의 글, 얼굴, 움직임, 자막을 보고 사람이 왜 멈추는지 분해하세요. 보이지 않는 대사는 지어내지 마세요.

출처: ${source}
계정: ${accounts}
원본 링크: ${input.link || '없음'}
메모: ${input.note || '없음'}

설명 없이 JSON 객체만 출력하세요.
{
  "hook_line": "스크롤을 멈추게 하는 한 줄",
  "visual": "처음에 눈에 보이는 것",
  "spoken": "자막이나 첫 대사. 없으면 빈 문자열",
  "structure": "초반 → 중간 → 끝을 한 문단으로",
  "why": "왜 멈추는지",
  "pattern": "다음에 다시 꺼내 쓸 패턴 이름과 공식 한 줄",
  "takeaway": "이 계정 데이터에서 기억할 포인트 한 줄",
  "content_kind": "reel",
  "elements": {
    "text": { "content": "화면 자막·텍스트 훅. 없으면 빈 문자열", "key": true },
    "visual": { "content": "첫 장면에서 보이는 것", "key": false },
    "audio": { "content": "첫 대사·음악·효과음. 프레임만으로 알 수 없으면 빈 문자열", "key": false },
    "caption": { "content": "보이면 캡션 첫 줄, 아니면 빈 문자열", "key": false }
  },
  "cta": "comment 키워드 / link in bio / 친구 태그 / 저장 유도 / 팔로우 유도 / 없음 중 하나"
}
elements의 key는 실제로 스크롤을 멈추게 한 요소에만 true로 두세요. 여러 개 가능합니다.`
}

export async function analyzeReelFrames(input: {
  frames: GeminiImagePayload[]
  sourceKind: HookSourceKind
  accountNames: string[]
  link: string
  note: string
}): Promise<HookAnalysis> {
  if (input.frames.length === 0) {
    throw new Error('분석할 화면이 없어요.')
  }
  const result = await callGeminiImages(
    buildReelAnalysisPrompt({
      sourceKind: input.sourceKind,
      accountNames: input.accountNames,
      link: input.link,
      note: input.note,
      frameCount: input.frames.length,
    }),
    input.frames,
  )
  const parsed = normalizeHookAnalysis(parseJsonFromAi(result.text))
  if (!parsed) {
    throw new Error('AI 분해 결과를 읽지 못했어요. 한 번 더 시도해 주세요.')
  }
  return { ...parsed, analyzed_at: new Date().toISOString() }
}
