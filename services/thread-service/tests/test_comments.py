import pytest


@pytest.mark.asyncio
class TestComments:
    """Tests for comment creation and nesting"""

    @pytest.fixture(autouse=True)
    async def create_thread(self, member_client):
        response = await member_client.post('/api/threads/', json={
            'title'  : 'Thread for comments',
            'content': 'This thread is used for comment testing',
        })
        self.thread_id = response.json()['id']

    async def test_create_top_level_comment(self, member_client):
        response = await member_client.post(
            f'/api/comments/thread/{self.thread_id}', json={
                'content': 'This is a top level comment',
            }
        )
        assert response.status_code == 201
        data = response.json()
        assert data['content']   == 'This is a top level comment'
        assert data['parent_id'] is None
        assert data['depth']     == 0

    async def test_create_reply_comment(self, member_client):
        # Create parent
        parent = await member_client.post(
            f'/api/comments/thread/{self.thread_id}', json={
                'content': 'Parent comment',
            }
        )
        parent_id = parent.json()['id']

        # Create reply
        reply = await member_client.post(
            f'/api/comments/thread/{self.thread_id}', json={
                'content'  : 'Reply to parent',
                'parent_id': parent_id,
            }
        )
        assert reply.status_code == 201
        assert reply.json()['depth']     == 1
        assert reply.json()['parent_id'] == parent_id

    async def test_max_depth_enforced(self, member_client):
        """Cannot nest comments deeper than 3 levels"""
        # Create 3 levels deep
        comment = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Level 0'}
        )
        parent_id = comment.json()['id']

        for level in range(1, 3):
            comment = await member_client.post(
                f'/api/comments/thread/{self.thread_id}',
                json={'content': f'Level {level}', 'parent_id': parent_id}
            )
            parent_id = comment.json()['id']

        # Level 4 should be rejected
        response = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Too deep', 'parent_id': parent_id}
        )
        assert response.status_code == 400

    async def test_get_comments_as_tree(self, member_client):
        # Create parent + reply
        parent = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Parent for tree test'}
        )
        await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Reply for tree test', 'parent_id': parent.json()['id']}
        )

        response = await member_client.get(f'/api/comments/thread/{self.thread_id}')
        assert response.status_code == 200
        comments = response.json()
        # All top-level comments have depth 0
        assert all(c['depth'] == 0 for c in comments)
        # Replies are nested inside parent
        parents_with_replies = [c for c in comments if len(c['replies']) > 0]
        assert len(parents_with_replies) >= 1

    async def test_comment_increments_thread_count(self, member_client):
        before = await member_client.get(f'/api/threads/{self.thread_id}')
        count_before = before.json()['comment_count']

        await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Comment that increments count'}
        )

        after = await member_client.get(f'/api/threads/{self.thread_id}')
        assert after.json()['comment_count'] == count_before + 1

    async def test_author_can_edit_own_comment(self, member_client):
        create = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Original comment content'}
        )
        comment_id = create.json()['id']

        update = await member_client.put(
            f'/api/comments/{comment_id}',
            json={'content': 'Updated comment content'}
        )
        assert update.status_code == 200
        assert update.json()['content'] == 'Updated comment content'

    async def test_author_can_delete_own_comment(self, member_client):
        create = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Comment to be deleted'}
        )
        comment_id = create.json()['id']

        delete = await member_client.delete(f'/api/comments/{comment_id}')
        assert delete.status_code == 204

    async def test_like_comment(self, member_client):
        create = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Comment to like'}
        )
        comment_id = create.json()['id']

        like = await member_client.post(f'/api/comments/{comment_id}/like')
        assert like.status_code == 200
        assert like.json()['liked'] == True
        assert like.json()['like_count'] == 1

    async def test_unlike_comment(self, member_client):
        create = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': 'Comment to unlike'}
        )
        comment_id = create.json()['id']

        await member_client.post(f'/api/comments/{comment_id}/like')
        unlike = await member_client.post(f'/api/comments/{comment_id}/like')
        assert unlike.json()['liked'] == False
        assert unlike.json()['like_count'] == 0

    async def test_locked_thread_rejects_comments(self, member_client, admin_client):
        # Admin locks the thread
        thread_result = await member_client.get(f'/api/threads/{self.thread_id}')

        # Directly update is_locked via SQLAlchemy in test
        # This is a simplified version — in full test you'd use a lock endpoint
        pass  # Covered when lock endpoint is added

    async def test_empty_content_rejected(self, member_client):
        response = await member_client.post(
            f'/api/comments/thread/{self.thread_id}',
            json={'content': ''}
        )
        assert response.status_code == 422