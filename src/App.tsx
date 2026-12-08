import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './features/auth/AuthProvider'
import { SyncProvider } from './lib/sync'
import { BERANDA, type Role } from './lib/types'
import { PenampungDialog } from './components/Dialog'

const Publik = lazy(() => import('./features/public/Publik'))
const Masuk = lazy(() => import('./features/auth/Masuk'))
const MasukKartu = lazy(() => import('./features/auth/MasukKartu'))
const Petugas = lazy(() => import('./features/petugas/Petugas'))
const Spbu = lazy(() => import('./features/spbu/Spbu'))
const Dinas = lazy(() => import('./features/dinas/Dinas'))
const Fasilitator = lazy(() => import('./features/fasilitator/Fasilitator'))
const Saya = lazy(() => import('./features/saya/Saya'))
const Admin = lazy(() => import('./features/admin/Admin'))

// Penjaga rute hanya untuk kenyamanan; keamanan data ditegakkan RLS di database.
function Jaga({ role, offline, children }: { role: Role[]; offline?: boolean; children: ReactNode }) {
  const { profil } = useAuth()
  if (!profil) return <Navigate to="/masuk" replace />
  if (!role.includes(profil.role)) return <Navigate to={BERANDA[profil.role]} replace />
  return offline ? <SyncProvider key={profil.id}>{children}</SyncProvider> : <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<p className="p-6">Memuat…</p>}>
          <Routes>
            <Route path="/masuk" element={<Masuk />} />
            <Route path="/kartu" element={<MasukKartu />} />
            <Route path="/petugas/*" element={<Jaga role={['petugas_spbu']} offline><Petugas /></Jaga>} />
            <Route path="/fasilitator/*" element={<Jaga role={['fasilitator']} offline><Fasilitator /></Jaga>} />
            <Route path="/spbu/*" element={<Jaga role={['pengelola_spbu', 'super_admin']}><Spbu /></Jaga>} />
            <Route path="/dinas/*" element={<Jaga role={['admin_dinas', 'super_admin']}><Dinas /></Jaga>} />
            <Route path="/saya" element={<Jaga role={['nelayan']}><Saya /></Jaga>} />
            <Route path="/admin/*" element={<Jaga role={['super_admin']}><Admin /></Jaga>} />
            <Route path="/*" element={<Publik />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <PenampungDialog />
    </AuthProvider>
  )
}
