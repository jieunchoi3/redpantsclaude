import { useMemo, useState } from 'react'
import { Check, Copy, Plus, Star, X } from 'lucide-react'
import {
  HOOK_CTA_OPTIONS,
  HOOK_ELEMENT_KEYS,
  HOOK_ELEMENT_LABELS,
  emptyElements,
} from '../lib/hookAnalysis'
import type {
  Account,
  HookAnalysis,
  HookContentKind,
  HookElementKey,
  HookFormat,
  HookMetrics,
} from '../types'

export function blankAnalysis(): HookAnalysis {
  return {
    hook_line: '',
    visual: '',
    spoken: '',
    structure: '',
    why: '',
    pattern: '',
    takeaway: '',
    analyzed_at: new Date().toISOString(),
  }
}

interface HookStructurePanelProps {
  analysis: HookAnalysis | null
  onChange: (next: HookAnalysis) => void
  accounts: Account[]
  selectedAccountIds: string[]
  formats: HookFormat[]
  onAddFormat: (input: {
    name: string
    account_id: string | null
    content_kind: HookFormat['content_kind']
  }) => Promise<HookFormat | null>
  onRemoveFormat: (id: string) => Promise<boolean>
  /** 같은 문구로 다른 포맷(릴스↔카드뉴스) 항목 만들기. 저장된 훅에서만 가능 */
  onDuplicateAsOtherKind?: () => void
  duplicating?: boolean
}

const chip =
  'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium transition'
const chipOn = 'bg-[#1d1d1f] text-white shadow-sm'
const chipOff =
  'bg-white text-[#6e6e73] ring-1 ring-black/[0.06] hover:bg-[#f0f0f2]'

export function HookStructurePanel({
  analysis,
  onChange,
  accounts,
  selectedAccountIds,
  formats,
  onAddFormat,
  onRemoveFormat,
  onDuplicateAsOtherKind,
  duplicating,
}: HookStructurePanelProps) {
  const base = analysis ?? blankAnalysis()
  const kind: HookContentKind = base.content_kind ?? 'reel'
  const elements = base.elements ?? emptyElements()
  const [newFormat, setNewFormat] = useState('')
  const [newFormatScope, setNewFormatScope] = useState<string>('common')
  const [managingFormats, setManagingFormats] = useState(false)

  function patch(next: Partial<HookAnalysis>) {
    onChange({ ...base, ...next })
  }

  function patchElement(
    key: HookElementKey,
    next: Partial<{ content: string; key: boolean }>,
  ) {
    patch({ elements: { ...elements, [key]: { ...elements[key], ...next } } })
  }

  function patchMetric(key: keyof HookMetrics, raw: string) {
    const value = raw.trim() === '' ? null : Number(raw.replace(/[,\s]/g, ''))
    const current: HookMetrics = base.metrics ?? {
      views: null,
      likes: null,
      saves: null,
      shares: null,
    }
    patch({
      metrics: {
        ...current,
        [key]: value !== null && Number.isFinite(value) ? value : null,
      },
    })
  }

  const accountName = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts],
  )

  // 공통 포맷 + 선택한 계정 전용 포맷. 계정을 안 고르면(ALL) 전부 보여줌
  const visibleFormats = useMemo(
    () =>
      formats.filter((format) => {
        if (format.content_kind !== 'any' && format.content_kind !== kind)
          return false
        if (!format.account_id) return true
        if (selectedAccountIds.length === 0) return true
        return selectedAccountIds.includes(format.account_id)
      }),
    [formats, kind, selectedAccountIds],
  )

  async function handleAddFormat() {
    const name = newFormat.trim()
    if (!name) return
    const created = await onAddFormat({
      name,
      account_id: newFormatScope === 'common' ? null : newFormatScope,
      content_kind: kind,
    })
    if (created) {
      setNewFormat('')
      patch({ format_id: created.id })
    }
  }

  const scopeAccounts = accounts.filter(
    (a) => selectedAccountIds.length === 0 || selectedAccountIds.includes(a.id),
  )

  return (
    <div className="space-y-5 rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[13px] font-semibold text-[#3a3a3c]">
            콘텐츠 종류
          </span>
          <p className="mt-0.5 text-[11px] text-[#8e8e93]">
            같은 문구를 릴스·카드뉴스 양쪽에 쓰면 묶어서 볼 수 있어요
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-[#ebebee] p-1">
          {(
            [
              ['reel', '릴스'],
              ['card', '카드뉴스'],
            ] as [HookContentKind, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => patch({ content_kind: id })}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                kind === id
                  ? 'bg-white text-[#1d1d1f] shadow-sm'
                  : 'text-[#8e8e93]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {kind === 'reel' ? (
        <div className="space-y-2.5">
          <div>
            <span className="text-[13px] font-semibold text-[#3a3a3c]">
              초반 훅 요소
            </span>
            <p className="mt-0.5 text-[11px] text-[#8e8e93]">
              ★ 를 눌러 실제로 멈추게 한 요소를 표시하세요. 여러 개 가능해요
            </p>
          </div>
          {HOOK_ELEMENT_KEYS.map((key) => {
            const el = elements[key]
            return (
              <div key={key} className="flex items-start gap-2">
                <button
                  type="button"
                  aria-pressed={el.key}
                  title="이게 훅"
                  onClick={() => patchElement(key, { key: !el.key })}
                  className={`mt-6 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                    el.key
                      ? 'bg-[#f5c542] text-white shadow-sm'
                      : 'bg-[#f2f2f4] text-[#c7c7cc] hover:text-[#8e8e93]'
                  }`}
                >
                  <Star
                    className="h-4 w-4"
                    fill={el.key ? 'currentColor' : 'none'}
                  />
                </button>
                <label className="block flex-1">
                  <span className="text-[11px] font-semibold text-[#6e6e73]">
                    {HOOK_ELEMENT_LABELS[key]}
                  </span>
                  <textarea
                    rows={key === 'caption' ? 1 : 2}
                    value={el.content}
                    onChange={(e) =>
                      patchElement(key, { content: e.target.value })
                    }
                    placeholder={
                      key === 'text'
                        ? '예: I built my fishtank photobooth'
                        : key === 'visual'
                          ? '예: 얼굴 위로 3-2-1 카운트다운'
                          : key === 'audio'
                            ? '예: 트렌딩 음악 / 첫 대사 / 찰칵 효과음'
                            : '예: can’t flirt so i made a fog mirror ☁️'
                    }
                    className="mt-1 w-full resize-none rounded-xl bg-[#f7f7f8] px-3 py-2 text-[13px] text-[#1d1d1f] outline-none ring-1 ring-transparent focus:bg-white focus:ring-black/10"
                  />
                </label>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          <span className="text-[13px] font-semibold text-[#3a3a3c]">
            커버 슬라이드
          </span>
          <label className="block">
            <span className="text-[11px] font-semibold text-[#6e6e73]">
              커버 문구
            </span>
            <textarea
              rows={2}
              value={base.card?.cover_text ?? ''}
              onChange={(e) =>
                patch({
                  card: {
                    cover_text: e.target.value,
                    design_note: base.card?.design_note ?? '',
                  },
                })
              }
              placeholder="커버에 크게 들어간 문구"
              className="mt-1 w-full resize-none rounded-xl bg-[#f7f7f8] px-3 py-2 text-[13px] outline-none focus:bg-white focus:ring-1 focus:ring-black/10"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-[#6e6e73]">
              디자인 메모
            </span>
            <textarea
              rows={2}
              value={base.card?.design_note ?? ''}
              onChange={(e) =>
                patch({
                  card: {
                    cover_text: base.card?.cover_text ?? '',
                    design_note: e.target.value,
                  },
                })
              }
              placeholder="레이아웃, 폰트, 색, 사진 vs 텍스트 비중 등 (커버 이미지는 아래 첨부에 올려주세요)"
              className="mt-1 w-full resize-none rounded-xl bg-[#f7f7f8] px-3 py-2 text-[13px] outline-none focus:bg-white focus:ring-1 focus:ring-black/10"
            />
          </label>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <div>
            <span className="text-[13px] font-semibold text-[#3a3a3c]">
              포맷
            </span>
            <p className="mt-0.5 text-[11px] text-[#8e8e93]">
              공통 포맷 + 선택한 계정 전용 포맷만 보여요
            </p>
          </div>
          <button
            type="button"
            onClick={() => setManagingFormats((v) => !v)}
            className="text-[12px] font-medium text-[#8e8e93] hover:text-[#1d1d1f]"
          >
            관리
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {visibleFormats.map((format) => {
            const selected = base.format_id === format.id
            return (
              <span key={format.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() =>
                    patch({ format_id: selected ? null : format.id })
                  }
                  className={`${chip} ${selected ? chipOn : chipOff}`}
                >
                  {format.name}
                  {format.account_id && (
                    <span
                      className={`text-[10px] ${selected ? 'text-white/60' : 'text-[#aeaeb2]'}`}
                    >
                      · {accountName.get(format.account_id) ?? '계정'}
                    </span>
                  )}
                  {selected && <Check className="h-3 w-3" />}
                </button>
                {managingFormats && (
                  <button
                    type="button"
                    aria-label={`${format.name} 삭제`}
                    onClick={() => void onRemoveFormat(format.id)}
                    className="ml-0.5 rounded-full p-1 text-[#c7c7cc] hover:text-[#a45a5a]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            )
          })}
          {visibleFormats.length === 0 && (
            <span className="text-[12px] text-[#aeaeb2]">
              아직 포맷이 없어요. 관리에서 추가하세요.
            </span>
          )}
        </div>
        {managingFormats && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[#f7f7f8] p-2">
            <input
              value={newFormat}
              onChange={(e) => setNewFormat(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void handleAddFormat()
                }
              }}
              placeholder="새 포맷 이름"
              className="min-w-[140px] flex-1 rounded-lg bg-white px-2.5 py-1.5 text-[12px] outline-none ring-1 ring-black/[0.06]"
            />
            <select
              value={newFormatScope}
              onChange={(e) => setNewFormatScope(e.target.value)}
              className="rounded-lg bg-white px-2 py-1.5 text-[12px] ring-1 ring-black/[0.06]"
            >
              <option value="common">공통</option>
              {scopeAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} 전용
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleAddFormat()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1d1d1f] px-2.5 py-1.5 text-[12px] font-semibold text-white"
            >
              <Plus className="h-3 w-3" /> 추가
            </button>
          </div>
        )}
      </div>

      <div>
        <span className="mb-2 block text-[13px] font-semibold text-[#3a3a3c]">
          CTA
        </span>
        <div className="flex flex-wrap gap-2">
          {HOOK_CTA_OPTIONS.map((option) => {
            const selected = base.cta === option
            return (
              <button
                key={option}
                type="button"
                onClick={() => patch({ cta: selected ? '' : option })}
                className={`${chip} ${selected ? chipOn : chipOff}`}
              >
                {option}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <span className="mb-2 block text-[13px] font-semibold text-[#3a3a3c]">
          성과 <span className="font-normal text-[#8e8e93]">(선택)</span>
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ['views', '조회수'],
              ['likes', '좋아요'],
              ['saves', '저장'],
              ['shares', '공유'],
            ] as [keyof HookMetrics, string][]
          ).map(([key, label]) => (
            <label key={key} className="block">
              <span className="text-[11px] text-[#8e8e93]">{label}</span>
              <input
                inputMode="numeric"
                value={base.metrics?.[key] ?? ''}
                onChange={(e) => patchMetric(key, e.target.value)}
                className="mt-1 w-full rounded-lg bg-[#f7f7f8] px-2.5 py-1.5 text-[13px] outline-none focus:bg-white focus:ring-1 focus:ring-black/10"
              />
            </label>
          ))}
        </div>
      </div>

      {onDuplicateAsOtherKind && (
        <button
          type="button"
          disabled={duplicating}
          onClick={onDuplicateAsOtherKind}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f0f1] px-3 py-1.5 text-[12px] font-semibold text-[#6f5a62] transition hover:bg-[#ebe4e6] disabled:opacity-45"
        >
          <Copy className="h-3.5 w-3.5" />
          {kind === 'reel'
            ? '이 문구로 카드뉴스 항목도 만들기'
            : '이 문구로 릴스 항목도 만들기'}
        </button>
      )}
      {base.phrase_group && (
        <p className="text-[11px] text-[#8e8e93]">
          🔗 같은 문구로 묶인 항목이 있어요
        </p>
      )}
    </div>
  )
}
