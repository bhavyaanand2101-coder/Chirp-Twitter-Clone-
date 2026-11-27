import {
  register,
  login,
  firebaseLogin,
  rotate,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  changeEmail,
  changeUsername,
  sendVerificationEmail,
  verifyEmail,
  setup2FA,
  verify2FA,
  disable2FA,
  deactivateAccount,
  deleteAccount,
  exportUserData,
  getUserSessions,
  revokeUserSession,
  revokeAllOtherSessions
} from '../services/authService.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const cookieOptions = {
  httpOnly: true,
  secure: env.secureCookies,
  sameSite: 'strict',
  path: '/api/v1/auth'
};

const extractMeta = (req) => ({
  userAgent: req.headers['user-agent'] || 'Web Browser',
  ipAddress: req.ip || req.connection?.remoteAddress || '127.0.0.1',
  twoFactorCode: req.body.twoFactorCode || req.headers['x-2fa-code']
});

const send = (res, result, message = 'Success', status = 200) => {
  if (result.requires2FA) {
    return res.status(200).json({
      success: true,
      requires2FA: true,
      message: result.message,
      data: { user: result.user }
    });
  }

  res.cookie('refreshToken', result.refreshToken, {
    ...cookieOptions,
    maxAge: 7 * 86400000
  });
  res.status(status).json({
    success: true,
    message,
    data: {
      user: result.user,
      accessToken: result.accessToken
    }
  });
};

export const registerUser = asyncHandler(async (req, res) => {
  const result = await register(req.body, extractMeta(req));
  send(res, result, 'Account created', 201);
});

export const loginUser = asyncHandler(async (req, res) => {
  const result = await login(req.body.email, req.body.password, extractMeta(req));
  send(res, result, 'Signed in');
});

export const firebaseLoginHandler = asyncHandler(async (req, res) => {
  const result = await firebaseLogin(req.body, extractMeta(req));
  send(res, result, 'Signed in with Firebase');
});

export const refresh = asyncHandler(async (req, res) => {
  const result = await rotate(req.cookies.refreshToken, extractMeta(req));
  send(res, result, 'Session refreshed');
});

export const logoutUser = asyncHandler(async (req, res) => {
  await logout(req.cookies.refreshToken);
  res.clearCookie('refreshToken', cookieOptions).status(204).end();
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

export const forgotPasswordHandler = asyncHandler(async (req, res) => {
  const result = await forgotPassword(req.body.email);
  res.json({ success: true, data: result });
});

export const resetPasswordHandler = asyncHandler(async (req, res) => {
  const result = await resetPassword(req.body.token, req.body.password, req.body.confirmPassword);
  res.json({ success: true, data: result });
});

export const changePasswordHandler = asyncHandler(async (req, res) => {
  const result = await changePassword(
    req.user._id,
    req.body.currentPassword,
    req.body.newPassword,
    req.body.confirmPassword
  );
  res.json({ success: true, data: result });
});

export const changeEmailHandler = asyncHandler(async (req, res) => {
  const result = await changeEmail(req.user._id, req.body.newEmail);
  res.json({ success: true, data: result });
});

export const changeUsernameHandler = asyncHandler(async (req, res) => {
  const result = await changeUsername(req.user._id, req.body.newUsername);
  res.json({ success: true, data: result });
});

export const sendVerificationEmailHandler = asyncHandler(async (req, res) => {
  const result = await sendVerificationEmail(req.user._id);
  res.json({ success: true, data: result });
});

export const verifyEmailHandler = asyncHandler(async (req, res) => {
  const result = await verifyEmail(req.body.token);
  res.json({ success: true, data: result });
});

export const setup2FAHandler = asyncHandler(async (req, res) => {
  const result = await setup2FA(req.user._id);
  res.json({ success: true, data: result });
});

export const verify2FAHandler = asyncHandler(async (req, res) => {
  const result = await verify2FA(req.user._id, req.body.code);
  res.json({ success: true, data: result });
});

export const disable2FAHandler = asyncHandler(async (req, res) => {
  const result = await disable2FA(req.user._id, req.body.currentPassword);
  res.json({ success: true, data: result });
});

export const deactivateAccountHandler = asyncHandler(async (req, res) => {
  const result = await deactivateAccount(req.user._id);
  res.clearCookie('refreshToken', cookieOptions);
  res.json({ success: true, data: result });
});

export const deleteAccountHandler = asyncHandler(async (req, res) => {
  const result = await deleteAccount(req.user._id, req.body.password);
  res.clearCookie('refreshToken', cookieOptions);
  res.json({ success: true, data: result });
});

export const exportUserDataHandler = asyncHandler(async (req, res) => {
  const data = await exportUserData(req.user._id);
  res.json({ success: true, data });
});

export const listSessionsHandler = asyncHandler(async (req, res) => {
  const sessions = await getUserSessions(req.user._id);
  res.json({ success: true, data: { sessions } });
});

export const revokeSessionHandler = asyncHandler(async (req, res) => {
  const result = await revokeUserSession(req.user._id, req.params.sessionId);
  res.json({ success: true, data: result });
});

export const revokeAllSessionsHandler = asyncHandler(async (req, res) => {
  const result = await revokeAllOtherSessions(req.user._id, req.cookies.refreshToken);
  res.json({ success: true, data: result });
});
