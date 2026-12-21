const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    res.status(403).json({
      success: false,
      message: 'You do not have permission to access this resource.',
      data: null,
    });
    return;
  }

  next();
};

export default authorizeRoles;
