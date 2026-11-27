import VerificationRequest from '../models/VerificationRequest.js';
import User from '../models/User.js';
import Post from '../models/Post.js';
import AdminAuditLog from '../models/AdminAuditLog.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const applyForVerification = asyncHandler(async (req, res) => {
  const { category, evidence } = req.body;
  if (!category || !evidence) throw new ApiError(422, 'Category and evidence are required');

  const existing = await VerificationRequest.findOne({ user: req.user._id });
  if (existing && existing.status === 'pending') {
    throw new ApiError(409, 'You already have a pending verification application');
  }

  const reqDoc = await VerificationRequest.findOneAndUpdate(
    { user: req.user._id },
    { category, evidence, status: 'pending', reviewNote: '' },
    { upsert: true, new: true }
  );

  res.status(201).json({ success: true, message: 'Verification application submitted', data: { request: reqDoc } });
});

export const getVerificationStatus = asyncHandler(async (req, res) => {
  const request = await VerificationRequest.findOne({ user: req.user._id });
  res.json({ success: true, data: { request } });
});

export const listVerificationRequests = asyncHandler(async (_req, res) => {
  const requests = await VerificationRequest.find({ status: 'pending' })
    .sort({ createdAt: -1 })
    .populate('user', 'name username email followersCount');
  res.json({ success: true, data: { requests } });
});

export const reviewVerification = asyncHandler(async (req, res) => {
  const { status, reviewNote } = req.body; // status: 'approved' or 'rejected'
  if (!['approved', 'rejected'].includes(status)) throw new ApiError(422, 'Invalid status');

  const request = await VerificationRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Request not found');

  request.status = status;
  request.reviewNote = reviewNote || '';
  request.reviewedBy = req.user._id;
  await request.save();

  if (status === 'approved') {
    await User.findByIdAndUpdate(request.user, { isVerified: true });
  }

  await AdminAuditLog.create({
    admin: req.user._id,
    action: `verification_${status}`,
    targetType: 'User',
    targetId: request.user,
    metadata: { note: reviewNote }
  });

  res.json({ success: true, message: `Verification request ${status}`, data: { request } });
});

export const getCreatorAnalytics = asyncHandler(async (req, res) => {
  const userPosts = await Post.find({ author: req.user._id, isRemoved: false })
    .select('viewsCount likes replies repostCount quoteCount createdAt');

  let totalImpressions = 0;
  let totalLikes = 0;
  let totalReplies = 0;
  let totalReposts = 0;

  userPosts.forEach(p => {
    totalImpressions += p.viewsCount || 0;
    totalLikes += p.likes?.length || 0;
    totalReplies += p.replies?.length || 0;
    totalReposts += p.repostCount || 0;
  });

  const totalEngagements = totalLikes + totalReplies + totalReposts;
  const engagementRate = totalImpressions > 0 ? ((totalEngagements / totalImpressions) * 100).toFixed(2) : 0;

  res.json({
    success: true,
    data: {
      totalPosts: userPosts.length,
      totalImpressions,
      totalLikes,
      totalReplies,
      totalReposts,
      totalEngagements,
      engagementRate: `${engagementRate}%`
    }
  });
});
