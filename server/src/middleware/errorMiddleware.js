const errorMiddleware = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const statusCode = error.statusCode || error.status || 500;
  const message = statusCode >= 500 ? 'Internal server error.' : error.message;

  res.status(statusCode).json({
    success: false,
    message,
    data: null,
  });
};

export default errorMiddleware;
