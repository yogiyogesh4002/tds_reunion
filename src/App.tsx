import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { I18nProvider } from '@/lib/i18n'
import { AuthProvider } from '@/hooks/useAuth'
import { AdminLayout } from '@/components/AdminLayout'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { FullPageLoader } from '@/components/ui/Spinner'
import UploadPage from '@/pages/UploadPage'

/* The organiser screens pull in ZIP and QR libraries. Loading them lazily
   keeps the guest's first page small on a slow phone connection. */
const AdminLogin = lazy(() => import('@/pages/AdminLogin'))
const AdminGallery = lazy(() => import('@/pages/AdminGallery'))
const AdminSettings = lazy(() => import('@/pages/AdminSettings'))
const AdminQrCode = lazy(() => import('@/pages/AdminQrCode'))

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<FullPageLoader label="Please wait…" />}>
              <Routes>
                {/* Public */}
                <Route path="/" element={<UploadPage />} />


                {/* Organiser */}
                <Route path="/admin" element={<AdminLogin />} />
                <Route element={<AdminLayout />}>
                  <Route path="/admin/photos" element={<AdminGallery />} />
                  <Route path="/admin/settings" element={<AdminSettings />} />
                  <Route path="/admin/qr" element={<AdminQrCode />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
    </ErrorBoundary>
  )
}
