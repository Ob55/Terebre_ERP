import Link from 'next/link'

export function PageHeader({ title, description, back, children }: {
  title: string
  description?: string
  back?: string
  children?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && <Link href={back} className="mb-1 inline-block text-sm text-muted-foreground hover:text-foreground">&larr; Back</Link>}
        <h1 className="text-2xl font-semibold tracking-tight md:text-[1.7rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  )
}
