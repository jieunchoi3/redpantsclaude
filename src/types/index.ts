export type Channel = 'instagram' | 'youtube'

export type IgFormat = '카드뉴스' | '릴스' | '스토리'
export type YtFormat = '롱폼' | '숏폼'
export type JieunChannel = '인스타그램' | '해당 없음'
export type JieunFormat = '릴스' | '포스트'

export type IdeaStatus =
  | '기획하기'
  | '촬영하기'
  | '편집하기'
  | '업로드 하기'
  | '업로드 완료'

export const IDEA_STATUSES: IdeaStatus[] = [
  '기획하기',
  '촬영하기',
  '편집하기',
  '업로드 하기',
  '업로드 완료',
]

export type ViewMode = 'calendar' | 'board' | 'placement' | 'hooks' | 'branding'

export interface BrandKind {
  id: string
  name: string
  sort_order: number
  created_at: string
}

export interface BrandAnalysis {
  profile: string
  bio: string
  editing: string
  summary: string
  pattern: string
  takeaway: string
  analyzed_at: string
}

export interface BrandProfile {
  id: string
  name: string
  handle: string | null
  notes: string | null
  analysis: BrandAnalysis | null
  archived: boolean
  created_at: string
  updated_at: string
}

export interface BrandShot {
  id: string
  profile_id: string
  kind_id: string
  image_url: string | null
  body: string | null
  created_at: string
}

export type HookMediaKind =
  | 'none'
  | 'image'
  | 'video_link'
  | 'video_file'

export type HookSourceKind = 'reference' | 'own'

export type HookContentKind = 'reel' | 'card'

export type HookElementKey = 'text' | 'visual' | 'audio' | 'caption'

export interface HookElement {
  content: string
  /** 이 요소가 실제로 멈추게 한 훅이었는지 */
  key: boolean
}

export interface HookMetrics {
  views: number | null
  likes: number | null
  saves: number | null
  shares: number | null
}

export interface HookAnalysis {
  hook_line: string
  visual: string
  spoken: string
  structure: string
  why: string
  pattern: string
  takeaway: string
  analyzed_at: string
  /** 릴스 / 카드뉴스 */
  content_kind?: HookContentKind
  /** 릴스 훅 요소 4칸 */
  elements?: Record<HookElementKey, HookElement>
  /** 카드뉴스 커버 */
  card?: { cover_text: string; design_note: string }
  /** cp_hook_formats.id */
  format_id?: string | null
  cta?: string
  metrics?: HookMetrics
  /** 같은 문구를 공유하는 릴스·카드뉴스 묶음 */
  phrase_group?: string | null
}

export interface HookFormat {
  id: string
  name: string
  account_id: string | null
  content_kind: 'reel' | 'card' | 'any'
  sort_order: number
  created_at: string
}

export interface Category {
  id: string
  workspace: import('../lib/workspace').Workspace
  account_id: string | null
  name: string
  channel: Channel
  sort_order: number
  created_at: string
}

export interface Idea {
  id: string
  workspace: import('../lib/workspace').Workspace
  account_id: string | null
  jieun_channel: JieunChannel | null
  jieun_format: JieunFormat | null
  title: string
  brainstorm: string
  channels: Channel[]
  ig_format: IgFormat | null
  yt_format: YtFormat | null
  category_id: string | null
  status: IdeaStatus
  scheduled_date: string | null
  sort_order: number
  archived: boolean
  created_at: string
  updated_at: string
}

export interface Account {
  id: string
  workspace: import('../lib/workspace').Workspace
  name: string
  color: string | null
  notes: string | null
  sort_order: number
  archived: boolean
  created_at: string
}

export interface ContentHook {
  id: string
  content: string
  hook_type: string | null
  media_kind: HookMediaKind
  image_url: string | null
  video_url: string | null
  video_file_url: string | null
  source_note: string | null
  source_kind: HookSourceKind
  analysis: HookAnalysis | null
  is_inbox: boolean
  used_count: number
  archived: boolean
  created_at: string
  updated_at: string
}

export interface HookTaxonomy {
  id: string
  name: string
  description: string | null
  color: string | null
  sort_order: number
  created_at: string
}

export type HookMedium = HookTaxonomy
export type HookAngle = HookTaxonomy

/** @deprecated Legacy single-axis type — use HookMedium / HookAngle */
export type HookType = HookTaxonomy

export interface HookUsage {
  id: string
  hook_id: string
  idea_id: string | null
  rating: number | null
  note: string | null
  used_at: string
}

export interface HookUsageWithIdea extends HookUsage {
  idea_title: string | null
}

export interface HookItem extends ContentHook {
  account_ids: string[]
  medium_ids: string[]
  angle_ids: string[]
  average_rating: number | null
  usage_count: number
}

export interface AppMeta {
  id: number
  free_notes: string
  goal_ig_cardnews: number
  goal_ig_reels: number
  goal_yt_long: number
  goal_yt_short: number
  updated_at: string
}
