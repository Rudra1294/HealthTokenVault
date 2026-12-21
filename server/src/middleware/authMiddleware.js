import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const authMiddleware = async (req, res, next) => {
  const authorization = req.get('Authorization');
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    res.status(401).json({
      success: false,
      message: 'Authentication required.',
      data: null,
    });
    return;
  }

  if (!process.env.JWT_SECRET) {
    next(new Error('JWT_SECRET is not configured.'));
    return;
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = await User.findOne({ _id: payload.userId, isActive: true }).select('-password');

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid or inactive account.',
        data: null,
      });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        message: 'Invalid or expired token.',
        data: null,
      });
      return;
    }

    next(error);
  }
};

export default authMiddleware;
