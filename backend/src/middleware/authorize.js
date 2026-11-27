import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Role-based authorization middleware
 */
export const authorize = (...roles) => (req, _res, next) => {
  if (req.user && roles.includes(req.user.role)) {
    return next();
  }
  return next(new ApiError(403, 'You do not have permission to perform this action'));
};

/**
 * Convenience middleware for admin-only endpoints
 */
export const requireAdmin = authorize('admin');

/**
 * IDOR mitigation middleware: verifies the authenticated user owns the resource
 * (or has admin privileges) before proceeding.
 * @param {import('mongoose').Model} model - Mongoose model to query
 * @param {string} [paramKey='id'] - URL param key holding the resource ID
 * @param {string} [ownerField='author'] - Document field containing user reference
 */
export const checkOwnership = (model, paramKey = 'id', ownerField = 'author') =>
  asyncHandler(async (req, _res, next) => {
    const resourceId = req.params[paramKey];
    if (!resourceId) {
      return next(new ApiError(400, 'Resource identifier missing'));
    }

    const doc = await model.findById(resourceId);
    if (!doc) {
      return next(new ApiError(404, 'Resource not found'));
    }

    const isOwner = req.user && String(doc[ownerField]) === String(req.user._id);
    const isAdmin = req.user && req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return next(new ApiError(403, 'Forbidden: You do not own this resource'));
    }

    req.resource = doc;
    next();
  });
