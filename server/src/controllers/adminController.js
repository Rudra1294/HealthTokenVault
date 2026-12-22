import bcrypt from 'bcryptjs';
import User from '../models/User.js';

const listStaff = async (req, res, next) => {
  try {
    const staff = await User.find({ role: { $in: ['STAFF', 'RECEPTIONIST'] } })
      .select('-password')
      .sort({ name: 1 });
    res.status(200).json({
      success: true,
      message: 'Staff accounts retrieved successfully.',
      data: staff,
    });
  } catch (error) {
    next(error);
  }
};

const createStaff = async (req, res, next) => {
  try {
    const { name, email, phone, password, role } = req.body;
    const user = await User.create({
      name,
      email,
      phone,
      password: await bcrypt.hash(password, 12),
      role,
    });
    res.status(201).json({
      success: true,
      message: 'Staff account created successfully.',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'A user with this email already exists.',
        data: null,
      });
      return;
    }
    next(error);
  }
};

export { listStaff, createStaff };
