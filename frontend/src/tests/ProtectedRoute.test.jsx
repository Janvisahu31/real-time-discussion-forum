import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { vi } from 'vitest'
import ProtectedRoute from '../components/ProtectedRoute'
import { AuthContext } from '../context/AuthContext'

const renderWithAuth = (user, loading = false) => render(
  <MemoryRouter initialEntries={['/protected']}>
    <AuthContext.Provider value={{ user, loading, login: vi.fn(), logout: vi.fn() }}>
      <Routes>
        <Route path="/protected" element={
          <ProtectedRoute>
            <div>Protected content</div>
          </ProtectedRoute>
        }/>
        <Route path="/login" element={<div>Login page</div>}/>
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>
)

describe('ProtectedRoute', () => {
  test('shows loading when auth is being checked', () => {
    renderWithAuth(null, true)
    expect(screen.getByText(/loading/i)).toBeInTheDocument()
  })

  test('redirects to login when not authenticated', () => {
    renderWithAuth(null, false)
    expect(screen.getByText(/login page/i)).toBeInTheDocument()
    expect(screen.queryByText(/protected content/i)).not.toBeInTheDocument()
  })

  test('shows protected content when authenticated', () => {
    renderWithAuth({ id: '1', username: 'testuser', role: 'member' }, false)
    expect(screen.getByText(/protected content/i)).toBeInTheDocument()
    expect(screen.queryByText(/login page/i)).not.toBeInTheDocument()
  })
})