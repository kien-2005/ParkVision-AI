import { Navigation, SendHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import type { PublicLot } from '../lib/types'
import { reply, type Answer } from './bot'
import { directions, isOld, known, position, priceText, type Position } from './lib'
import { loadOtherLots, osmFacts } from './osm'

type Message = Answer & { mine?: boolean }

const HELLO = 'Xin chào! Mình có thể giúp bạn tìm bãi đỗ phù hợp quanh điểm đến, kiểm tra bãi gần vị trí hiện tại và giải đáp câu hỏi về đỗ xe.'
const DESTINATION = 'Bạn muốn đến khu nào? Gõ tên khu có bãi, ví dụ "Mỹ Đình" hoặc "Cầu Giấy".'
const QUESTIONS = 'Bạn có thể hỏi: "bãi rẻ nhất", "còn chỗ không", "giá gửi xe", "giờ mở cửa" hoặc "đăng ký chủ bãi".'

/** Hình robot của ParkVision, vẽ riêng. */
function Robot({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="24" fill="var(--color-tint)" />
      <path d="M24 9v5" stroke="var(--color-cyan)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="24" cy="8" r="2.5" fill="var(--color-cyan)" />
      <rect x="10" y="14" width="28" height="22" rx="9" fill="var(--color-cyan)" />
      <rect x="14" y="19" width="20" height="11" rx="5.5" fill="#0f172a" />
      <circle cx="20" cy="24.5" r="2" fill="#6ee7b7" />
      <circle cx="28" cy="24.5" r="2" fill="#6ee7b7" />
      <path d="M17 40h14" stroke="var(--color-cyan)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export default function Chatbot() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [me, setMe] = useState<Position>()
  const end = useRef<HTMLDivElement>(null)

  // thân hàm trong ngoặc nhọn: Chrome trả Promise từ scrollIntoView, không được trả nó cho React
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' })
  }, [messages])

  const add = (message: Message) => setMessages((old) => [...old, message])

  async function ask(question: string, from = me) {
    let lots: PublicLot[]
    try {
      lots = await api<PublicLot[]>('/api/public/lots')
    } catch {
      return add({ text: 'Mình chưa lấy được số liệu. Bạn thử lại sau một lát nhé.' })
    }
    // lớp phụ: tải không được thì vẫn trả lời bằng bãi của hệ thống
    const osm = await loadOtherLots()
    const answer = reply(question, lots, from, osm)
    if (!answer.needsLocation) return add(answer)
    const denied = () => add({ text: 'Không lấy được vị trí. Hãy cho phép trang dùng vị trí, hoặc gõ tên khu bạn muốn đến.' })
    if (!navigator.geolocation) return denied()
    add(answer)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const here: Position = [p.coords.latitude, p.coords.longitude]
        setMe(here)
        add(reply(question, lots, here, osm))
      },
      denied,
      { timeout: 10000 },
    )
  }

  function send(event: FormEvent) {
    event.preventDefault()
    const question = text.trim()
    if (!question) return
    setText('')
    add({ text: question, mine: true })
    void ask(question)
  }

  const suggestions = [
    ['Tìm bãi gần tôi', () => void ask('bãi gần tôi')],
    ['Tìm bãi gần điểm đến', () => add({ text: DESTINATION })],
    ['Hỏi về bãi đỗ xe', () => add({ text: QUESTIONS })],
  ] as const

  if (!open) {
    return (
      <button aria-label="Mở trợ lý ParkVision AI" className="fixed! right-4 bottom-4 z-30 rounded-full! border-0! p-0! shadow-xl" onClick={() => setOpen(true)}>
        <Robot className="size-16" />
      </button>
    )
  }
  return (
    <section aria-label="Trợ lý ParkVision AI" className="fixed right-4 bottom-4 z-30 flex max-h-[min(36rem,calc(100dvh-2rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-line bg-panel shadow-2xl">
      <header className="flex items-center gap-3 border-b border-line bg-bg p-3">
        <Robot className="size-11" />
        <p className="leading-tight">
          <span className="block text-base font-bold">ParkVision AI</span>
          <span className="text-xs text-muted">Trợ lý tìm bãi</span>
        </p>
        <button aria-label="Đóng trợ lý" className="ml-auto rounded-full! border-0! bg-transparent!" onClick={() => setOpen(false)}>
          <X className="size-5" aria-hidden />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <p className="rounded-2xl border border-line bg-bg p-3">{HELLO}</p>
        <div className="mt-2 grid overflow-hidden rounded-2xl border border-line">
          {suggestions.map(([label, run]) => (
            <button key={label} className="rounded-none! border-0! border-b! border-line! text-left font-semibold text-cyan last:border-b-0!" onClick={run}>{label}</button>
          ))}
        </div>
        <div aria-live="polite" className="grid gap-2 pt-2">
          {messages.map((message, i) => message.mine ? (
            <p key={i} className="ml-8 justify-self-end rounded-2xl bg-cyan p-3 text-white">{message.text}</p>
          ) : (
            <div key={i} className="mr-4 rounded-2xl border border-line bg-bg p-3">
              <p>{message.text}</p>
              {message.lots?.map((lot) => {
                const at = position(lot)
                return (
                  <div key={lot.id} className="mt-2 flex items-center gap-2 rounded-xl border border-line bg-panel p-2">
                    <div className="min-w-0 flex-1">
                      <Link to={`/khach/${lot.id}`} className="font-semibold" onClick={() => setOpen(false)}>{lot.name}</Link>
                      <p className="text-xs text-muted">
                        {!known(lot) ? 'Chưa có số liệu' : lot.empty ? `Còn ${lot.empty}/${lot.total} chỗ` : 'Hết chỗ'} · {priceText(lot)}
                        {lot.km != null && ` · ${lot.km < 10 ? lot.km.toFixed(2) : Math.round(lot.km)} km`}
                        {known(lot) && isOld(lot) && ' · số liệu có thể đã cũ'}
                      </p>
                    </div>
                    {at && (
                      <a href={directions(at)} target="_blank" rel="noreferrer" aria-label={`Chỉ đường đến ${lot.name}`} className="shrink-0 rounded-lg bg-tint p-2">
                        <Navigation className="size-4" aria-hidden />
                      </a>
                    )}
                  </div>
                )
              })}
              {message.others && (
                <>
                  <p className="mt-3 text-xs text-muted">Bãi khác quanh đó từ cộng đồng chia sẻ và OpenStreetMap, không có số chỗ trống:</p>
                  {message.others.map((lot) => (
                    <div key={lot.id} className="mt-2 flex items-center gap-2 rounded-xl border border-line bg-panel p-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{lot.name}</p>
                        <p className="text-xs text-muted">
                          {[`${lot.km < 10 ? lot.km.toFixed(2) : Math.round(lot.km)} km`, lot.address, osmFacts(lot)].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <a href={directions([lot.lat, lot.lon])} target="_blank" rel="noreferrer" aria-label={`Chỉ đường đến ${lot.name}`} className="shrink-0 rounded-lg bg-tint p-2">
                        <Navigation className="size-4" aria-hidden />
                      </a>
                    </div>
                  ))}
                </>
              )}
            </div>
          ))}
          <div ref={end} />
        </div>
      </div>

      <form onSubmit={send} className="border-t border-line p-3">
        <div className="flex gap-2">
          <input aria-label="Nhập câu hỏi của bạn" className="min-w-0 flex-1" placeholder="Nhập câu hỏi của bạn…" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="primary" aria-label="Gửi" disabled={!text.trim()}><SendHorizontal className="size-5" aria-hidden /></button>
        </div>
        <p className="mt-2 text-center text-xs text-muted">Trợ lý trả lời tự động, có thể sai sót. Hãy kiểm tra lại thông tin quan trọng.</p>
      </form>
    </section>
  )
}
