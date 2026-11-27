import mongoose from 'mongoose';
export function notFound(_req, _res, next) { next(Object.assign(new Error('Route not found'), { status: 404 })); }
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500, message = err.message || 'Internal server error', errors = err.errors || [];
  if (err instanceof mongoose.Error.ValidationError) { status = 422; message = 'Validation failed'; errors = Object.values(err.errors).map(e => ({ field: e.path, message: e.message })); }
  else if (err instanceof mongoose.Error.CastError) { status = 400; message = 'Invalid identifier'; }
  else if (err.code === 11000) { status = 409; message = `A record with this ${Object.keys(err.keyPattern || {})[0] || 'value'} already exists`; }
  if (status >= 500) message = 'Internal server error';
  res.status(status).json({ success: false, message, errors });
}
