import User from '../models/User.js';
import Follow from '../models/Follow.js';
import Post from '../models/Post.js';
import Reply from '../models/Reply.js';
import AdminAuditLog from '../models/AdminAuditLog.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getTrending } from '../services/trendingService.js';

export const follow = asyncHandler(async (req, res) => {
  if (String(req.user._id) === req.params.id) throw new ApiError(400, 'You cannot follow yourself');
  const target = await User.findOne({ _id: req.params.id, isActive: true });
  if (!target) throw new ApiError(404, 'User not found');
  try {
    await Follow.create({ follower: req.user._id, following: target._id });
    await Promise.all([
      User.updateOne({ _id: req.user._id }, { $inc: { followingCount: 1 } }),
      User.updateOne({ _id: target._id }, { $inc: { followersCount: 1 } })
    ]);
  } catch (e) {
    if (e.code === 11000) throw new ApiError(409, 'Already following this user');
    throw e;
  }
  res.status(201).json({ success: true, message: 'Now following user' });
});

export const unfollow = asyncHandler(async (req, res) => {
  const rel = await Follow.findOneAndDelete({ follower: req.user._id, following: req.params.id });
  if (!rel) throw new ApiError(404, 'Follow relationship not found');
  await Promise.all([
    User.updateOne({ _id: req.user._id }, { $inc: { followingCount: -1 } }),
    User.updateOne({ _id: req.params.id }, { $inc: { followersCount: -1 } })
  ]);
  res.status(204).end();
});

export const reply = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ _id: req.params.id, isRemoved: false });
  if (!post) throw new ApiError(404, 'Post not found');
  const content = req.body.content?.trim();
  if (!content || content.length > 280) throw new ApiError(422, 'Reply must contain 1–280 characters');
  const item = await Reply.create({ post: post._id, author: req.user._id, content });
  post.replies.addToSet(item._id);
  await post.save();
  await item.populate('author', 'name username avatar');
  res.status(201).json({ success: true, data: { reply: item } });
});

export const editReply = asyncHandler(async (req, res) => {
  const item = await Reply.findOneAndUpdate(
    { _id: req.params.id, author: req.user._id },
    { $set: { content: req.body.content?.trim() } },
    { new: true, runValidators: true }
  );
  if (!item) throw new ApiError(404, 'Reply not found');
  res.json({ success: true, data: { reply: item } });
});

export const deleteReply = asyncHandler(async (req, res) => {
  const item = await Reply.findOneAndDelete({ _id: req.params.id, author: req.user._id });
  if (!item) throw new ApiError(404, 'Reply not found');
  await Post.updateOne({ _id: item.post }, { $pull: { replies: item._id } });
  res.status(204).end();
});

export const hashtagPosts = asyncHandler(async (req, res) => {
  const tag = req.params.tag.replace(/^#/, '').toLowerCase();
  const page = Math.max(1, Number(req.query.page) || 1),
    limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const posts = await Post.find({ hashtags: tag, isRemoved: false })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar');
  res.json({ success: true, data: { tag, posts, page, limit, hasMore: posts.length === limit } });
});

export const hashtagSearch = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '')
    .replace(/^#/, '')
    .toLowerCase()
    .slice(0, 50)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const data = await Post.aggregate([
    { $match: { hashtags: { $regex: `^${q}` }, isRemoved: false } },
    { $unwind: '$hashtags' },
    { $match: { hashtags: { $regex: `^${q}` } } },
    { $group: { _id: '$hashtags', count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 10 },
    { $project: { _id: 0, tag: '$_id', count: 1 } }
  ]);
  res.json({ success: true, data: { hashtags: data } });
});

export const trending = asyncHandler(async (_req, res) =>
  res.json({ success: true, data: { hashtags: await getTrending() } })
);

export const adminDashboard = asyncHandler(async (_req, res) => {
  const past24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [
    totalUsers,
    totalPosts,
    totalReplies,
    activeUsers,
    newUsers,
    likesAggregation
  ] = await Promise.all([
    User.countDocuments(),
    Post.countDocuments({ isRemoved: false }),
    Reply.countDocuments(),
    User.countDocuments({ isActive: true }),
    User.countDocuments({ createdAt: { $gte: past24h } }),
    Post.aggregate([
      { $match: { isRemoved: false } },
      { $project: { count: { $size: { $ifNull: ['$likes', []] } } } },
      { $group: { _id: null, total: { $sum: '$count' } } }
    ])
  ]);

  const totalLikes = likesAggregation[0]?.total || 0;

  res.json({
    success: true,
    data: {
      // Modern enriched metrics
      totalUsers,
      totalPosts,
      totalReplies,
      totalLikes,
      activeUsers,
      newUsers,
      // Backward-compatible keys
      users: totalUsers,
      posts: totalPosts,
      replies: totalReplies
    }
  });
});

export const adminUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1),
    limit = Math.min(100, Number(req.query.limit) || 25);
  const [users, total] = await Promise.all([
    User.find()
      .select('name username email role isActive createdAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments()
  ]);
  res.json({ success: true, data: { users, total, page, limit } });
});

export const setUserStatus = asyncHandler(async (req, res) => {
  const active = !!req.body.isActive;
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { isActive: active, refreshTokenHash: null } },
    { new: true }
  ).select('name username isActive');
  if (!user) throw new ApiError(404, 'User not found');
  await AdminAuditLog.create({
    admin: req.user._id,
    action: active ? 'user.activate' : 'user.deactivate',
    targetType: 'User',
    targetId: user._id
  });
  res.json({ success: true, data: { user } });
});

export const adminDeletePost = asyncHandler(async (req, res) => {
  const post = await Post.findByIdAndUpdate(req.params.id, { $set: { isRemoved: true } }, { new: true });
  if (!post) throw new ApiError(404, 'Post not found');
  await AdminAuditLog.create({
    admin: req.user._id,
    action: 'post.moderate_delete',
    targetType: 'Post',
    targetId: post._id,
    metadata: { author: String(post.author) }
  });
  res.status(204).end();
});

export const auditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1),
    limit = Math.min(100, Number(req.query.limit) || 25);
  const logs = await AdminAuditLog.find()
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('admin', 'name username');
  res.json({ success: true, data: { logs, page, limit } });
});
