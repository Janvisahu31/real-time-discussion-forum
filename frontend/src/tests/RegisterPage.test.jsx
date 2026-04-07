import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import RegisterPage from '../pages/RegisterPage'
import { AuthContext } from '../context/AuthContext'

const mockRegister = vi.fn()
const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const renderRegister = () => render(
  <MemoryRouter>
    <AuthContext.Provider value={{ user: null, loading: false, register: mockRegister, login: vi.fn(), logout: vi.fn() }}>
      <RegisterPage />
    </AuthContext.Provider>
  </MemoryRouter>
)

describe('RegisterPage', () => {
  beforeEach(() => vi.clearAllMocks())

  test('renders all required fields', () => {
    renderRegister()
    expect(screen.getByPlaceholderText(/email/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/username/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/password/i)).toBeInTheDocument()
  })

  test('renders create account button', () => {
    renderRegister()
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument()
  })

  test('calls register with form data on submit', async () => {
    mockRegister.mockResolvedValueOnce({})
    renderRegister()

    fireEvent.change(screen.getByPlaceholderText(/email address/i), {
      target: { value: 'new@example.com' }
    })
    fireEvent.change(screen.getByPlaceholderText(/username/i), {
      target: { value: 'newuser' }
    })

    const passwordInputs = screen.getAllByPlaceholderText(/password/i)
    fireEvent.change(passwordInputs[0], { target: { value: 'StrongPass123!' } })
    fireEvent.change(passwordInputs[1], { target: { value: 'StrongPass123!' } })

    fireEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalled()
    })
  })

  test('shows error from server', async () => {
    mockRegister.mockRejectedValueOnce({
      response: { data: { email: ['A user with this email already exists.'] } }
    })
    renderRegister()

    fireEvent.change(screen.getByPlaceholderText(/email address/i), {
      target: { value: 'exists@example.com' }
    })
    fireEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByText(/already exists/i)).toBeInTheDocument()
    })
  })
})