import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider }          from './context/AuthContext'
import { NotificationProvider }  from './context/NotificationContext'
import ProtectedRoute            from './components/ProtectedRoute'
import LoginPage                 from './pages/LoginPage'
import RegisterPage              from './pages/RegisterPage'
import HomePage                  from './pages/HomePage'
import ProfilePage               from './pages/ProfilePage'
import PublicProfilePage         from './pages/PublicProfilePage'
import ThreadsPage               from './pages/ThreadsPage'
import ThreadDetailPage          from './pages/ThreadDetailPage'
import CreateThreadPage          from './pages/CreateThreadPage'
import CommunitiesPage           from './pages/community/CommunitiesPage'
import CommunityPage             from './pages/community/CommunityPage'
import SearchPage                from './pages/SearchPage'
import NotificationsPage         from './pages/NotificationsPage'
import ForgotPasswordPage        from './pages/ForgotPasswordPage'
import ResetPasswordPage         from './pages/ResetPasswordPage'
import ModeratorDashboard from './pages/ModeratorDashboard'



export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <Routes>
            <Route path="/login"    element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password"  element={<ResetPasswordPage />} />

            <Route path="/" element={
              <ProtectedRoute><HomePage /></ProtectedRoute>
            }/>
            <Route path="/profile" element={
              <ProtectedRoute><ProfilePage /></ProtectedRoute>
            }/>
            <Route path="/users/:username" element={
              <ProtectedRoute><PublicProfilePage /></ProtectedRoute>
            }/>
            <Route path="/threads" element={
              <ProtectedRoute><ThreadsPage /></ProtectedRoute>
            }/>
            <Route path="/threads/create" element={
              <ProtectedRoute><CreateThreadPage /></ProtectedRoute>
            }/>
            <Route path="/threads/:id" element={
              <ProtectedRoute><ThreadDetailPage /></ProtectedRoute>
            }/>
            <Route path="/communities" element={
              <ProtectedRoute><CommunitiesPage /></ProtectedRoute>
            }/>
            <Route path="/communities/:id" element={
              <ProtectedRoute><CommunityPage /></ProtectedRoute>
            }/>
            <Route path="/search" element={
              <ProtectedRoute><SearchPage /></ProtectedRoute>
            }/>
            <Route path="/notifications" element={
              <ProtectedRoute><NotificationsPage /></ProtectedRoute>
            }/>
            <Route path="/moderator" element={
              <ProtectedRoute><ModeratorDashboard /></ProtectedRoute>
            }/>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}