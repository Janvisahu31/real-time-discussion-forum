import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider }      from './context/AuthContext'
import ProtectedRoute        from './components/ProtectedRoute'
import LoginPage             from './pages/LoginPage'
import RegisterPage          from './pages/RegisterPage'
import HomePage              from './pages/HomePage'
import ProfilePage           from './pages/ProfilePage'
import PublicProfilePage     from './pages/PublicProfilePage'
import ThreadsPage           from './pages/ThreadsPage'
import ThreadDetailPage      from './pages/ThreadDetailPage'
import CreateThreadPage      from './pages/CreateThreadPage'
import CommunitiesPage       from './pages/community/CommunitiesPage'
import CommunityPage         from './pages/community/CommunityPage'
import SearchPage from './pages/SearchPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Protected */}
          <Route path="/" element={
            <ProtectedRoute><HomePage /></ProtectedRoute>
          }/>
          <Route path="/profile" element={
            <ProtectedRoute><ProfilePage /></ProtectedRoute>
          }/>
          <Route path="/users/:username" element={
            <ProtectedRoute><PublicProfilePage /></ProtectedRoute>
          }/>

          {/* Threads */}
          <Route path="/threads" element={
            <ProtectedRoute><ThreadsPage /></ProtectedRoute>
          }/>
          <Route path="/threads/create" element={
            <ProtectedRoute><CreateThreadPage /></ProtectedRoute>
          }/>
          <Route path="/threads/:id" element={
            <ProtectedRoute><ThreadDetailPage /></ProtectedRoute>
          }/>

          {/* Communities */}
          <Route path="/communities" element={
            <ProtectedRoute><CommunitiesPage /></ProtectedRoute>
          }/>
          <Route path="/communities/:id" element={
            <ProtectedRoute><CommunityPage /></ProtectedRoute>
          }/>
          <Route path="/search" element={
            <ProtectedRoute><SearchPage /></ProtectedRoute>
          }/>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}