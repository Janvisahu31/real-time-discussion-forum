import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import CommentSection from '../components/threads/CommentSection'

vi.mock('../hooks/useUserProfiles', () => ({
  useUserProfiles: () => ({ profiles: {} })
}))

const mockComments = [
  {
    id         : 'c1',
    thread_id  : 't1',
    author_id  : 'u1',
    author_name: 'alice',
    content    : 'First comment',
    parent_id  : null,
    depth      : 0,
    like_count : 2,
    is_liked   : false,
    is_hidden  : false,
    created_at : '2026-01-01T00:00:00Z',
    updated_at : '2026-01-01T00:00:00Z',
    replies    : [
      {
        id         : 'c2',
        thread_id  : 't1',
        author_id  : 'u2',
        author_name: 'bob',
        content    : 'Reply to first comment',
        parent_id  : 'c1',
        depth      : 1,
        like_count : 0,
        is_liked   : false,
        is_hidden  : false,
        created_at : '2026-01-01T01:00:00Z',
        updated_at : '2026-01-01T01:00:00Z',
        replies    : [],
      }
    ],
  },
]

describe('CommentSection', () => {
  const mockOnComment = vi.fn()
  const mockOnLike    = vi.fn()

  beforeEach(() => vi.clearAllMocks())

  test('renders comments list', () => {
    render(
      <CommentSection
        comments={mockComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    expect(screen.getByText('First comment')).toBeInTheDocument()
  })

  test('renders nested reply', () => {
    render(
      <CommentSection
        comments={mockComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    expect(screen.getByText('Reply to first comment')).toBeInTheDocument()
  })

  test('shows comment count in heading', () => {
    render(
      <CommentSection
        comments={mockComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    expect(screen.getByText(/comments \(1\)/i)).toBeInTheDocument()
  })

  test('shows empty state when no comments', () => {
    render(
      <CommentSection
        comments={[]}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    expect(screen.getByText(/no comments yet/i)).toBeInTheDocument()
  })

  test('shows reply button on comments', () => {
    render(
      <CommentSection
        comments={mockComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    expect(screen.getAllByText(/reply/i).length).toBeGreaterThan(0)
  })

  test('shows like count on comments', () => {
    render(
      <CommentSection
        comments={mockComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  test('calls onLike when like button clicked', () => {
    render(
      <CommentSection
        comments={mockComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    const likeButtons = screen.getAllByText(/🤍|❤️/)
    fireEvent.click(likeButtons[0])
    expect(mockOnLike).toHaveBeenCalledWith('c1')
  })

  test('shows reply form when reply button clicked', async () => {
    render(
      <CommentSection
        comments={mockComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    const replyButtons = screen.getAllByText(/reply/i)
    fireEvent.click(replyButtons[0])
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/reply to @alice/i)).toBeInTheDocument()
    })
  })

  test('hidden comment shows placeholder text', () => {
    const hiddenComments = [{
      ...mockComments[0],
      is_hidden: true,
      content  : 'This should be hidden',
      replies  : [],
    }]
    render(
      <CommentSection
        comments={hiddenComments}
        onComment={mockOnComment}
        onLike={mockOnLike}
      />
    )
    expect(screen.getByText(/hidden/i)).toBeInTheDocument()
    expect(screen.queryByText('This should be hidden')).not.toBeInTheDocument()
  })
})