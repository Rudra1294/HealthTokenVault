import mongoose from 'mongoose';
import Department from '../models/Department.js';

const listDepartments = async (req, res, next) => {
  try {
    const filter = req.query.activeOnly === 'true' ? { isActive: true } : {};
    const departments = await Department.find(filter).sort({ name: 1 });
    res.status(200).json({
      success: true,
      message: 'Departments retrieved successfully.',
      data: departments,
    });
  } catch (error) {
    next(error);
  }
};

const createDepartment = async (req, res, next) => {
  try {
    const department = await Department.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      data: department,
    });
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'A department with this code already exists.',
        data: null,
      });
      return;
    }
    next(error);
  }
};

const updateDepartment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid department ID.', data: null });
      return;
    }

    const department = await Department.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    );

    if (!department) {
      res.status(404).json({ success: false, message: 'Department not found.', data: null });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Department updated successfully.',
      data: department,
    });
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'A department with this code already exists.',
        data: null,
      });
      return;
    }
    next(error);
  }
};

const toggleDepartment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid department ID.', data: null });
      return;
    }

    const field = req.body.field || 'acceptingTokens';
    const department = await Department.findById(req.params.id);
    if (!department) {
      res.status(404).json({ success: false, message: 'Department not found.', data: null });
      return;
    }

    department[field] = !department[field];
    await department.save();

    res.status(200).json({
      success: true,
      message: `Department ${field} updated successfully.`,
      data: department,
    });
  } catch (error) {
    next(error);
  }
};

export { listDepartments, createDepartment, updateDepartment, toggleDepartment };
