import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute   from './components/ProtectedRoute'
import RoleGuard        from './components/RoleGuard'
import LoginPage        from './pages/LoginPage'
import RegisterPage     from './pages/RegisterPage'
import HomePage         from './pages/HomePage'
import ProfilePage      from './pages/ProfilePage'
import PublicProfilePage from './pages/PublicProfilePage'
import AdminDashboard   from './pages/admin/AdminDashboard'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Protected routes */}
          <Route path="/" element={
            <ProtectedRoute><HomePage /></ProtectedRoute>
          }/>

          <Route path="/profile" element={
            <ProtectedRoute><ProfilePage /></ProtectedRoute>
          }/>

          <Route path="/users/:username" element={
            <ProtectedRoute><PublicProfilePage /></ProtectedRoute>
          }/>

          {/* Admin only */}
          <Route path="/admin" element={
            <ProtectedRoute>
              <RoleGuard role="admin">
                <AdminDashboard />
              </RoleGuard>
            </ProtectedRoute>
          }/>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}