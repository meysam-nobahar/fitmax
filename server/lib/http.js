export class ApiError extends Error {
  constructor(status, message, code = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function ok(res, data = {}, status = 200) {
  res.status(status).json({ ok: true, data });
}

export function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) console.error('[server error]', err);
  if (res.headersSent) return next(err);
  res.status(status).json({
    ok: false,
    error: status >= 500 ? 'خطای داخلی سرور' : err.message,
    code: err.code || null,
  });
}

export function notFoundHandler(req, res) {
  res.status(404).json({ ok: false, error: 'Not found' });
}
