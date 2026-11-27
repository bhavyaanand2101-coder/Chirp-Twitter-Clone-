import UserList from '../models/UserList.js';
import Post from '../models/Post.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createList = asyncHandler(async (req, res) => {
  const { name, description, isPrivate } = req.body;
  if (!name || !name.trim()) throw new ApiError(422, 'List name is required');

  const list = await UserList.create({
    name: name.trim().slice(0, 50),
    description: (description || '').trim().slice(0, 160),
    isPrivate: !!isPrivate,
    owner: req.user._id,
    members: []
  });

  res.status(201).json({ success: true, message: 'List created', data: { list } });
});

export const getMyLists = asyncHandler(async (req, res) => {
  const lists = await UserList.find({ owner: req.user._id })
    .sort({ createdAt: -1 })
    .populate('members', 'name username avatar isVerified');
  res.json({ success: true, data: { lists } });
});

export const getList = asyncHandler(async (req, res) => {
  const list = await UserList.findById(req.params.id)
    .populate('owner', 'name username avatar')
    .populate('members', 'name username avatar isVerified');
  if (!list) throw new ApiError(404, 'List not found');

  if (list.isPrivate && String(list.owner._id) !== String(req.user._id)) {
    throw new ApiError(403, 'This list is private');
  }

  res.json({ success: true, data: { list } });
});

export const updateList = asyncHandler(async (req, res) => {
  const list = await UserList.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id },
    { $set: req.body },
    { new: true }
  );
  if (!list) throw new ApiError(404, 'List not found or unauthorized');
  res.json({ success: true, message: 'List updated', data: { list } });
});

export const deleteList = asyncHandler(async (req, res) => {
  const list = await UserList.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!list) throw new ApiError(404, 'List not found or unauthorized');
  res.status(204).end();
});

export const addListMember = asyncHandler(async (req, res) => {
  const list = await UserList.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id },
    { $addToSet: { members: req.body.userId } },
    { new: true }
  ).populate('members', 'name username avatar isVerified');

  if (!list) throw new ApiError(404, 'List not found or unauthorized');
  res.json({ success: true, message: 'Member added to list', data: { list } });
});

export const removeListMember = asyncHandler(async (req, res) => {
  const list = await UserList.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id },
    { $pull: { members: req.params.userId } },
    { new: true }
  ).populate('members', 'name username avatar isVerified');

  if (!list) throw new ApiError(404, 'List not found or unauthorized');
  res.json({ success: true, message: 'Member removed from list', data: { list } });
});

export const getListFeed = asyncHandler(async (req, res) => {
  const list = await UserList.findById(req.params.id);
  if (!list) throw new ApiError(404, 'List not found');
  if (list.isPrivate && (!req.user || String(list.owner) !== String(req.user._id))) {
    throw new ApiError(403, 'This list is private');
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const posts = await Post.find({
    author: { $in: list.members },
    isRemoved: false
  })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('author', 'name username avatar isVerified')
    .populate({ path: 'quotePost', populate: { path: 'author', select: 'name username avatar isVerified' } })
    .populate('poll');

  res.json({ success: true, data: { posts, page, limit } });
});
