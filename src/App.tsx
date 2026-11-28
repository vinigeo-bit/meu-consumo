import { Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { CapturePage } from './features/capture/CapturePage'
import { ReceiptsPage } from './features/receipts/ReceiptsPage'
import { ReceiptDetailPage } from './features/receipts/ReceiptDetailPage'
import { PricesPage } from './features/prices/PricesPage'
import { ReportsPage } from './features/reports/ReportsPage'
import { ReviewPage } from './features/review/ReviewPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { DraftProvider } from './services/DraftContext'

export default function App() {
  return (
    <DraftProvider>
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="capturar" element={<CapturePage />} />
        <Route path="notas" element={<ReceiptsPage />} />
        <Route path="notas/:id" element={<ReceiptDetailPage />} />
        <Route path="precos" element={<PricesPage />} />
        <Route path="relatorios" element={<ReportsPage />} />
        <Route path="revisar" element={<ReviewPage />} />
        <Route path="ajustes" element={<SettingsPage />} />
        <Route path="*" element={<p className="p-6 text-slate-500">Página não encontrada.</p>} />
      </Route>
    </Routes>
    </DraftProvider>
  )
}
