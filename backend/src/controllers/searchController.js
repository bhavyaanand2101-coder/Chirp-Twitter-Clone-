import Post from '../models/Post.js';
import User from '../models/User.js';
import Community from '../models/Community.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const searchAll = asyncHandler(async (req, res) => {
  const rawQ = String(req.query.q || '').trim();
  const category = req.query.category || 'top'; // 'top', 'latest', 'people', 'media', 'hashtags', 'communities'
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  if (!rawQ) {
    return res.json({ success: true, data: { results: [], page, limit, hasMore: false } });
  }

  // Parse operators: from:username, min_likes:N
  let cleanQ = rawQ;
  let fromAuthorId = null;
  let minLikes = 0;

  const fromMatch = rawQ.match(/from:([a-zA-Z0-9_]+)/i);
  if (fromMatch) {
    cleanQ = cleanQ.replace(fromMatch[0], '').trim();
    const fromUser = await User.findOne({ username: fromMatch[1].toLowerCase() });
    if (fromUser) fromAuthorId = fromUser._id;
  }

  const likesMatch = rawQ.match(/min_likes:(\d+)/i);
  if (likesMatch) {
    cleanQ = cleanQ.replace(likesMatch[0], '').trim();
    minLikes = Number(likesMatch[1]);
  }

  const safeRegex = cleanQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  if (category === 'people') {
    const users = await User.find({
      $or: [
        { name: { $regex: safeRegex, $options: 'i' } },
        { username: { $regex: safeRegex, $options: 'i' } },
        { bio: { $regex: safeRegex, $options: 'i' } }
      ],
      isActive: true
    })
      .sort({ followersCount: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name username avatar bio isVerified followersCount');

    return res.json({ success: true, data: { results: users, category, page, limit } });
  }

  if (category === 'communities') {
    const communities = await Community.find({
      $or: [
        { name: { $regex: safeRegex, $options: 'i' } },
        { description: { $regex: safeRegex, $options: 'i' } },
        { slug: { $regex: safeRegex, $options: 'i' } }
      ]
    })
      .sort({ memberCount: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('creator', 'name username avatar');

    return res.json({ success: true, data: { results: communities, category, page, limit } });
  }

  if (category === 'hashtags') {
    const tagQuery = cleanQ.replace(/^#/, '').toLowerCase();
    const tags = await Post.aggregate([
      { $match: { hashtags: { $regex: tagQuery, $options: 'i' }, isRemoved: false } },
      { $unwind: '$hashtags' },
      { $match: { hashtags: { $regex: tagQuery, $options: 'i' } } },
      { $group: { _id: '$hashtags', postCount: { $sum: 1 } } },
      { $sort: { postCount: -1 } },
      { $limit: limit },
      { $project: { _id: 0, tag: '$_id', postCount: 1 } }
    ]);

    return res.json({ success: true, data: { results: tags, category, page, limit } });
  }

  // Post search query construction
  const query = { isRemoved: false };
  if (fromAuthorId) query.author = fromAuthorId;
  if (minLikes > 0) {
    query[`likes.${minLikes - 1}`] = { $exists: true };
  }

  if (cleanQ) {
    if (cleanQ.startsWith('#')) {
      query.hashtags = cleanQ.slice(1).toLowerCase();
    } else {
      query.$or = [
        { content: { $regex: safeRegex, $options: 'i' } },
        { hashtags: cleanQ.toLowerCase() }
      ];
    }
  }

  if (category === 'media') {
    query['media.0'] = { $exists: true };
  }

  const sort = category === 'top' ? { likes: -1, createdAt: -1 } : { createdAt: -1 };

  const posts = await Post.find(query)
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified')
    .populate({ path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } })
    .populate('poll');

  res.json({
    success: true,
    data: {
      results: posts,
      category,
      page,
      limit,
      hasMore: posts.length === limit
    }
  });
});
