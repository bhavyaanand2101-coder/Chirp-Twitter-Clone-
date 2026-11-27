import Community from '../models/Community.js';
import CommunityMember from '../models/CommunityMember.js';
import Post from '../models/Post.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listCommunities = asyncHandler(async (req, res) => {
  const communities = await Community.find()
    .sort({ memberCount: -1, createdAt: -1 })
    .limit(20)
    .populate('creator', 'name username avatar');
  res.json({ success: true, data: { communities } });
});

export const createCommunity = asyncHandler(async (req, res) => {
  const { name, description, rules, isPrivate } = req.body;
  if (!name || name.trim().length < 2) throw new ApiError(422, 'Community name required');

  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const existing = await Community.findOne({ slug });
  if (existing) throw new ApiError(409, 'A community with a similar name already exists');

  const community = await Community.create({
    name: name.trim().slice(0, 60),
    slug,
    description: (description || '').trim().slice(0, 300),
    rules: Array.isArray(rules) ? rules.slice(0, 5) : [],
    isPrivate: !!isPrivate,
    creator: req.user._id,
    moderators: [req.user._id],
    memberCount: 1
  });

  await CommunityMember.create({
    community: community._id,
    user: req.user._id,
    role: 'admin',
    status: 'active'
  });

  res.status(201).json({ success: true, message: 'Community created', data: { community } });
});

export const getCommunity = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() })
    .populate('creator', 'name username avatar')
    .populate('moderators', 'name username avatar');
  if (!community) throw new ApiError(404, 'Community not found');

  let membership = null;
  if (req.user) {
    membership = await CommunityMember.findOne({ community: community._id, user: req.user._id });
  }

  res.json({ success: true, data: { community, membership } });
});

export const joinCommunity = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() });
  if (!community) throw new ApiError(404, 'Community not found');

  const existing = await CommunityMember.findOne({ community: community._id, user: req.user._id });
  if (existing) throw new ApiError(409, 'Already a member of this community');

  const status = community.isPrivate ? 'pending' : 'active';
  await CommunityMember.create({
    community: community._id,
    user: req.user._id,
    role: 'member',
    status
  });

  if (status === 'active') {
    await Community.findByIdAndUpdate(community._id, { $inc: { memberCount: 1 } });
  }

  res.json({ success: true, message: status === 'active' ? 'Joined community' : 'Join request sent' });
});

export const leaveCommunity = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() });
  if (!community) throw new ApiError(404, 'Community not found');

  const member = await CommunityMember.findOneAndDelete({ community: community._id, user: req.user._id });
  if (!member) throw new ApiError(404, 'Membership not found');

  if (member.status === 'active') {
    await Community.findByIdAndUpdate(community._id, { $inc: { memberCount: -1 } });
  }

  res.json({ success: true, message: 'Left community' });
});

export const listCommunityMembers = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() });
  if (!community) throw new ApiError(404, 'Community not found');

  const members = await CommunityMember.find({ community: community._id })
    .sort({ role: 1, createdAt: 1 })
    .populate('user', 'name username avatar bio isVerified');

  res.json({ success: true, data: { members } });
});

export const acceptJoinRequest = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() });
  if (!community) throw new ApiError(404, 'Community not found');

  // Verify moderator or admin permission
  const userRole = await CommunityMember.findOne({
    community: community._id,
    user: req.user._id,
    role: { $in: ['admin', 'moderator'] }
  });
  if (!userRole) throw new ApiError(403, 'Unauthorized to manage membership');

  const member = await CommunityMember.findOneAndUpdate(
    { _id: req.params.memberId, community: community._id, status: 'pending' },
    { $set: { status: 'active' } },
    { new: true }
  );
  if (!member) throw new ApiError(404, 'Join request not found');

  await Community.findByIdAndUpdate(community._id, { $inc: { memberCount: 1 } });
  res.json({ success: true, message: 'Join request approved' });
});

export const rejectJoinRequest = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() });
  if (!community) throw new ApiError(404, 'Community not found');

  const userRole = await CommunityMember.findOne({
    community: community._id,
    user: req.user._id,
    role: { $in: ['admin', 'moderator'] }
  });
  if (!userRole) throw new ApiError(403, 'Unauthorized to manage membership');

  const member = await CommunityMember.findOneAndDelete({
    _id: req.params.memberId,
    community: community._id,
    status: 'pending'
  });
  if (!member) throw new ApiError(404, 'Join request not found');

  res.json({ success: true, message: 'Join request rejected' });
});

export const removeMember = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() });
  if (!community) throw new ApiError(404, 'Community not found');

  const userRole = await CommunityMember.findOne({
    community: community._id,
    user: req.user._id,
    role: { $in: ['admin', 'moderator'] }
  });
  if (!userRole) throw new ApiError(403, 'Unauthorized to remove members');

  const targetMember = await CommunityMember.findOneAndDelete({
    community: community._id,
    user: req.params.userId
  });
  if (!targetMember) throw new ApiError(404, 'Member not found');

  if (targetMember.status === 'active') {
    await Community.findByIdAndUpdate(community._id, { $inc: { memberCount: -1 } });
  }

  res.json({ success: true, message: 'Member removed from community' });
});

export const communityPosts = asyncHandler(async (req, res) => {
  const community = await Community.findOne({ slug: req.params.slug.toLowerCase() });
  if (!community) throw new ApiError(404, 'Community not found');

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const posts = await Post.find({ community: community._id, isRemoved: false })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified')
    .populate({ path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } })
    .populate('poll');

  res.json({ success: true, data: { posts, page, limit } });
});
