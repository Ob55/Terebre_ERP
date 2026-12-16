export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-screen">
      <div className="hidden lg:flex lg:w-1/2 bg-sidebar items-center justify-center p-12">
        <div className="max-w-md">
          <div className="mb-6 flex items-center gap-3">
            <span className="size-10 rounded-lg bg-primary text-primary-foreground grid place-items-center text-xl font-bold">T</span>
            <span className="text-2xl font-semibold text-white">Terebra ERP</span>
          </div>
          <p className="text-lg leading-relaxed text-white/60">
            Purchase orders, stock, invoices and M-Pesa collections for Terebra Agri Services in one place.
          </p>
        </div>
      </div>
      <div className="flex w-full lg:w-1/2 items-center justify-center p-6">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  )
}
