const express = require('express');
const { body } = require('express-validator');
const {
  getProfile,
  updateProfile,
  uploadKYC,
  getDashboard,
  getReferralTree,
  getTransactions,
  changePassword
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { upload } = require('../controllers/userController');

const router = express.Router();

// All routes are protected
router.use(protect);

// @route   GET /api/users/profile
// @desc    Get user profile
// @access  Private
router.get('/profile', getProfile);

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('phone')
    .optional()
    .isMobilePhone('en-IN')
    .withMessage('Please provide a valid Indian phone number')
], updateProfile);

// @route   POST /api/users/kyc
// @desc    Upload KYC documents
// @access  Private
router.post('/kyc', uploadKYC);

// @route   GET /api/users/dashboard
// @desc    Get user dashboard data
// @access  Private
router.get('/dashboard', getDashboard);

// @route   GET /api/users/referrals
// @desc    Get referral tree
// @access  Private
router.get('/referrals', getReferralTree);

// @route   GET /api/users/transactions
// @desc    Get transaction history
// @access  Private
router.get('/transactions', getTransactions);

// @route   PUT /api/users/change-password
// @desc    Change password
// @access  Private
router.put('/change-password', [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters long')
], changePassword);

module.exports = router;
