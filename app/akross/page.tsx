import { Suspense } from 'react'
import SamadhaanDashboard from '@/components/SamadhaanDashboard'

export const dynamic = 'force-dynamic'

export default function AkrossPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F4F6F9]" />}>
      <SamadhaanDashboard initialFolderName="AKROSS" />
    </Suspense>
  )
}
