import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo, server, app, connectDB, mongoose, User, Post, Repost, Bookmark, Poll, PollVote, Conversation, Message, Notification, Community, AudioSpace, Report, UserList, request;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'platform_test_secret_0123456789_abcdef';
  process.env.JWT_REFRESH_SECRET = 'platform_test_refresh_0123456789_abcdef';
  mongo = await MongoMemoryServer.create(process.env.MONGOD_PATH ? { binary: { systemBinary: process.env.MONGOD_PATH } } : {});
  process.env.MONGODB_URI = mongo.getUri();
  process.env.CLIENT_URL = 'http://localhost:5173';

  const appModule = await import('../src/app.js');
  const dbModule = await import('../src/config/db.js');
  const userModule = await import('../src/models/User.js');
  const postModule = await import('../src/models/Post.js');
  const repostModule = await import('../src/models/Repost.js');
  const bookmarkModule = await import('../src/models/Bookmark.js');
  const pollModule = await import('../src/models/Poll.js');
  const pollVoteModule = await import('../src/models/PollVote.js');
  const convModule = await import('../src/models/Conversation.js');
  const msgModule = await import('../src/models/Message.js');
  const notifModule = await import('../src/models/Notification.js');
  const commModule = await import('../src/models/Community.js');
  const spaceModule = await import('../src/models/AudioSpace.js');
  const reportModule = await import('../src/models/Report.js');
  const listModule = await import('../src/models/UserList.js');
  const supertestModule = await import('supertest');
  const mongooseModule = await import('mongoose');

  app = appModule.default;
  connectDB = dbModule.connectDB;
  User = userModule.default;
  Post = postModule.default;
  Repost = repostModule.default;
  Bookmark = bookmarkModule.default;
  Poll = pollModule.default;
  PollVote = pollVoteModule.default;
  Conversation = convModule.default;
  Message = msgModule.default;
  Notification = notifModule.default;
  Community = commModule.default;
  AudioSpace = spaceModule.default;
  Report = reportModule.default;
  UserList = listModule.default;
  mongoose = mongooseModule.default;
  request = supertestModule.default;

  await connectDB();
  server = app.listen(0);
}, 30000);

afterAll(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose) await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('Chirp Full Twitter/X Platform Integration Test Suite', () => {
  let user1, token1, user2, token2, adminUser, adminToken;

  test('User registration and authentication with session tracking', async () => {
    const res1 = await request(server).post('/api/v1/auth/register').send({
      name: 'Alice Campus',
      username: 'alice_campus',
      email: 'alice@campus.edu',
      password: 'CampusPassword123!',
      confirmPassword: 'CampusPassword123!'
    }).expect(201);

    expect(res1.body.data.user.username).toBe('alice_campus');
    token1 = res1.body.data.accessToken;
    user1 = res1.body.data.user;

    const res2 = await request(server).post('/api/v1/auth/register').send({
      name: 'Bob Student',
      username: 'bob_student',
      email: 'bob@campus.edu',
      password: 'CampusPassword123!',
      confirmPassword: 'CampusPassword123!'
    }).expect(201);

    token2 = res2.body.data.accessToken;
    user2 = res2.body.data.user;

    // Check sessions endpoint
    const sessionsRes = await request(server)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
    expect(sessionsRes.body.data.sessions.length).toBeGreaterThanOrEqual(1);

    // Setup Admin user
    const adminDoc = await User.create({
      name: 'Campus Admin',
      username: 'campus_admin',
      email: 'admin_test@campus.edu',
      password: 'AdminPassword123!',
      role: 'admin'
    });
    // Login admin
    const adminLogin = await request(server).post('/api/v1/auth/login').send({
      email: 'admin_test@campus.edu',
      password: 'AdminPassword123!'
    }).expect(200);
    adminToken = adminLogin.body.data.accessToken;
    adminUser = adminLogin.body.data.user;
  });

  test('Password recovery and account management', async () => {
    const forgot = await request(server).post('/api/v1/auth/forgot-password').send({
      email: 'alice@campus.edu'
    }).expect(200);

    expect(forgot.body.data.sent).toBe(true);
    expect(forgot.body.data.resetToken).toBeDefined();

    // Reset password
    await request(server).post('/api/v1/auth/reset-password').send({
      token: forgot.body.data.resetToken,
      password: 'NewAlicePassword123!',
      confirmPassword: 'NewAlicePassword123!'
    }).expect(200);

    // Login with new password
    const relogin = await request(server).post('/api/v1/auth/login').send({
      email: 'alice@campus.edu',
      password: 'NewAlicePassword123!'
    }).expect(200);

    token1 = relogin.body.data.accessToken;
  });

  test('Create posts with Polls and cast atomic votes', async () => {
    const postRes = await request(server)
      .post('/api/v1/posts')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        content: 'Campus library poll: coffee or tea? #campus #poll',
        poll: {
          options: ['Coffee', 'Tea'],
          durationHours: 24
        }
      })
      .expect(201);

    const post = postRes.body.data.post;
    expect(post.poll).toBeDefined();
    expect(post.hashtags).toContain('campus');

    // Bob votes in Alice's poll
    const voteRes = await request(server)
      .post(`/api/v1/polls/${post.poll._id}/vote`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ optionIndex: 0 })
      .expect(200);

    expect(voteRes.body.data.poll.options[0].votesCount).toBe(1);
    expect(voteRes.body.data.poll.totalVotes).toBe(1);

    // Duplicate vote should be rejected
    await request(server)
      .post(`/api/v1/polls/${post.poll._id}/vote`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ optionIndex: 0 })
      .expect(409);
  });

  test('Threads, Reposts, Quotes, and Bookmarks', async () => {
    // 1. Alice creates root post
    const rootRes = await request(server)
      .post('/api/v1/posts')
      .set('Authorization', `Bearer ${token1}`)
      .send({ content: 'Starting a thread on computer networks 1/3 #networking' })
      .expect(201);
    const rootId = rootRes.body.data.post._id;

    // 2. Alice continues thread
    const childRes = await request(server)
      .post('/api/v1/posts')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        content: 'Part 2/3: OSI layers and TCP/IP stack models',
        parentPost: rootId
      })
      .expect(201);
    const childId = childRes.body.data.post._id;

    // Verify thread lineage
    const threadRes = await request(server)
      .get(`/api/v1/posts/${childId}/thread`)
      .expect(200);
    expect(threadRes.body.data.ancestors.length).toBe(1);
    expect(threadRes.body.data.ancestors[0]._id).toBe(rootId);

    // 3. Bob reposts Alice's post
    const repostRes = await request(server)
      .post(`/api/v1/posts/${rootId}/repost`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(201);
    expect(repostRes.body.data.reposted).toBe(true);

    // 4. Bob quotes Alice's post
    const quoteRes = await request(server)
      .post('/api/v1/posts')
      .set('Authorization', `Bearer ${token2}`)
      .send({
        content: 'Crucial thread for exam prep!',
        quotePost: rootId
      })
      .expect(201);
    expect(quoteRes.body.data.post.quotePost).toBeDefined();

    // 5. Bob bookmarks Alice's post
    await request(server)
      .post(`/api/v1/posts/${rootId}/bookmark`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(201);

    const bookmarksRes = await request(server)
      .get('/api/v1/bookmarks')
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);
    expect(bookmarksRes.body.data.posts.some(p => p._id === rootId)).toBe(true);
  });

  test('Direct Messaging & Group Chat', async () => {
    // 1. Alice creates direct conversation with Bob
    const convRes = await request(server)
      .get(`/api/v1/messages/conversations/direct/${user2._id}`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
    const convId = convRes.body.data.conversation._id;

    // 2. Alice sends a message
    const msgRes = await request(server)
      .post(`/api/v1/messages/conversations/${convId}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ content: 'Hey Bob, are you heading to the lab?' })
      .expect(201);
    const msgId = msgRes.body.data.message._id;

    // 3. Bob reads conversation messages
    const listMsgRes = await request(server)
      .get(`/api/v1/messages/conversations/${convId}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);
    expect(listMsgRes.body.data.messages.some(m => m._id === msgId)).toBe(true);

    // 4. Bob reacts with emoji
    const reactRes = await request(server)
      .post(`/api/v1/messages/${msgId}/reactions`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ emoji: '👍' })
      .expect(200);
    expect(reactRes.body.data.reactions[0].emoji).toBe('👍');
  });

  test('Communities & Community Posts', async () => {
    // Alice creates Web Dev Community
    const commRes = await request(server)
      .post('/api/v1/communities')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Web Dev Campus',
        description: 'For all frontend and backend hackers',
        rules: ['Be respectful', 'Share code snippets']
      })
      .expect(201);
    const slug = commRes.body.data.community.slug;

    // Bob joins community
    await request(server)
      .post(`/api/v1/communities/${slug}/join`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);

    // Alice creates community post
    await request(server)
      .post('/api/v1/posts')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        content: 'Check out our new community project! #webdev',
        community: commRes.body.data.community._id
      })
      .expect(201);

    const commPosts = await request(server)
      .get(`/api/v1/communities/${slug}/posts`)
      .expect(200);
    expect(commPosts.body.data.posts.length).toBe(1);
  });

  test('Audio Spaces Creation and State Management', async () => {
    // Alice hosts an Audio Space
    const spaceRes = await request(server)
      .post('/api/v1/spaces')
      .set('Authorization', `Bearer ${token1}`)
      .send({ title: 'Campus Tech Talk: Full Stack 2026' })
      .expect(201);
    const spaceId = spaceRes.body.data.space._id;

    // Bob joins the space as listener
    await request(server)
      .post(`/api/v1/spaces/${spaceId}/join`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);

    // Bob raises hand
    await request(server)
      .post(`/api/v1/spaces/${spaceId}/hand-raise`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);

    // Alice approves Bob as speaker
    await request(server)
      .post(`/api/v1/spaces/${spaceId}/speakers/${user2._id}`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);

    // Alice ends the space
    await request(server)
      .post(`/api/v1/spaces/${spaceId}/end`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
  });

  test('Moderation, Reporting, and Admin Operations', async () => {
    // Bob reports Alice's post
    const testPost = await Post.create({
      author: user1._id,
      content: 'Controversial post for test report'
    });

    const reportRes = await request(server)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${token2}`)
      .send({
        targetType: 'post',
        targetId: testPost._id,
        reason: 'Spam or irrelevant'
      })
      .expect(201);
    const reportId = reportRes.body.data.report._id;

    // Admin lists reports
    const reportsList = await request(server)
      .get('/api/v1/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(reportsList.body.data.reports.some(r => r._id === reportId)).toBe(true);

    // Admin resolves report by removing post
    await request(server)
      .post(`/api/v1/admin/reports/${reportId}/resolve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'remove_content', resolution: 'Violated content guidelines' })
      .expect(200);

    const postAfter = await Post.findById(testPost._id);
    expect(postAfter.isRemoved).toBe(true);
  });

  test('Two-Factor Authentication (2FA) and Personal Data Export', async () => {
    // 1. Setup 2FA
    const setupRes = await request(server)
      .post('/api/v1/auth/2fa/setup')
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);

    expect(setupRes.body.data.secret).toBeDefined();
    expect(setupRes.body.data.verificationCodeSample).toBeDefined();

    // 2. Verify 2FA
    await request(server)
      .post('/api/v1/auth/2fa/verify')
      .set('Authorization', `Bearer ${token1}`)
      .send({ code: setupRes.body.data.verificationCodeSample })
      .expect(200);

    // 3. Export Personal Data
    const exportRes = await request(server)
      .get('/api/v1/auth/export-data')
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);

    expect(exportRes.body.data.account.username).toBe('alice_campus');
    expect(exportRes.body.data.postsCount).toBeGreaterThanOrEqual(1);

    // 4. Disable 2FA
    await request(server)
      .post('/api/v1/auth/2fa/disable')
      .set('Authorization', `Bearer ${token1}`)
      .send({ currentPassword: 'NewAlicePassword123!' })
      .expect(200);
  });

  test('Bookmark Folders Management and Moving Bookmarks', async () => {
    // 1. Create a folder
    const folderRes = await request(server)
      .post('/api/v1/bookmarks/folders')
      .set('Authorization', `Bearer ${token2}`)
      .send({ name: 'Study Material' })
      .expect(201);
    const folderId = folderRes.body.data.folder._id;

    // 2. List folders
    const listFolders = await request(server)
      .get('/api/v1/bookmarks/folders')
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);
    expect(listFolders.body.data.folders.some(f => f._id === folderId)).toBe(true);

    // 3. Move a bookmark to folder
    const bookmarkedPosts = await request(server)
      .get('/api/v1/bookmarks')
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);
    const targetPostId = bookmarkedPosts.body.data.posts[0]._id;

    await request(server)
      .put(`/api/v1/bookmarks/${targetPostId}/move`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ folderId })
      .expect(200);

    // 4. Verify filtered bookmark listing
    const filteredRes = await request(server)
      .get(`/api/v1/bookmarks?folderId=${folderId}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);
    expect(filteredRes.body.data.posts.some(p => p._id === targetPostId)).toBe(true);
  });

  test('User Replies, Mutual Followers, and Follower Removal', async () => {
    // 1. Query user replies
    const repliesRes = await request(server)
      .get('/api/v1/users/alice_campus/replies')
      .expect(200);
    expect(repliesRes.body.data.replies).toBeDefined();

    // 2. Remove follower
    // Alice follows Bob first so Bob has a follower
    await request(server)
      .post(`/api/v1/users/${user2._id}/follow`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(201);

    // Bob removes Alice as follower
    await request(server)
      .delete(`/api/v1/users/followers/${user1._id}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);
  });

  test('Direct Message Editing and Deletion', async () => {
    // 1. Direct conversation
    const convRes = await request(server)
      .get(`/api/v1/messages/conversations/direct/${user2._id}`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
    const convId = convRes.body.data.conversation._id;

    // 2. Send message
    const msgRes = await request(server)
      .post(`/api/v1/messages/conversations/${convId}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ content: 'Original message text' })
      .expect(201);
    const msgId = msgRes.body.data.message._id;

    // 3. Edit message
    const editRes = await request(server)
      .patch(`/api/v1/messages/${msgId}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ content: 'Updated message text' })
      .expect(200);
    expect(editRes.body.data.message.content).toBe('Updated message text');

    // 4. Delete message
    await request(server)
      .delete(`/api/v1/messages/${msgId}`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(204);
  });

  test('Content Moderation Appeals Review', async () => {
    // 1. Create a post and simulate removal
    const flaggedPost = await Post.create({
      author: user1._id,
      content: 'Post removed for false alarm',
      isRemoved: true
    });

    // 2. User submits appeal
    const appealRes = await request(server)
      .post('/api/v1/moderation/appeals')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        targetType: 'post',
        targetId: flaggedPost._id,
        reason: 'This was a misunderstanding and does not violate campus rules.'
      })
      .expect(201);
    const appealId = appealRes.body.data.appeal._id;

    // 3. Admin lists appeals
    const appealsList = await request(server)
      .get('/api/v1/admin/appeals')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(appealsList.body.data.appeals.some(a => a._id === appealId)).toBe(true);

    // 4. Admin reviews & approves appeal
    await request(server)
      .post(`/api/v1/admin/appeals/${appealId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', reviewNote: 'Reviewed and confirmed non-violating.' })
      .expect(200);

    const restoredPost = await Post.findById(flaggedPost._id);
    expect(restoredPost.isRemoved).toBe(false);
  });

  test('Advanced Search across Hashtags and Communities', async () => {
    const hashtagSearch = await request(server)
      .get('/api/v1/search?q=campus&category=hashtags')
      .expect(200);
    expect(hashtagSearch.body.data.results).toBeDefined();

    const communitySearch = await request(server)
      .get('/api/v1/search?q=Web&category=communities')
      .expect(200);
    expect(communitySearch.body.data.results.length).toBeGreaterThanOrEqual(1);
  });
});
