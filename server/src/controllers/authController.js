import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const createToken = (userId) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign({ userId: userId.toString() }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '7d',
  });
};

const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const register = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        data: null,
      });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: 'PATIENT',
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: {
        token: createToken(user._id),
        user: publicUser(user),
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        data: null,
      });
      return;
    }

    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (!user || !user.isActive || !(await bcrypt.compare(password, user.password))) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
        data: null,
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        token: createToken(user._id),
        user: publicUser(user),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getCurrentUser = (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Current user retrieved successfully.',
    data: {
      user: publicUser(req.user),
    },
  });
};

const logout = (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logout successful.',
    data: null,
  });
};

export { register, login, getCurrentUser, logout };
