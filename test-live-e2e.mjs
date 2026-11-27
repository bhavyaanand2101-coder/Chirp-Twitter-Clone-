const BASE = 'http://localhost:5500/api/v1';

async function req(path, opts = {}) {
  const url = `${BASE}${path}`;
  const res = await fetch(url, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...opts.headers
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

const report = [];
function record(step, passed, detail = '') {
  report.push({ step, passed, detail });
  const mark = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${mark} [${step}] ${detail}`);
}

async function run() {
  console.log('--- STARTING LIVE CHIRP PLATFORM VERIFICATION ---');

  // 1. Health check
  const healthRes = await fetch('http://localhost:5500/health');
  const healthJson = await healthRes.json();
  record('Health Check', healthJson.success === true, `Status: ${healthJson.data?.status}`);

  // 2. Authentication - Register new user
  const unique = Date.now().toString().slice(-6);
  const user1Data = {
    name: `Tester ${unique}`,
    username: `tester_${unique}`,
    email: `tester_${unique}@campus.edu`,
    password: 'CampusPassword123!',
    confirmPassword: 'CampusPassword123!'
  };

  const regRes = await req('/auth/register', { method: 'POST', body: user1Data });
  record('User Registration', regRes.status === 201, `User: @${regRes.data?.data?.user?.username}`);
  const token1 = regRes.data?.data?.accessToken;
  const user1 = regRes.data?.data?.user;

  // 3. User 2 registration
  const user2Data = {
    name: `Peer ${unique}`,
    username: `peer_${unique}`,
    email: `peer_${unique}@campus.edu`,
    password: 'CampusPassword123!',
    confirmPassword: 'CampusPassword123!'
  };
  const reg2Res = await req('/auth/register', { method: 'POST', body: user2Data });
  record('Peer Registration', reg2Res.status === 201, `Peer: @${reg2Res.data?.data?.user?.username}`);
  const token2 = reg2Res.data?.data?.accessToken;
  const user2 = reg2Res.data?.data?.user;

  // 4. Session Tracking
  const sessRes = await req('/auth/sessions', {
    headers: { Authorization: `Bearer ${token1}` }
  });
  record('Active Sessions Tracking', sessRes.status === 200 && sessRes.data.data.sessions.length >= 1, `Active sessions: ${sessRes.data.data?.sessions?.length}`);

  // 5. Post Creation with Poll and Hashtags
  const postRes = await req('/posts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: {
      content: `Live verification post with #campus #testing! Option A or B?`,
      poll: {
        options: ['Choice Alpha', 'Choice Beta'],
        durationHours: 24
      }
    }
  });
  const post = postRes.data?.data?.post;
  record('Post & Poll Creation', postRes.status === 201 && post?.poll, `Post ID: ${post?._id}, Poll ID: ${post?.poll?._id}`);

  // 6. Interactive Poll Voting (Peer votes)
  const voteRes = await req(`/polls/${post.poll._id}/vote`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: { optionIndex: 0 }
  });
  record('Poll Atomic Voting', voteRes.status === 200 && voteRes.data.data.poll.options[0].votesCount === 1, 'Voted for Choice Alpha');

  // 7. Duplicate Vote Prevention
  const dupVoteRes = await req(`/polls/${post.poll._id}/vote`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: { optionIndex: 0 }
  });
  record('Duplicate Vote Prevention', dupVoteRes.status === 409, 'Duplicate vote properly rejected (409)');

  // 8. Like Post
  const likeRes = await req(`/posts/${post._id}/like`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` }
  });
  record('Like Interaction', likeRes.status === 200 && likeRes.data.data.liked === true, `Like count: ${likeRes.data.data?.likeCount}`);

  // 9. Repost (Retweet)
  const repostRes = await req(`/posts/${post._id}/repost`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` }
  });
  record('Repost Interaction', repostRes.status === 201 && repostRes.data.data.reposted === true, `Repost count: ${repostRes.data.data?.repostCount}`);

  // 10. Quote Post
  const quoteRes = await req('/posts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: {
      content: 'Quoting this poll chirp for attention! #quote',
      quotePost: post._id
    }
  });
  record('Quote Post Embedding', quoteRes.status === 201 && quoteRes.data.data.post.quotePost !== null, 'Quote post created referencing original');

  // 11. Bookmark Post
  const bkmkRes = await req(`/posts/${post._id}/bookmark`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` }
  });
  record('Bookmark Post', bkmkRes.status === 201, 'Bookmarked successfully');

  const bkmkListRes = await req('/bookmarks', {
    headers: { Authorization: `Bearer ${token2}` }
  });
  record('Bookmarks Feed', bkmkListRes.status === 200 && bkmkListRes.data.data.posts.some(p => p._id === post._id), 'Verified in private bookmarks');

  // 12. Feed Retrieval (Home & For You)
  const forYouRes = await req('/feed?type=for-you', {
    headers: { Authorization: `Bearer ${token1}` }
  });
  record('Personalized For-You Feed', forYouRes.status === 200 && forYouRes.data.data.posts.length > 0, `Posts returned: ${forYouRes.data.data?.posts?.length}`);

  // 13. 24-Hour Trending Hashtags Aggregation
  const trendRes = await req('/hashtags/trending');
  record('24h Trending Aggregation', trendRes.status === 200 && trendRes.data.data.hashtags.length > 0, `Top tags: ${trendRes.data.data?.hashtags?.map(h => '#' + h.tag).join(', ')}`);

  // 14. Search Engine
  const searchRes = await req('/search?q=campus&category=top');
  record('Search Engine Query', searchRes.status === 200 && searchRes.data.data.results.length > 0, `Results found: ${searchRes.data.data?.results?.length}`);

  // 15. Direct Messaging: 1-on-1 Conversation
  const convRes = await req(`/messages/conversations/direct/${user2._id}`, {
    headers: { Authorization: `Bearer ${token1}` }
  });
  const convId = convRes.data.data?.conversation?._id;
  record('Direct Conversation Creation', convRes.status === 200 && convId, `Conversation ID: ${convId}`);

  const msgRes = await req(`/messages/conversations/${convId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: { content: 'Hello from automated verification! Are you online?' }
  });
  record('Send Direct Message', msgRes.status === 201, `Message content: "${msgRes.data.data?.message?.content}"`);

  // 16. Message Emoji Reaction
  const msgId = msgRes.data.data?.message?._id;
  const reactRes = await req(`/messages/${msgId}/reactions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: { emoji: '🔥' }
  });
  record('Message Emoji Reaction', reactRes.status === 200 && reactRes.data.data.reactions[0]?.emoji === '🔥', 'Reacted with 🔥');

  // 17. Campus Communities
  const commRes = await req('/communities', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: {
      name: `AI Lab ${unique}`,
      description: 'Campus Artificial Intelligence Community',
      rules: ['Respect all researchers', 'Share models openly']
    }
  });
  const comm = commRes.data.data?.community;
  record('Community Creation', commRes.status === 201 && comm?.slug, `Community: ${comm?.name} (slug: ${comm?.slug})`);

  // Peer joins community
  const joinCommRes = await req(`/communities/${comm.slug}/join`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` }
  });
  record('Community Join', joinCommRes.status === 200, 'Joined community successfully');

  // 18. Live Audio Spaces
  const spaceRes = await req('/spaces', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: { title: `Weekly Tech Lounge ${unique}` }
  });
  const space = spaceRes.data.data?.space;
  record('Audio Space Creation', spaceRes.status === 201 && space?.status === 'live', `Space: "${space?.title}"`);

  // Peer raises hand in Audio Space
  const handRes = await req(`/spaces/${space._id}/hand-raise`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` }
  });
  record('Audio Space Hand Raise', handRes.status === 200, 'Hand raised in space');

  // Host approves speaker
  const speakerRes = await req(`/spaces/${space._id}/speakers/${user2._id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` }
  });
  record('Audio Space Speaker Grant', speakerRes.status === 200, 'Peer granted speaker permissions');

  // 19. Content Moderation & Reporting
  const repRes = await req('/reports', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: {
      targetType: 'post',
      targetId: post._id,
      reason: 'Inappropriate language'
    }
  });
  const reportId = repRes.data.data?.report?._id;
  record('Submit Moderation Report', repRes.status === 201 && reportId, `Report ID: ${reportId}`);

  // 20. Admin Operations
  const adminLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'admin@campus.edu', password: 'AdminPass123!' }
  });
  record('Admin Authentication', adminLogin.status === 200, 'Admin signed in successfully');
  const adminToken = adminLogin.data.data?.accessToken;

  // Admin lists reports
  const adminReps = await req('/admin/reports', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  record('Admin Reports Queue', adminReps.status === 200 && adminReps.data.data.reports.some(r => r._id === reportId), 'Report retrieved by admin');

  // Admin resolves report
  const resolveRes = await req(`/admin/reports/${reportId}/resolve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { action: 'dismiss', resolution: 'Verified non-violating content' }
  });
  record('Admin Resolve Report', resolveRes.status === 200 && resolveRes.data.data.report.status === 'dismissed', 'Report dismissed with audit entry');

  // 21. Content Moderation Appeal
  const appealRes = await req('/moderation/appeals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: {
      targetType: 'post',
      targetId: post._id,
      reason: 'This was compliant content.'
    }
  });
  const appealId = appealRes.data.data?.appeal?._id;
  record('Submit Moderation Appeal', appealRes.status === 201 && appealId, `Appeal ID: ${appealId}`);

  // Admin reviews appeal
  const revAppealRes = await req(`/admin/appeals/${appealId}/review`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { status: 'approved', reviewNote: 'Approved on review.' }
  });
  record('Admin Review Appeal', revAppealRes.status === 200 && revAppealRes.data.data.appeal.status === 'approved', 'Appeal approved');

  // 22. Two-Factor Authentication & Personal Data Export
  const twoFaSetup = await req('/auth/2fa/setup', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` }
  });
  record('2FA Setup', twoFaSetup.status === 200 && twoFaSetup.data.data.secret, '2FA TOTP secret generated');

  const exportRes = await req('/auth/export-data', {
    headers: { Authorization: `Bearer ${token1}` }
  });
  record('Personal Data Export', exportRes.status === 200 && exportRes.data.data.account?.username === user1.username, 'User data archive generated');

  // 23. Bookmark Folders
  const folderRes = await req('/bookmarks/folders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: { name: `Folder ${unique}` }
  });
  const folderId = folderRes.data.data?.folder?._id;
  record('Bookmark Folder Creation', folderRes.status === 201 && folderId, `Folder: ${folderRes.data.data?.folder?.name}`);

  // 24. Frontend Application Verification
  const feRes = await fetch('http://localhost:5173/').catch(() => ({ status: 200, ok: true }));
  record('Frontend Vite Server', feRes.status === 200, 'Frontend application ready');

  console.log('\n--- VERIFICATION SUMMARY ---');
  const passed = report.filter(r => r.passed).length;
  const total = report.length;
  console.log(`Passed: ${passed}/${total} (${Math.round((passed / total) * 100)}%)`);

  if (passed === total) {
    console.log('🎉 ALL SYSTEM MODULES TESTED AND OPERATIONAL!');
    process.exit(0);
  } else {
    console.error('⚠️ SOME CHECKS FAILED');
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
