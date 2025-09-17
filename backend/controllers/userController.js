const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Investment = require('../models/Investment');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const { validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/kyc/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `kyc-${req.user.id}-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, PNG) and PDF files are allowed'));
    }
  }
});

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('referredBy', 'name email referralCode')
      .select('-password -twoFactorSecret');

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile',
      error: error.message
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { name, phone } = req.body;
    const updateData = {};

    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password -twoFactorSecret');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Profile update failed',
      error: error.message
    });
  }
};

// @desc    Upload KYC documents
// @route   POST /api/users/kyc
// @access  Private
const uploadKYC = async (req, res) => {
  try {
    const uploadMiddleware = upload.fields([
      { name: 'panCard', maxCount: 1 },
      { name: 'aadhaarCard', maxCount: 1 },
      { name: 'bankStatement', maxCount: 1 }
    ]);

    uploadMiddleware(req, res, async (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message
        });
      }

      const { panNumber, aadhaarNumber } = req.body;
      const files = req.files;

      if (!panNumber || !aadhaarNumber) {
        return res.status(400).json({
          success: false,
          message: 'PAN and Aadhaar numbers are required'
        });
      }

      const user = await User.findById(req.user.id);
      
      // Update KYC data
      user.kyc.panNumber = panNumber;
      user.kyc.aadhaarNumber = aadhaarNumber;
      user.kyc.submittedAt = new Date();
      user.kyc.isVerified = false;

      // Add uploaded files
      if (files.panCard) {
        user.kyc.documents.push({
          type: 'pan',
          filename: files.panCard[0].filename,
          url: `/uploads/kyc/${files.panCard[0].filename}`
        });
      }

      if (files.aadhaarCard) {
        user.kyc.documents.push({
          type: 'aadhaar',
          filename: files.aadhaarCard[0].filename,
          url: `/uploads/kyc/${files.aadhaarCard[0].filename}`
        });
      }

      if (files.bankStatement) {
        user.kyc.documents.push({
          type: 'bank_statement',
          filename: files.bankStatement[0].filename,
          url: `/uploads/kyc/${files.bankStatement[0].filename}`
        });
      }

      await user.save();

      res.json({
        success: true,
        message: 'KYC documents uploaded successfully. Verification pending.',
        data: {
          kyc: user.kyc
        }
      });
    });
  } catch (error) {
    console.error('KYC upload error:', error);
    res.status(500).json({
      success: false,
      message: 'KYC upload failed',
      error: error.message
    });
  }
};

// @desc    Get user dashboard data
// @route   GET /api/users/dashboard
// @access  Private
const getDashboard = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user with wallet info
    const user = await User.findById(userId).select('wallet referralCode');

    // Get recent transactions
    const transactions = await Transaction.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('investment', 'amount plan')
      .populate('referredUser', 'name email');

    // Get active investments
    const activeInvestments = await Investment.find({
      user: userId,
      status: 'active'
    }).populate('plan', 'name tier amount duration returnPercentage');

    // Get total referral count
    const referralCount = await User.countDocuments({ referredBy: userId });

    // Get monthly income data for charts
    const currentMonth = new Date();
    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);

    const monthlyIncome = await Transaction.aggregate([
      {
        $match: {
          user: userId,
          type: { $in: ['referral_bonus', 'group_income', 'return'] },
          status: 'completed',
          createdAt: { $gte: currentMonth }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          totalIncome: { $sum: '$amount' }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);

    res.json({
      success: true,
      data: {
        wallet: user.wallet,
        referralCode: user.referralCode,
        recentTransactions: transactions,
        activeInvestments: activeInvestments,
        referralCount,
        monthlyIncome
      }
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard data',
      error: error.message
    });
  }
};

// @desc    Get referral tree
// @route   GET /api/users/referrals
// @access  Private
const getReferralTree = async (req, res) => {
  try {
    const userId = req.user.id;
    const { level = 5 } = req.query;

    const buildReferralTree = async (userId, currentLevel = 1, maxLevel = 5) => {
      if (currentLevel > maxLevel) return null;

      const user = await User.findById(userId).select('name email referralCode createdAt');
      if (!user) return null;

      const directReferrals = await User.find({ referredBy: userId })
        .select('name email referralCode createdAt')
        .sort({ createdAt: -1 });

      const referrals = await Promise.all(
        directReferrals.map(async (referral) => {
          const subReferrals = await buildReferralTree(
            referral._id,
            currentLevel + 1,
            maxLevel
          );
          return {
            ...referral.toObject(),
            referrals: subReferrals
          };
        })
      );

      return {
        ...user.toObject(),
        referrals
      };
    };

    const referralTree = await buildReferralTree(userId, 1, parseInt(level));

    res.json({
      success: true,
      data: { referralTree }
    });
  } catch (error) {
    console.error('Referral tree error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get referral tree',
      error: error.message
    });
  }
};

// @desc    Get transaction history
// @route   GET /api/users/transactions
// @access  Private
const getTransactions = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 20, type, status } = req.query;

    const query = { user: userId };
    if (type) query.type = type;
    if (status) query.status = status;

    const transactions = await Transaction.find(query)
      .populate('investment', 'amount plan')
      .populate('referredUser', 'name email')
      .populate('withdrawalRequest', 'amount status')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Transaction.countDocuments(query);

    res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          current: parseInt(page),
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transactions',
      error: error.message
    });
  }
};

// @desc    Change password
// @route   PUT /api/users/change-password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id).select('+password');

    // Check current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Password change failed',
      error: error.message
    });
  }
};

module.exports = {
  upload,
  getProfile,
  updateProfile,
  uploadKYC,
  getDashboard,
  getReferralTree,
  getTransactions,
  changePassword
};
