import { Suspense } from 'react'
import SamadhaanDashboard from '@/components/SamadhaanDashboard'

export const dynamic = 'force-dynamic'

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center text-sm font-semibold text-[#0B3C68]">
          Loading SAMADHAAN OS…
        </div>
      }
    >
      <SamadhaanDashboard />
    </Suspense>
  )
}
