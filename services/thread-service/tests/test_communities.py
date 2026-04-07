import pytest


@pytest.mark.asyncio
class TestCommunities:
    """Tests for community create, join, leave"""

    async def test_create_community(self, member_client):
        response = await member_client.post('/api/communities/', json={
            'name'       : 'test-community-unique',
            'description': 'A test community for unit tests',
            'is_private' : False,
        })
        assert response.status_code == 201
        data = response.json()
        assert data['name']         == 'test-community-unique'
        assert data['is_member']    == True
        assert data['is_moderator'] == True  # creator is auto-moderator
        assert data['member_count'] == 1

    async def test_create_community_name_too_short(self, member_client):
        response = await member_client.post('/api/communities/', json={
            'name': 'ab',  # less than 3 chars
        })
        assert response.status_code == 422

    async def test_create_community_duplicate_name(self, member_client):
        name = 'duplicate-test-community'
        await member_client.post('/api/communities/', json={'name': name})
        response = await member_client.post('/api/communities/', json={'name': name})
        assert response.status_code == 400

    async def test_list_communities(self, member_client):
        response = await member_client.get('/api/communities/')
        assert response.status_code == 200
        assert isinstance(response.json(), list)

    async def test_get_community_by_id(self, member_client):
        create   = await member_client.post('/api/communities/', json={
            'name': 'get-by-id-community'
        })
        comm_id  = create.json()['id']
        response = await member_client.get(f'/api/communities/{comm_id}')
        assert response.status_code == 200
        assert response.json()['id'] == comm_id

    async def test_get_nonexistent_community(self, member_client):
        response = await member_client.get(
            '/api/communities/00000000-0000-0000-0000-000000000000'
        )
        assert response.status_code == 404

    async def test_join_community(self, member_client, admin_client):
        # Admin creates community
        create  = await admin_client.post('/api/communities/', json={
            'name': 'join-test-community'
        })
        comm_id = create.json()['id']

        # Member joins
        join = await member_client.post(f'/api/communities/{comm_id}/join')
        assert join.status_code == 200

        # Check is_member now true
        get = await member_client.get(f'/api/communities/{comm_id}')
        assert get.json()['is_member'] == True

    async def test_join_already_member(self, member_client):
        create  = await member_client.post('/api/communities/', json={
            'name': 'already-member-community'
        })
        comm_id = create.json()['id']

        # Try to join own community (already a member as creator)
        join = await member_client.post(f'/api/communities/{comm_id}/join')
        assert join.status_code == 400

    async def test_leave_community(self, member_client, admin_client):
        # Admin creates, member joins then leaves
        create  = await admin_client.post('/api/communities/', json={
            'name': 'leave-test-community'
        })
        comm_id = create.json()['id']

        await member_client.post(f'/api/communities/{comm_id}/join')
        leave = await member_client.post(f'/api/communities/{comm_id}/leave')
        assert leave.status_code == 200

    async def test_moderator_cannot_leave(self, member_client):
        """Creator is moderator and cannot simply leave"""
        create  = await member_client.post('/api/communities/', json={
            'name': 'moderator-leave-test'
        })
        comm_id = create.json()['id']

        leave = await member_client.post(f'/api/communities/{comm_id}/leave')
        assert leave.status_code == 400

    async def test_search_communities(self, member_client):
        await member_client.post('/api/communities/', json={
            'name': 'searchable-xyz-community'
        })
        response = await member_client.get('/api/communities/search?q=searchable-xyz')
        assert response.status_code == 200
        results = response.json()
        assert len(results) >= 1
        assert any('searchable-xyz' in c['name'] for c in results)

    async def test_community_thread_requires_membership(self, member_client, admin_client):
        """Non-members cannot post threads in a community"""
        # Admin creates private community
        create  = await admin_client.post('/api/communities/', json={
            'name': 'private-thread-test'
        })
        comm_id = create.json()['id']

        # Member tries to post without joining
        response = await member_client.post('/api/threads/', json={
            'title'       : 'Unauthorized thread',
            'content'     : 'This should be rejected by the server',
            'community_id': comm_id,
        })
        assert response.status_code == 403