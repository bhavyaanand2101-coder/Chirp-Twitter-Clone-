import User from '../models/User.js';
import Post from '../models/Post.js';
import Reply from '../models/Reply.js';
import Follow from '../models/Follow.js';
import FollowRequest from '../models/FollowRequest.js';
import Block from '../models/Block.js';
import Mute from '../models/Mute.js';
import Notification from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendRealtimeNotification } from '../sockets/socketServer.js';

export const profile = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    username: req.params.username.toLowerCase(),
    isActive: true
  })
    .select('name username bio avatar banner location website dateOfBirth isVerified privateAccount followersCount followingCount createdAt pinnedPost')
    .populate({
      path: 'pinnedPost',
      populate: { path: 'author', select: 'name username avatar isVerified' }
    });

  if (!user) throw new ApiError(404, 'User not found');

  const own = String(req.user?._id) === String(user._id);
  let isFollowing = false;
  let isBlocked = false;
  let isMuted = false;
  let followRequestPending = false;

  if (req.user && !own) {
    const [followRel, blockRel, muteRel, reqRel] = await Promise.all([
      Follow.exists({ follower: req.user._id, following: user._id }),
      Block.exists({ blocker: req.user._id, blocked: user._id }),
      Mute.exists({ muter: req.user._id, muted: user._id }),
      FollowRequest.exists({ requester: req.user._id, target: user._id, status: 'pending' })
    ]);
    isFollowing = !!followRel;
    isBlocked = !!blockRel;
    isMuted = !!muteRel;
    followRequestPending = !!reqRel;
  }

  const posts = await Post.countDocuments({ author: user._id, isRemoved: false });

  // Calculate total likes received
  const likeAggregation = await Post.aggregate([
    { $match: { author: user._id, isRemoved: false } },
    { $project: { likeCount: { $size: { $ifNull: ['$likes', []] } } } },
    { $group: { _id: null, totalLikes: { $sum: '$likeCount' } } }
  ]);
  const totalLikes = likeAggregation[0]?.totalLikes || 0;

  res.json({
    success: true,
    data: {
      user,
      postsCount: posts,
      totalLikesReceived: totalLikes,
      isFollowing,
      isBlocked,
      isMuted,
      followRequestPending
    }
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const allowed = {};
  for (const key of ['name', 'bio', 'avatar', 'banner', 'location', 'website', 'privateAccount']) {
    if (req.body[key] !== undefined) allowed[key] = req.body[key];
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: allowed },
    { new: true, runValidators: true }
  ).select('name username email bio avatar banner location website isVerified privateAccount followersCount followingCount role');

  res.json({ success: true, message: 'Profile updated', data: { user } });
});

export const userPosts = asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase(), isActive: true });
  if (!user) throw new ApiError(404, 'User not found');

  // Privacy check
  if (user.privateAccount && (!req.user || (String(req.user._id) !== String(user._id) && !(await Follow.exists({ follower: req.user._id, following: user._id }))))) {
    return res.json({ success: true, data: { posts: [], isPrivateLocked: true } });
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const posts = await Post.find({ author: user._id, isRemoved: false })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified')
    .populate({ path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } })
    .populate('poll');

  res.json({ success: true, data: { posts, page, limit } });
});

export const userReplies = asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase(), isActive: true });
  if (!user) throw new ApiError(404, 'User not found');

  if (user.privateAccount && (!req.user || (String(req.user._id) !== String(user._id) && !(await Follow.exists({ follower: req.user._id, following: user._id }))))) {
    return res.json({ success: true, data: { replies: [], isPrivateLocked: true } });
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const replies = await Reply.find({ author: user._id })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified')
    .populate({
      path: 'post',
      populate: { path: 'author', select: 'name username avatar isVerified' }
    });

  res.json({ success: true, data: { replies, page, limit } });
});

export const userMedia = asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase(), isActive: true });
  if (!user) throw new ApiError(404, 'User not found');

  if (user.privateAccount && (!req.user || (String(req.user._id) !== String(user._id) && !(await Follow.exists({ follower: req.user._id, following: user._id }))))) {
    return res.json({ success: true, data: { posts: [], isPrivateLocked: true } });
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const posts = await Post.find({
    author: user._id,
    'media.0': { $exists: true },
    isRemoved: false
  })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified');

  res.json({ success: true, data: { posts, page, limit } });
});

export const userLikes = asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase(), isActive: true });
  if (!user) throw new ApiError(404, 'User not found');

  if (user.privateAccount && (!req.user || (String(req.user._id) !== String(user._id) && !(await Follow.exists({ follower: req.user._id, following: user._id }))))) {
    return res.json({ success: true, data: { posts: [], isPrivateLocked: true } });
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const posts = await Post.find({ likes: user._id, isRemoved: false })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified');

  res.json({ success: true, data: { posts, page, limit } });
});

export const listConnections = asyncHandler(async (req, res) => {
  const target = await User.findOne({ username: req.params.username.toLowerCase() }).select('_id');
  if (!target) throw new ApiError(404, 'User not found');

  const field = req.path.endsWith('followers') ? 'follower' : 'following';
  const query = field === 'follower' ? { following: target._id } : { follower: target._id };

  const rows = await Follow.find(query)
    .sort({ createdAt: -1 })
    .limit(Math.min(100, Number(req.query.limit) || 50))
    .populate(field, 'name username avatar bio isVerified');

  res.json({ success: true, data: { users: rows.map(r => r[field]).filter(Boolean) } });
});

export const getSuggestions = asyncHandler(async (req, res) => {
  const following = await Follow.find({ follower: req.user._id }).distinct('following');
  following.push(req.user._id);

  const suggestions = await User.find({
    _id: { $nin: following },
    isActive: true
  })
    .sort({ followersCount: -1, createdAt: -1 })
    .limit(5)
    .select('name username avatar bio isVerified followersCount');

  res.json({ success: true, data: { suggestions } });
});

export const mutualFollowers = asyncHandler(async (req, res) => {
  const target = await User.findOne({ username: req.params.username.toLowerCase() }).select('_id');
  if (!target) throw new ApiError(404, 'User not found');

  const [myFollowers, targetFollowers] = await Promise.all([
    Follow.find({ following: req.user._id }).distinct('follower'),
    Follow.find({ following: target._id }).distinct('follower')
  ]);

  const myFollowerSet = new Set(myFollowers.map(String));
  const mutualIds = targetFollowers.filter(id => myFollowerSet.has(String(id)));

  const users = await User.find({ _id: { $in: mutualIds } })
    .select('name username avatar bio isVerified')
    .limit(20);

  res.json({ success: true, data: { users } });
});

export const removeFollower = asyncHandler(async (req, res) => {
  const followerId = req.params.id;
  const rel = await Follow.findOneAndDelete({ follower: followerId, following: req.user._id });
  if (!rel) throw new ApiError(404, 'Follow relationship not found');

  await Promise.all([
    User.updateOne({ _id: followerId }, { $inc: { followingCount: -1 } }),
    User.updateOne({ _id: req.user._id }, { $inc: { followersCount: -1 } })
  ]);

  res.json({ success: true, message: 'Follower removed' });
});

export const blockUser = asyncHandler(async (req, res) => {
  if (String(req.user._id) === req.params.id) throw new ApiError(400, 'You cannot block yourself');
  await Block.create({ blocker: req.user._id, blocked: req.params.id });

  // Remove follow in both directions
  await Promise.all([
    Follow.findOneAndDelete({ follower: req.user._id, following: req.params.id }),
    Follow.findOneAndDelete({ follower: req.params.id, following: req.user._id })
  ]);

  res.json({ success: true, message: 'User blocked' });
});

export const unblockUser = asyncHandler(async (req, res) => {
  await Block.findOneAndDelete({ blocker: req.user._id, blocked: req.params.id });
  res.json({ success: true, message: 'User unblocked' });
});

export const listBlocked = asyncHandler(async (req, res) => {
  const blocks = await Block.find({ blocker: req.user._id })
    .populate('blocked', 'name username avatar bio')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: { blockedUsers: blocks.map(b => b.blocked).filter(Boolean) } });
});

export const muteUser = asyncHandler(async (req, res) => {
  if (String(req.user._id) === req.params.id) throw new ApiError(400, 'You cannot mute yourself');
  await Mute.create({ muter: req.user._id, muted: req.params.id });
  res.json({ success: true, message: 'User muted' });
});

export const unmuteUser = asyncHandler(async (req, res) => {
  await Mute.findOneAndDelete({ muter: req.user._id, muted: req.params.id });
  res.json({ success: true, message: 'User unmuted' });
});

export const listMuted = asyncHandler(async (req, res) => {
  const mutes = await Mute.find({ muter: req.user._id })
    .populate('muted', 'name username avatar bio')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: { mutedUsers: mutes.map(m => m.muted).filter(Boolean) } });
});

export const getFollowRequests = asyncHandler(async (req, res) => {
  const requests = await FollowRequest.find({ target: req.user._id, status: 'pending' })
    .sort({ createdAt: -1 })
    .populate('requester', 'name username avatar bio isVerified');
  res.json({ success: true, data: { requests } });
});

export const acceptFollowRequest = asyncHandler(async (req, res) => {
  const followReq = await FollowRequest.findOneAndUpdate(
    { _id: req.params.id, target: req.user._id, status: 'pending' },
    { status: 'accepted' },
    { new: true }
  );
  if (!followReq) throw new ApiError(404, 'Follow request not found');

  await Follow.create({ follower: followReq.requester, following: req.user._id });
  await Promise.all([
    User.updateOne({ _id: followReq.requester }, { $inc: { followingCount: 1 } }),
    User.updateOne({ _id: req.user._id }, { $inc: { followersCount: 1 } })
  ]);

  res.json({ success: true, message: 'Follow request accepted' });
});

export const rejectFollowRequest = asyncHandler(async (req, res) => {
  const followReq = await FollowRequest.findOneAndUpdate(
    { _id: req.params.id, target: req.user._id, status: 'pending' },
    { status: 'rejected' },
    { new: true }
  );
  if (!followReq) throw new ApiError(404, 'Follow request not found');
  res.json({ success: true, message: 'Follow request rejected' });
});
