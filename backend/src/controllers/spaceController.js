import AudioSpace from '../models/AudioSpace.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { broadcastSpaceUpdate } from '../sockets/socketServer.js';

export const listSpaces = asyncHandler(async (_req, res) => {
  const spaces = await AudioSpace.find({ status: 'live' })
    .sort({ createdAt: -1 })
    .populate('host', 'name username avatar isVerified')
    .populate('speakers', 'name username avatar')
    .populate('listeners', 'name username avatar');
  res.json({ success: true, data: { spaces } });
});

export const createSpace = asyncHandler(async (req, res) => {
  const { title } = req.body;
  if (!title || !title.trim()) throw new ApiError(422, 'Space title is required');

  const space = await AudioSpace.create({
    title: title.trim().slice(0, 100),
    host: req.user._id,
    speakers: [req.user._id],
    listeners: [],
    status: 'live'
  });

  await space.populate('host', 'name username avatar isVerified');
  res.status(201).json({ success: true, message: 'Audio Space created', data: { space } });
});

export const getSpace = asyncHandler(async (req, res) => {
  const space = await AudioSpace.findById(req.params.id)
    .populate('host', 'name username avatar isVerified')
    .populate('speakers', 'name username avatar isVerified')
    .populate('listeners', 'name username avatar')
    .populate('handRaises', 'name username avatar');

  if (!space) throw new ApiError(404, 'Audio Space not found');
  res.json({ success: true, data: { space } });
});

export const joinSpace = asyncHandler(async (req, res) => {
  const space = await AudioSpace.findById(req.params.id);
  if (!space || space.status !== 'live') throw new ApiError(404, 'Space is not active');

  if (!space.speakers.some(s => String(s) === String(req.user._id))) {
    await AudioSpace.findByIdAndUpdate(space._id, { $addToSet: { listeners: req.user._id } });
  }

  broadcastSpaceUpdate(space._id, 'space:user_joined', { userId: req.user._id });
  res.json({ success: true, message: 'Joined space' });
});

export const leaveSpace = asyncHandler(async (req, res) => {
  const space = await AudioSpace.findById(req.params.id);
  if (!space) throw new ApiError(404, 'Space not found');

  await AudioSpace.findByIdAndUpdate(space._id, {
    $pull: { listeners: req.user._id, speakers: req.user._id, handRaises: req.user._id }
  });

  broadcastSpaceUpdate(space._id, 'space:user_left', { userId: req.user._id });
  res.json({ success: true, message: 'Left space' });
});

export const raiseHandInSpace = asyncHandler(async (req, res) => {
  const space = await AudioSpace.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { handRaises: req.user._id } },
    { new: true }
  );
  if (!space) throw new ApiError(404, 'Space not found');

  broadcastSpaceUpdate(space._id, 'space:hand_raised', { userId: req.user._id });
  res.json({ success: true, message: 'Hand raised' });
});

export const approveSpeakerInSpace = asyncHandler(async (req, res) => {
  const space = await AudioSpace.findOne({ _id: req.params.id, host: req.user._id });
  if (!space) throw new ApiError(403, 'Only the host can approve speakers');

  const targetUserId = req.params.userId;
  await AudioSpace.findByIdAndUpdate(space._id, {
    $pull: { listeners: targetUserId, handRaises: targetUserId },
    $addToSet: { speakers: targetUserId }
  });

  broadcastSpaceUpdate(space._id, 'space:speaker_approved', { userId: targetUserId });
  res.json({ success: true, message: 'Speaker approved' });
});

export const removeSpeaker = asyncHandler(async (req, res) => {
  const space = await AudioSpace.findOne({ _id: req.params.id, host: req.user._id });
  if (!space) throw new ApiError(403, 'Only the host can remove speakers');

  const targetUserId = req.params.userId;
  if (String(space.host) === String(targetUserId)) {
    throw new ApiError(400, 'Host cannot be demoted to listener');
  }

  await AudioSpace.findByIdAndUpdate(space._id, {
    $pull: { speakers: targetUserId },
    $addToSet: { listeners: targetUserId }
  });

  broadcastSpaceUpdate(space._id, 'space:speaker_removed', { userId: targetUserId });
  res.json({ success: true, message: 'Speaker demoted to listener' });
});

export const endSpace = asyncHandler(async (req, res) => {
  const space = await AudioSpace.findOne({ _id: req.params.id, host: req.user._id });
  if (!space) throw new ApiError(403, 'Only the host can end this space');

  space.status = 'ended';
  await space.save();

  broadcastSpaceUpdate(space._id, 'space:ended', {});
  res.json({ success: true, message: 'Space ended' });
});
