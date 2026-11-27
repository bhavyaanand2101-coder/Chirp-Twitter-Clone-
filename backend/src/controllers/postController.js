import mongoose from 'mongoose';
import Post from '../models/Post.js';
import Reply from '../models/Reply.js';
import Follow from '../models/Follow.js';
import User from '../models/User.js';
import Repost from '../models/Repost.js';
import Bookmark from '../models/Bookmark.js';
import BookmarkFolder from '../models/BookmarkFolder.js';
import Poll from '../models/Poll.js';
import PollVote from '../models/PollVote.js';
import Block from '../models/Block.js';
import Notification from '../models/Notification.js';
import { extractHashtags } from '../utils/hashtagUtils.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { broadcastNewPost, sendRealtimeNotification } from '../sockets/socketServer.js';

const pageArgs = (q) => ({
  page: Math.max(1, Number(q.page) || 1),
  limit: Math.min(50, Math.max(1, Number(q.limit) || 20))
});

function extractMentions(text = '') {
  const matches = text.match(/@([a-zA-Z0-9_]{3,24})/g);
  if (!matches) return [];
  return [...new Set(matches.map(m => m.slice(1).toLowerCase()))];
}

export const createPost = asyncHandler(async (req, res) => {
  const content = req.body.content?.trim() || '';
  const media = Array.isArray(req.body.media) ? req.body.media.slice(0, 4) : [];
  const pollData = req.body.poll;

  if (!content && media.length === 0 && !pollData) {
    throw new ApiError(422, 'Post must contain text, media, or a poll');
  }
  if (content.length > 280) {
    throw new ApiError(422, 'Post cannot exceed 280 characters');
  }

  let pollId = null;
  if (pollData && Array.isArray(pollData.options) && pollData.options.length >= 2) {
    const validOptions = pollData.options
      .map(o => (typeof o === 'string' ? o.trim() : o.text?.trim()))
      .filter(Boolean)
      .slice(0, 4);
    if (validOptions.length >= 2) {
      const hours = Math.max(1, Math.min(168, Number(pollData.durationHours) || 24));
      const poll = await Poll.create({
        post: new mongoose.Types.ObjectId(),
        options: validOptions.map(text => ({ text, votesCount: 0 })),
        expiresAt: new Date(Date.now() + hours * 3600000)
      });
      pollId = poll._id;
    }
  }

  const hashtags = extractHashtags(content);
  const mentions = extractMentions(content);

  const post = await Post.create({
    author: req.user._id,
    content,
    media,
    hashtags,
    mentions,
    parentPost: req.body.parentPost || null,
    quotePost: req.body.quotePost || null,
    community: req.body.community || null,
    poll: pollId
  });

  if (pollId) {
    await Poll.findByIdAndUpdate(pollId, { post: post._id });
  }

  if (req.body.quotePost) {
    await Post.findByIdAndUpdate(req.body.quotePost, { $inc: { quoteCount: 1 } });
    const target = await Post.findById(req.body.quotePost).select('author');
    if (target && String(target.author) !== String(req.user._id)) {
      const notif = await Notification.create({
        recipient: target.author,
        sender: req.user._id,
        type: 'quote',
        post: post._id
      });
      await notif.populate('sender', 'name username avatar');
      sendRealtimeNotification(target.author, notif);
    }
  }

  // Mention notifications
  if (mentions.length > 0) {
    const mentionedUsers = await User.find({ username: { $in: mentions }, isActive: true }).select('_id');
    for (const u of mentionedUsers) {
      if (String(u._id) !== String(req.user._id)) {
        const notif = await Notification.create({
          recipient: u._id,
          sender: req.user._id,
          type: 'mention',
          post: post._id
        });
        await notif.populate('sender', 'name username avatar');
        sendRealtimeNotification(u._id, notif);
      }
    }
  }

  await post.populate('author', 'name username avatar isVerified');
  if (post.quotePost) {
    await post.populate({
      path: 'quotePost',
      populate: { path: 'author', select: 'name username avatar isVerified' }
    });
  }
  if (post.poll) {
    await post.populate('poll');
  }

  broadcastNewPost(post);
  res.status(201).json({ success: true, message: 'Post created', data: { post } });
});

export const getPost = asyncHandler(async (req, res) => {
  const post = await Post.findOneAndUpdate(
    { _id: req.params.id, isRemoved: false },
    { $inc: { viewsCount: 1 } },
    { new: true }
  )
    .populate('author', 'name username avatar isVerified')
    .populate({
      path: 'quotePost',
      populate: { path: 'author', select: 'name username avatar isVerified' }
    })
    .populate('poll');

  if (!post) throw new ApiError(404, 'Post not found');

  let userVote = null;
  let isBookmarked = false;
  let isReposted = false;

  if (req.user) {
    if (post.poll) {
      const vote = await PollVote.findOne({ poll: post.poll._id, user: req.user._id });
      if (vote) userVote = vote.optionIndex;
    }
    isBookmarked = !!(await Bookmark.exists({ user: req.user._id, post: post._id }));
    isReposted = !!(await Repost.exists({ user: req.user._id, post: post._id }));
  }

  res.json({
    success: true,
    data: {
      post,
      userVote,
      isBookmarked,
      isReposted
    }
  });
});

export const getThread = asyncHandler(async (req, res) => {
  const current = await Post.findOne({ _id: req.params.id, isRemoved: false })
    .populate('author', 'name username avatar isVerified')
    .populate('poll');
  if (!current) throw new ApiError(404, 'Post not found');

  const ancestors = [];
  let parentId = current.parentPost;
  while (parentId && ancestors.length < 10) {
    const parent = await Post.findOne({ _id: parentId, isRemoved: false })
      .populate('author', 'name username avatar isVerified')
      .populate('poll');
    if (!parent) break;
    ancestors.unshift(parent);
    parentId = parent.parentPost;
  }

  const threadReplies = await Post.find({ parentPost: current._id, isRemoved: false })
    .sort({ createdAt: 1 })
    .limit(20)
    .populate('author', 'name username avatar isVerified')
    .populate('poll');

  res.json({
    success: true,
    data: {
      ancestors,
      current,
      replies: threadReplies
    }
  });
});

export const editPost = asyncHandler(async (req, res) => {
  const content = req.body.content?.trim();
  if (!content || content.length > 280) {
    throw new ApiError(422, 'Post must contain 1–280 characters');
  }
  const post = await Post.findOneAndUpdate(
    { _id: req.params.id, author: req.user._id, isRemoved: false },
    { $set: { content, hashtags: extractHashtags(content), mentions: extractMentions(content) } },
    { new: true, runValidators: true }
  ).populate('author', 'name username avatar isVerified');

  if (!post) throw new ApiError(404, 'Post not found');
  res.json({ success: true, message: 'Post updated', data: { post } });
});

export const deletePost = asyncHandler(async (req, res) => {
  const post = await Post.findOneAndDelete({ _id: req.params.id, author: req.user._id });
  if (!post) throw new ApiError(404, 'Post not found');
  await Promise.all([
    Reply.deleteMany({ post: post._id }),
    Repost.deleteMany({ post: post._id }),
    Bookmark.deleteMany({ post: post._id }),
    Poll.deleteMany({ post: post._id }),
    Notification.deleteMany({ post: post._id })
  ]);
  res.status(204).end();
});

export const likePost = asyncHandler(async (req, res) => {
  const post = await Post.findOneAndUpdate(
    { _id: req.params.id, isRemoved: false },
    { $addToSet: { likes: req.user._id } },
    { new: true }
  ).select('likes author');
  if (!post) throw new ApiError(404, 'Post not found');

  if (String(post.author) !== String(req.user._id)) {
    const notif = await Notification.create({
      recipient: post.author,
      sender: req.user._id,
      type: 'like',
      post: post._id
    });
    await notif.populate('sender', 'name username avatar');
    sendRealtimeNotification(post.author, notif);
  }

  res.json({ success: true, data: { liked: true, likeCount: post.likes.length } });
});

export const unlikePost = asyncHandler(async (req, res) => {
  const post = await Post.findOneAndUpdate(
    { _id: req.params.id, isRemoved: false },
    { $pull: { likes: req.user._id } },
    { new: true }
  ).select('likes');
  if (!post) throw new ApiError(404, 'Post not found');
  res.json({ success: true, data: { liked: false, likeCount: post.likes.length } });
});

export const repostPost = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ _id: req.params.id, isRemoved: false });
  if (!post) throw new ApiError(404, 'Post not found');

  try {
    await Repost.create({ user: req.user._id, post: post._id });
    post.repostCount = (post.repostCount || 0) + 1;
    await post.save();

    if (String(post.author) !== String(req.user._id)) {
      const notif = await Notification.create({
        recipient: post.author,
        sender: req.user._id,
        type: 'repost',
        post: post._id
      });
      await notif.populate('sender', 'name username avatar');
      sendRealtimeNotification(post.author, notif);
    }
  } catch (e) {
    if (e.code === 11000) {
      throw new ApiError(409, 'Already reposted');
    }
    throw e;
  }

  res.status(201).json({ success: true, message: 'Reposted', data: { reposted: true, repostCount: post.repostCount } });
});

export const undoRepost = asyncHandler(async (req, res) => {
  const deleted = await Repost.findOneAndDelete({ user: req.user._id, post: req.params.id });
  if (!deleted) throw new ApiError(404, 'Repost not found');

  const post = await Post.findByIdAndUpdate(
    req.params.id,
    { $inc: { repostCount: -1 } },
    { new: true }
  ).select('repostCount');

  res.json({ success: true, data: { reposted: false, repostCount: Math.max(0, post?.repostCount || 0) } });
});

export const bookmarkPost = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ _id: req.params.id, isRemoved: false });
  if (!post) throw new ApiError(404, 'Post not found');

  try {
    await Bookmark.create({
      user: req.user._id,
      post: post._id,
      folder: req.body.folderId || null
    });
  } catch (e) {
    if (e.code === 11000) {
      return res.json({ success: true, message: 'Already bookmarked', data: { bookmarked: true } });
    }
    throw e;
  }

  res.status(201).json({ success: true, message: 'Added to bookmarks', data: { bookmarked: true } });
});

export const removeBookmark = asyncHandler(async (req, res) => {
  await Bookmark.findOneAndDelete({ user: req.user._id, post: req.params.id });
  res.json({ success: true, data: { bookmarked: false } });
});

export const listBookmarks = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  const query = { user: req.user._id };
  if (req.query.folderId) {
    query.folder = req.query.folderId;
  }

  const bookmarks = await Bookmark.find(query)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate({
      path: 'post',
      populate: [
        { path: 'author', select: 'name username avatar isVerified' },
        { path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } },
        { path: 'poll' }
      ]
    });

  const posts = bookmarks.map(b => b.post).filter(p => p && !p.isRemoved);
  res.json({ success: true, data: { posts, page, limit, hasMore: bookmarks.length === limit } });
});

export const listBookmarkFolders = asyncHandler(async (req, res) => {
  const folders = await BookmarkFolder.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: { folders } });
});

export const createBookmarkFolder = asyncHandler(async (req, res) => {
  const name = req.body.name?.trim();
  if (!name) throw new ApiError(422, 'Folder name is required');
  try {
    const folder = await BookmarkFolder.create({ user: req.user._id, name });
    res.status(201).json({ success: true, message: 'Bookmark folder created', data: { folder } });
  } catch (e) {
    if (e.code === 11000) throw new ApiError(409, 'A folder with this name already exists');
    throw e;
  }
});

export const updateBookmarkFolder = asyncHandler(async (req, res) => {
  const name = req.body.name?.trim();
  if (!name) throw new ApiError(422, 'Folder name is required');
  const folder = await BookmarkFolder.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { name } },
    { new: true }
  );
  if (!folder) throw new ApiError(404, 'Folder not found');
  res.json({ success: true, message: 'Folder updated', data: { folder } });
});

export const deleteBookmarkFolder = asyncHandler(async (req, res) => {
  const folder = await BookmarkFolder.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!folder) throw new ApiError(404, 'Folder not found');
  await Bookmark.updateMany({ user: req.user._id, folder: folder._id }, { $set: { folder: null } });
  res.status(204).end();
});

export const moveBookmark = asyncHandler(async (req, res) => {
  const bookmark = await Bookmark.findOneAndUpdate(
    { post: req.params.id, user: req.user._id },
    { $set: { folder: req.body.folderId || null } },
    { new: true }
  );
  if (!bookmark) throw new ApiError(404, 'Bookmark not found');
  res.json({ success: true, message: 'Bookmark moved', data: { bookmark } });
});

export const votePoll = asyncHandler(async (req, res) => {
  const poll = await Poll.findById(req.params.pollId);
  if (!poll) throw new ApiError(404, 'Poll not found');
  if (new Date() > new Date(poll.expiresAt)) throw new ApiError(400, 'Poll has ended');

  const optionIndex = Number(req.body.optionIndex);
  if (isNaN(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
    throw new ApiError(422, 'Invalid poll option index');
  }

  try {
    await PollVote.create({ poll: poll._id, user: req.user._id, optionIndex });
    poll.options[optionIndex].votesCount += 1;
    poll.totalVotes += 1;
    await poll.save();
  } catch (e) {
    if (e.code === 11000) throw new ApiError(409, 'You have already voted in this poll');
    throw e;
  }

  res.json({ success: true, data: { poll, userVote: optionIndex } });
});

export const pinPost = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ _id: req.params.id, author: req.user._id });
  if (!post) throw new ApiError(404, 'Post not found');

  await Promise.all([
    Post.updateMany({ author: req.user._id }, { pinned: false }),
    Post.findByIdAndUpdate(post._id, { pinned: true }),
    User.findByIdAndUpdate(req.user._id, { pinnedPost: post._id })
  ]);

  res.json({ success: true, message: 'Post pinned to profile' });
});

export const unpinPost = asyncHandler(async (req, res) => {
  await Promise.all([
    Post.updateMany({ author: req.user._id, pinned: true }, { pinned: false }),
    User.findByIdAndUpdate(req.user._id, { pinnedPost: null })
  ]);
  res.json({ success: true, message: 'Post unpinned' });
});

export const getPostAnalytics = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ _id: req.params.id, isRemoved: false })
    .select('viewsCount likes replies repostCount quoteCount createdAt author');
  if (!post) throw new ApiError(404, 'Post not found');

  res.json({
    success: true,
    data: {
      impressions: post.viewsCount || 0,
      likes: post.likes?.length || 0,
      replies: post.replies?.length || 0,
      reposts: post.repostCount || 0,
      quotes: post.quoteCount || 0,
      totalEngagements: (post.likes?.length || 0) + (post.replies?.length || 0) + (post.repostCount || 0) + (post.quoteCount || 0)
    }
  });
});

export const feed = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  const type = req.query.type || 'home';

  const blocks = await Block.find({
    $or: [{ blocker: req.user._id }, { blocked: req.user._id }]
  }).select('blocker blocked');
  const blockedIds = blocks.map(b => (String(b.blocker) === String(req.user._id) ? b.blocked : b.blocker));

  if (type === 'for-you') {
    const following = await Follow.find({ follower: req.user._id }).distinct('following');
    const followingSet = new Set(following.map(String));

    // Twitter Recommendation System Architecture:
    // Candidate Retrieval -> Scoring & Ranking -> Filtering -> Pagination
    const candidates = await Post.find({
      author: { $nin: blockedIds },
      isRemoved: false,
      community: null
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('author', 'name username avatar isVerified')
      .populate({ path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } })
      .populate('poll')
      .lean();

    const now = Date.now();
    const scored = candidates.map((p) => {
      const ageHours = Math.max(0.1, (now - new Date(p.createdAt).getTime()) / 3600000);
      const likesCount = p.likes?.length || 0;
      const repostsCount = p.repostCount || 0;
      const quotesCount = p.quoteCount || 0;
      const repliesCount = p.replyCount || (p.replies?.length || 0);

      // Unified User Actions: Weighted engagement signals
      const engagementScore = (likesCount * 1.0) + (repostsCount * 2.0) + (quotesCount * 2.0) + (repliesCount * 1.5);

      // RealGraph social network affinity (boost if author is followed)
      const isFollowed = followingSet.has(String(p.author?._id));
      const networkAffinityBoost = isFollowed ? 25 : 0;

      // Tweepcred / Authority boost (verified creators)
      const authorityBoost = p.author?.isVerified ? 10 : 0;

      // Heavy gravity decay over time: (Signals + Affinity) / (Age + 2)^1.5
      const totalScore = (engagementScore + networkAffinityBoost + authorityBoost + 1) / Math.pow(ageHours + 2, 1.5);

      return { post: p, score: totalScore };
    });

    // Rank descending by algorithmic score
    scored.sort((a, b) => b.score - a.score);

    const startIndex = (page - 1) * limit;
    const paginated = scored.slice(startIndex, startIndex + limit).map((s) => s.post);

    return res.json({
      success: true,
      data: {
        posts: paginated,
        page,
        limit,
        hasMore: startIndex + limit < scored.length
      }
    });
  }

  const following = await Follow.find({ follower: req.user._id }).distinct('following');
  following.push(req.user._id);

  const posts = await Post.find({
    author: { $in: following, $nin: blockedIds },
    isRemoved: false,
    community: null
  })
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified')
    .populate({ path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } })
    .populate('poll')
    .lean();

  res.json({ success: true, data: { posts, page, limit, hasMore: posts.length === limit } });
});

export const explore = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  let blockedIds = [];
  if (req.user) {
    const blocks = await Block.find({
      $or: [{ blocker: req.user._id }, { blocked: req.user._id }]
    }).select('blocker blocked');
    blockedIds = blocks.map(b => (String(b.blocker) === String(req.user._id) ? b.blocked : b.blocker));
  }

  const posts = await Post.find({
    author: { $nin: blockedIds },
    isRemoved: false,
    community: null
  })
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified')
    .populate({ path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } })
    .populate('poll')
    .lean();

  res.json({ success: true, data: { posts, page, limit, hasMore: posts.length === limit } });
});

export const postReplies = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  if (!(await Post.exists({ _id: req.params.id, isRemoved: false }))) {
    throw new ApiError(404, 'Post not found');
  }
  const replies = await Reply.find({ post: req.params.id })
    .sort({ createdAt: 1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified');
  res.json({ success: true, data: { replies, page, limit } });
});
