/** Thành phần dùng chung, viết theo kiểu shadcn/ui (cva + tailwind-merge). */
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx, type ClassValue } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import type { HTMLAttributes, ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-line bg-panel p-5', className)} {...props} />
}

export function CardTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="my-0">{children}</h2>
      {extra}
    </div>
  )
}

const badge = cva('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', {
  variants: {
    tone: {
      cyan: 'border-cyan/30 bg-cyan/10 text-cyan',
      green: 'border-empty/30 bg-empty/10 text-empty',
      red: 'border-occupied/30 bg-occupied/10 text-occupied',
      amber: 'border-warn/30 bg-warn/10 text-warn',
      slate: 'border-line bg-panel2 text-muted',
    },
  },
  defaultVariants: { tone: 'slate' },
})

export function Badge({ tone, dot, children }: VariantProps<typeof badge> & { dot?: boolean; children: ReactNode }) {
  return (
    <span className={badge({ tone })}>
      {dot && <i className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'text-cyan' }:
  { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon; tone?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <span className="text-muted">{label}</span>
        <Icon className={cn('size-5', tone)} aria-hidden />
      </div>
      <div className="mt-2 text-3xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </Card>
  )
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="mb-1">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}

export const MockBadge = () => <Badge tone="amber" dot>Dữ liệu mẫu</Badge>
