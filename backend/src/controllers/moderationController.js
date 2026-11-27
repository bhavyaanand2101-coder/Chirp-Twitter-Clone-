import Report from '../models/Report.js';
import Appeal from '../models/Appeal.js';
import Post from '../models/Post.js';
import Reply from '../models/Reply.js';
import User from '../models/User.js';
import AdminAuditLog from '../models/AdminAuditLog.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createReport = asyncHandler(async (req, res) => {
  const { targetType, targetId, reason, details } = req.body;
  if (!['post', 'reply', 'user'].includes(targetType)) {
    throw new ApiError(422, 'Invalid target type');
  }
  if (!reason || !reason.trim()) {
    throw new ApiError(422, 'Report reason is required');
  }

  const report = await Report.create({
    reporter: req.user._id,
    targetType,
    targetId,
    reason: reason.trim().slice(0, 100),
    details: (details || '').trim().slice(0, 500)
  });

  res.status(201).json({ success: true, message: 'Report submitted for review', data: { report } });
});

export const listReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ status: 'pending' })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('reporter', 'name username email');
  res.json({ success: true, data: { reports } });
});

export const resolveReport = asyncHandler(async (req, res) => {
  const { action, resolution } = req.body; // action: 'remove_content', 'suspend_user', 'dismiss'
  const report = await Report.findById(req.params.id);
  if (!report) throw new ApiError(404, 'Report not found');

  if (action === 'remove_content') {
    if (report.targetType === 'post') {
      await Post.findByIdAndUpdate(report.targetId, { isRemoved: true });
    } else if (report.targetType === 'reply') {
      await Reply.findByIdAndDelete(report.targetId);
    }
  } else if (action === 'suspend_user') {
    await User.findByIdAndUpdate(report.targetId, { isActive: false });
  }

  report.status = action === 'dismiss' ? 'dismissed' : 'resolved';
  report.resolution = resolution || action;
  report.reviewedBy = req.user._id;
  await report.save();

  await AdminAuditLog.create({
    admin: req.user._id,
    action: `report_${action}`,
    targetType: report.targetType,
    targetId: report.targetId,
    metadata: { reportId: report._id, resolution }
  });

  res.json({ success: true, message: `Report ${report.status}`, data: { report } });
});

export const createAppeal = asyncHandler(async (req, res) => {
  const { targetType, targetId, reason } = req.body;
  if (!['post', 'user', 'reply'].includes(targetType)) {
    throw new ApiError(422, 'Invalid target type');
  }
  if (!reason || !reason.trim()) {
    throw new ApiError(422, 'Appeal reason is required');
  }

  const appeal = await Appeal.create({
    user: req.user._id,
    targetType,
    targetId,
    reason: reason.trim().slice(0, 500)
  });

  res.status(201).json({ success: true, message: 'Appeal submitted successfully', data: { appeal } });
});

export const listAppeals = asyncHandler(async (_req, res) => {
  const appeals = await Appeal.find({ status: 'pending' })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('user', 'name username email');
  res.json({ success: true, data: { appeals } });
});

export const reviewAppeal = asyncHandler(async (req, res) => {
  const { status, reviewNote } = req.body; // status: 'approved' | 'rejected'
  if (!['approved', 'rejected'].includes(status)) {
    throw new ApiError(422, 'Invalid appeal status');
  }

  const appeal = await Appeal.findById(req.params.id);
  if (!appeal) throw new ApiError(404, 'Appeal not found');

  appeal.status = status;
  appeal.reviewNote = reviewNote || '';
  appeal.reviewedBy = req.user._id;
  await appeal.save();

  // If approved, restore target
  if (status === 'approved') {
    if (appeal.targetType === 'post') {
      await Post.findByIdAndUpdate(appeal.targetId, { isRemoved: false });
    } else if (appeal.targetType === 'user') {
      await User.findByIdAndUpdate(appeal.targetId, { isActive: true });
    }
  }

  await AdminAuditLog.create({
    admin: req.user._id,
    action: `appeal_${status}`,
    targetType: appeal.targetType,
    targetId: appeal.targetId,
    metadata: { appealId: appeal._id, reviewNote }
  });

  res.json({ success: true, message: `Appeal ${status}`, data: { appeal } });
});
