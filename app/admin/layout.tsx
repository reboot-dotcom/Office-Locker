import Sidebar from '@/components/admin/Sidebar'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-dvh bg-slate-100">
      <Sidebar />

      <div
        className="
          min-h-dvh
          min-w-0
          pt-16
          md:ml-20
          md:pt-0
          xl:ml-64
        "
      >
        {children}
      </div>
    </div>
  )
}