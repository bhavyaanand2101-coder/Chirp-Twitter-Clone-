import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import fs from 'node:fs';

import { authenticate, optionalAuthenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uploadMiddleware, verifyFileSignature } from '../utils/mediaUpload.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

import * as auth from '../controllers/authController.js';
import * as users from '../controllers/userController.js';
import * as posts from '../controllers/postController.js';
import * as social from '../controllers/socialController.js';
import * as messages from '../controllers/messageController.js';
import * as notifications from '../controllers/notificationController.js';
import * as communities from '../controllers/communityController.js';
import * as spaces from '../controllers/spaceController.js';
import * as moderation from '../controllers/moderationController.js';
import * as creator from '../controllers/creatorController.js';
import * as lists from '../controllers/listController.js';
import * as search from '../controllers/searchController.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.nodeEnv === 'production' ? 20 : 300,
  standardHeaders: true,
  legacyHeaders: false
});

const shape = (body, params = {}, query = {}) =>
  z.object({
    body,
    params: z.object(params).passthrough(),
    query: z.object(query).passthrough()
  });

const reg = z.object({
  name: z.string().trim().min(1).max(80),
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
  dateOfBirth: z.string().optional(),
  termsAccepted: z.boolean().optional()
}).strict();

const id = { id: z.string().regex(/^[a-f\d]{24}$/i) };

// ----------------------------------------------------
// AUTHENTICATION & ACCOUNT MANAGEMENT
// ----------------------------------------------------
router.post('/auth/register', authLimiter, validate(shape(reg)), auth.registerUser);
router.post('/auth/login', authLimiter, validate(shape(z.object({ email: z.string().email(), password: z.string().min(1), twoFactorCode: z.string().optional() }).strict())), auth.loginUser);
router.post('/auth/firebase-login', authLimiter, auth.firebaseLoginHandler);
router.post('/auth/refresh', authLimiter, auth.refresh);
router.post('/auth/logout', auth.logoutUser);
router.get('/auth/me', authenticate, auth.me);
router.post('/auth/forgot-password', authLimiter, auth.forgotPasswordHandler);
router.post('/auth/reset-password', authLimiter, auth.resetPasswordHandler);
router.post('/auth/change-password', authenticate, auth.changePasswordHandler);
router.post('/auth/change-email', authenticate, auth.changeEmailHandler);
router.post('/auth/change-username', authenticate, auth.changeUsernameHandler);
router.post('/auth/send-verification-email', authenticate, auth.sendVerificationEmailHandler);
router.post('/auth/verify-email', authLimiter, auth.verifyEmailHandler);
router.post('/auth/2fa/setup', authenticate, auth.setup2FAHandler);
router.post('/auth/2fa/verify', authenticate, auth.verify2FAHandler);
router.post('/auth/2fa/disable', authenticate, auth.disable2FAHandler);
router.post('/auth/deactivate', authenticate, auth.deactivateAccountHandler);
router.delete('/auth/delete-account', authenticate, auth.deleteAccountHandler);
router.get('/auth/export-data', authenticate, auth.exportUserDataHandler);
router.get('/auth/sessions', authenticate, auth.listSessionsHandler);
router.delete('/auth/sessions/:sessionId', authenticate, auth.revokeSessionHandler);
router.delete('/auth/sessions', authenticate, auth.revokeAllSessionsHandler);

// ----------------------------------------------------
// USERS & SOCIAL GRAPH
// ----------------------------------------------------
router.get('/users/suggestions', authenticate, users.getSuggestions);
router.get('/users/requests', authenticate, users.getFollowRequests);
router.post('/users/requests/:id/accept', authenticate, validate(shape(z.object({}), id)), users.acceptFollowRequest);
router.post('/users/requests/:id/reject', authenticate, validate(shape(z.object({}), id)), users.rejectFollowRequest);

router.get('/users/me/blocks', authenticate, users.listBlocked);
router.get('/users/me/mutes', authenticate, users.listMuted);
router.delete('/users/followers/:id', authenticate, validate(shape(z.object({}), id)), users.removeFollower);

router.get('/users/:username', optionalAuthenticate, users.profile);
router.patch('/users/me', authenticate, users.updateMe);
router.get('/users/:username/posts', optionalAuthenticate, users.userPosts);
router.get('/users/:username/replies', optionalAuthenticate, users.userReplies);
router.get('/users/:username/media', optionalAuthenticate, users.userMedia);
router.get('/users/:username/likes', optionalAuthenticate, users.userLikes);
router.get('/users/:username/mutuals', authenticate, users.mutualFollowers);
router.get('/users/:username/followers', users.listConnections);
router.get('/users/:username/following', users.listConnections);

router.post('/users/:id/follow', authenticate, validate(shape(z.object({}), id)), social.follow);
router.delete('/users/:id/follow', authenticate, validate(shape(z.object({}), id)), social.unfollow);
router.post('/users/:id/block', authenticate, validate(shape(z.object({}), id)), users.blockUser);
router.delete('/users/:id/block', authenticate, validate(shape(z.object({}), id)), users.unblockUser);
router.post('/users/:id/mute', authenticate, validate(shape(z.object({}), id)), users.muteUser);
router.delete('/users/:id/mute', authenticate, validate(shape(z.object({}), id)), users.unmuteUser);

// ----------------------------------------------------
// POSTS, THREADS, REPOSTS, LIKES & POLLS
// ----------------------------------------------------
router.get('/feed', authenticate, posts.feed);
router.get('/explore', optionalAuthenticate, posts.explore);
router.post('/posts', authenticate, posts.createPost);
router.get('/posts/:id', optionalAuthenticate, validate(shape(z.object({}), id)), posts.getPost);
router.get('/posts/:id/thread', optionalAuthenticate, validate(shape(z.object({}), id)), posts.getThread);
router.get('/posts/:id/analytics', authenticate, validate(shape(z.object({}), id)), posts.getPostAnalytics);
router.patch('/posts/:id', authenticate, validate(shape(z.object({ content: z.string().trim().min(1).max(280) }), id)), posts.editPost);
router.delete('/posts/:id', authenticate, validate(shape(z.object({}), id)), posts.deletePost);

router.post('/posts/:id/like', authenticate, validate(shape(z.object({}), id)), posts.likePost);
router.delete('/posts/:id/like', authenticate, validate(shape(z.object({}), id)), posts.unlikePost);
router.post('/posts/:id/repost', authenticate, validate(shape(z.object({}), id)), posts.repostPost);
router.delete('/posts/:id/repost', authenticate, validate(shape(z.object({}), id)), posts.undoRepost);

router.post('/posts/:id/pin', authenticate, validate(shape(z.object({}), id)), posts.pinPost);
router.delete('/posts/:id/pin', authenticate, validate(shape(z.object({}), id)), posts.unpinPost);

// Bookmarks & Folders
router.post('/posts/:id/bookmark', authenticate, validate(shape(z.object({ folderId: z.string().optional() }), id)), posts.bookmarkPost);
router.delete('/posts/:id/bookmark', authenticate, validate(shape(z.object({}), id)), posts.removeBookmark);
router.get('/bookmarks', authenticate, posts.listBookmarks);
router.get('/bookmarks/folders', authenticate, posts.listBookmarkFolders);
router.post('/bookmarks/folders', authenticate, posts.createBookmarkFolder);
router.patch('/bookmarks/folders/:id', authenticate, validate(shape(z.object({ name: z.string().trim().min(1).max(50) }), id)), posts.updateBookmarkFolder);
router.delete('/bookmarks/folders/:id', authenticate, validate(shape(z.object({}), id)), posts.deleteBookmarkFolder);
router.put('/bookmarks/:id/move', authenticate, validate(shape(z.object({ folderId: z.string().nullable().optional() }), id)), posts.moveBookmark);

router.post('/posts/:id/replies', authenticate, validate(shape(z.object({ content: z.string().trim().min(1).max(280) }), id)), social.reply);
router.get('/posts/:id/replies', posts.postReplies);
router.patch('/replies/:id', authenticate, validate(shape(z.object({ content: z.string().trim().min(1).max(280) }), id)), social.editReply);
router.delete('/replies/:id', authenticate, validate(shape(z.object({}), id)), social.deleteReply);

router.post('/polls/:pollId/vote', authenticate, posts.votePoll);

// ----------------------------------------------------
// SEARCH & DISCOVERY
// ----------------------------------------------------
router.get('/search', search.searchAll);
router.get('/hashtags/trending', social.trending);
router.get('/hashtags/search', social.hashtagSearch);
router.get('/hashtags/:tag/posts', social.hashtagPosts);

// ----------------------------------------------------
// DIRECT MESSAGING
// ----------------------------------------------------
router.get('/messages/search', authenticate, messages.searchMessages);
router.get('/messages/conversations', authenticate, messages.listConversations);
router.get('/messages/conversations/direct/:userId', authenticate, messages.getOrCreateDirectConversation);
router.post('/messages/conversations/group', authenticate, messages.createGroupConversation);
router.get('/messages/conversations/:id', authenticate, messages.getMessages);
router.post('/messages/conversations/:id', authenticate, messages.sendMessage);
router.patch('/messages/:id', authenticate, validate(shape(z.object({ content: z.string().trim().min(1) }), id)), messages.editMessage);
router.delete('/messages/:id', authenticate, validate(shape(z.object({}), id)), messages.deleteMessage);
router.post('/messages/:id/reactions', authenticate, messages.reactToMessage);

// ----------------------------------------------------
// NOTIFICATIONS
// ----------------------------------------------------
router.get('/notifications', authenticate, notifications.listNotifications);
router.patch('/notifications/:id/read', authenticate, notifications.markAsRead);
router.post('/notifications/read-all', authenticate, notifications.markAllAsRead);
router.delete('/notifications/:id', authenticate, notifications.deleteNotification);

// ----------------------------------------------------
// COMMUNITIES
// ----------------------------------------------------
router.get('/communities', communities.listCommunities);
router.post('/communities', authenticate, communities.createCommunity);
router.get('/communities/:slug', optionalAuthenticate, communities.getCommunity);
router.get('/communities/:slug/members', communities.listCommunityMembers);
router.post('/communities/:slug/join', authenticate, communities.joinCommunity);
router.post('/communities/:slug/leave', authenticate, communities.leaveCommunity);
router.post('/communities/:slug/requests/:memberId/accept', authenticate, communities.acceptJoinRequest);
router.post('/communities/:slug/requests/:memberId/reject', authenticate, communities.rejectJoinRequest);
router.delete('/communities/:slug/members/:userId', authenticate, communities.removeMember);
router.get('/communities/:slug/posts', communities.communityPosts);

// ----------------------------------------------------
// AUDIO SPACES
// ----------------------------------------------------
router.get('/spaces', spaces.listSpaces);
router.post('/spaces', authenticate, spaces.createSpace);
router.get('/spaces/:id', spaces.getSpace);
router.post('/spaces/:id/join', authenticate, spaces.joinSpace);
router.post('/spaces/:id/leave', authenticate, spaces.leaveSpace);
router.post('/spaces/:id/hand-raise', authenticate, spaces.raiseHandInSpace);
router.post('/spaces/:id/speakers/:userId', authenticate, spaces.approveSpeakerInSpace);
router.delete('/spaces/:id/speakers/:userId', authenticate, spaces.removeSpeaker);
router.post('/spaces/:id/end', authenticate, spaces.endSpace);

// ----------------------------------------------------
// CUSTOM LISTS
// ----------------------------------------------------
router.get('/lists/my', authenticate, lists.getMyLists);
router.post('/lists', authenticate, lists.createList);
router.get('/lists/:id', authenticate, lists.getList);
router.patch('/lists/:id', authenticate, lists.updateList);
router.delete('/lists/:id', authenticate, lists.deleteList);
router.post('/lists/:id/members', authenticate, lists.addListMember);
router.delete('/lists/:id/members/:userId', authenticate, lists.removeListMember);
router.get('/lists/:id/feed', optionalAuthenticate, lists.getListFeed);

// ----------------------------------------------------
// CREATOR TOOLS & VERIFICATION
// ----------------------------------------------------
router.post('/creator/verify', authenticate, creator.applyForVerification);
router.get('/creator/verify/status', authenticate, creator.getVerificationStatus);
router.get('/creator/analytics', authenticate, creator.getCreatorAnalytics);

// ----------------------------------------------------
// CONTENT MODERATION & REPORTING
// ----------------------------------------------------
router.post('/reports', authenticate, moderation.createReport);
router.post('/moderation/appeals', authenticate, moderation.createAppeal);

// ----------------------------------------------------
// ADMIN CONTROL CENTER
// ----------------------------------------------------
router.use('/admin', authenticate, authorize('admin'));
router.get('/admin/dashboard', social.adminDashboard);
router.get('/admin/users', social.adminUsers);
router.patch('/admin/users/:id/status', validate(shape(z.object({ isActive: z.boolean() }).strict(), id)), social.setUserStatus);
router.delete('/admin/posts/:id', validate(shape(z.object({}).strict(), id)), social.adminDeletePost);
router.get('/admin/audit-logs', social.auditLogs);
router.get('/admin/reports', moderation.listReports);
router.post('/admin/reports/:id/resolve', moderation.resolveReport);
router.get('/admin/appeals', moderation.listAppeals);
router.post('/admin/appeals/:id/review', moderation.reviewAppeal);
router.get('/admin/verification-requests', creator.listVerificationRequests);
router.post('/admin/verification-requests/:id/review', creator.reviewVerification);

// ----------------------------------------------------
// MEDIA UPLOAD
// ----------------------------------------------------
router.post('/media/upload', authenticate, uploadMiddleware.single('file'), (req, res) => {
  if (!req.file) throw new ApiError(400, 'No file uploaded');
  const signatureType = verifyFileSignature(req.file.path);
  if (!signatureType) {
    fs.unlinkSync(req.file.path);
    throw new ApiError(400, 'File signature check failed. Only valid JPG, PNG, GIF, WebP and MP4 files are permitted.');
  }
  res.status(201).json({
    success: true,
    data: {
      url: `/uploads/${req.file.filename}`,
      type: signatureType,
      filename: req.file.filename
    }
  });
});

export default router;
