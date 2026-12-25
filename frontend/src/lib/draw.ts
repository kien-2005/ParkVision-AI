import type { Point } from './types'

export function toPercent(
  clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number },
): Point {
  const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 1000) / 1000
  return [clamp(((clientX - rect.left) / rect.width) * 100), clamp(((clientY - rect.top) / rect.height) * 100)]
}

export function nextCode(codes: string[]): string {
  const highest = Math.max(0, ...codes.map((c) => Number(/^S(\d+)$/.exec(c)?.[1] ?? 0)))
  return `S${String(highest + 1).padStart(2, '0')}`
}

export const removedCodes = (saved: string[], current: string[]) => saved.filter((c) => !current.includes(c))

/** Thu ảnh/khung video về rộng tối đa 1280 rồi nén JPEG. */
export function toJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(1280, width)
  canvas.height = Math.round((height * canvas.width) / width)
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error('Không tạo được ảnh')), 'image/jpeg', 0.85))
}
