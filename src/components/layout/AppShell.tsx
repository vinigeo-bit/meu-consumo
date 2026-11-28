import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { StatusBanner } from './StatusBanner'

export function AppShell() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <StatusBanner />
      <main className="flex-1 px-4 pt-4 pb-28">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
