import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import Block from '../models/Block.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendRealtimeMessage } from '../sockets/socketServer.js';

export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ participants: req.user._id })
    .sort({ updatedAt: -1 })
    .populate('participants', 'name username avatar isVerified')
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username' }
    });

  res.json({ success: true, data: { conversations } });
});

export const getOrCreateDirectConversation = asyncHandler(async (req, res) => {
  const targetId = req.params.userId;
  if (String(req.user._id) === targetId) throw new ApiError(400, 'Cannot message yourself');

  const isBlocked = await Block.exists({
    $or: [
      { blocker: req.user._id, blocked: targetId },
      { blocker: targetId, blocked: req.user._id }
    ]
  });
  if (isBlocked) throw new ApiError(403, 'Cannot message this user');

  let conv = await Conversation.findOne({
    isGroup: false,
    participants: { $all: [req.user._id, targetId], $size: 2 }
  }).populate('participants', 'name username avatar isVerified');

  if (!conv) {
    conv = await Conversation.create({
      participants: [req.user._id, targetId],
      isGroup: false
    });
    await conv.populate('participants', 'name username avatar isVerified');
  }

  res.json({ success: true, data: { conversation: conv } });
});

export const createGroupConversation = asyncHandler(async (req, res) => {
  const { name, participantIds } = req.body;
  if (!name || !Array.isArray(participantIds) || participantIds.length < 2) {
    throw new ApiError(422, 'Group must have a name and at least 2 other members');
  }

  const allMembers = [...new Set([String(req.user._id), ...participantIds])];
  const conv = await Conversation.create({
    name: name.trim().slice(0, 80),
    isGroup: true,
    groupAdmin: req.user._id,
    participants: allMembers
  });
  await conv.populate('participants', 'name username avatar isVerified');

  res.status(201).json({ success: true, data: { conversation: conv } });
});

export const getMessages = asyncHandler(async (req, res) => {
  const conv = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
  if (!conv) throw new ApiError(404, 'Conversation not found or access denied');

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));

  const messages = await Message.find({ conversation: conv._id })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('sender', 'name username avatar isVerified');

  await Message.updateMany(
    { conversation: conv._id, readBy: { $ne: req.user._id } },
    { $addToSet: { readBy: req.user._id } }
  );

  res.json({ success: true, data: { messages: messages.reverse(), page, limit } });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const conv = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
  if (!conv) throw new ApiError(404, 'Conversation not found or access denied');

  const content = req.body.content?.trim() || '';
  const media = Array.isArray(req.body.media) ? req.body.media : [];

  if (!content && media.length === 0) {
    throw new ApiError(422, 'Message cannot be empty');
  }

  const message = await Message.create({
    conversation: conv._id,
    sender: req.user._id,
    content,
    media,
    readBy: [req.user._id]
  });

  conv.lastMessage = message._id;
  await conv.save();

  await message.populate('sender', 'name username avatar isVerified');
  sendRealtimeMessage(conv._id, message);

  res.status(201).json({ success: true, data: { message } });
});

export const editMessage = asyncHandler(async (req, res) => {
  const content = req.body.content?.trim();
  if (!content) throw new ApiError(422, 'Message content cannot be empty');

  const message = await Message.findOneAndUpdate(
    { _id: req.params.id, sender: req.user._id },
    { $set: { content } },
    { new: true }
  ).populate('sender', 'name username avatar isVerified');

  if (!message) throw new ApiError(404, 'Message not found or unauthorized');
  res.json({ success: true, message: 'Message edited', data: { message } });
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const message = await Message.findOneAndDelete({ _id: req.params.id, sender: req.user._id });
  if (!message) throw new ApiError(404, 'Message not found or unauthorized');
  res.status(204).end();
});

export const searchMessages = asyncHandler(async (req, res) => {
  const rawQ = String(req.query.q || '').trim();
  if (!rawQ) {
    return res.json({ success: true, data: { messages: [] } });
  }

  const userConversations = await Conversation.find({ participants: req.user._id }).distinct('_id');
  const safeRegex = rawQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const messages = await Message.find({
    conversation: { $in: userConversations },
    content: { $regex: safeRegex, $options: 'i' }
  })
    .sort({ createdAt: -1 })
    .limit(30)
    .populate('sender', 'name username avatar isVerified')
    .populate('conversation', 'name isGroup');

  res.json({ success: true, data: { messages } });
});

export const reactToMessage = asyncHandler(async (req, res) => {
  const { emoji } = req.body;
  if (!emoji) throw new ApiError(422, 'Emoji required');

  const msg = await Message.findById(req.params.id);
  if (!msg) throw new ApiError(404, 'Message not found');

  msg.reactions = msg.reactions.filter(r => String(r.user) !== String(req.user._id));
  msg.reactions.push({ user: req.user._id, emoji });
  await msg.save();

  res.json({ success: true, data: { reactions: msg.reactions } });
});
