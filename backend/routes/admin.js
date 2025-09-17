const express = require('express');
const { body } = require('express-validator');
const {
  getDashboardStats,
  getUsers,
  getUser,
  updateUserStatus,
  verifyUserKYC,
  adjustUserBalance,
  getWithdrawalRequests,
  processWithdrawalRequest,
  getInvestmentPlans,
  createInvestmentPlan,
  updateInvestmentPlan
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes are protected and require admin access
router.use(protect);
router.use(authorize('support', 'manager', 'super_admin'));

// @route   GET /api/admin/dashboard
// @desc    Get admin dashboard stats
// @access  Private (Admin only)
router.get('/dashboard', getDashboardStats);

// @route   GET /api/admin/users
// @desc    Get all users
// @access  Private (Admin only)
router.get('/users', getUsers);

// @route   GET /api/admin/users/:id
// @desc    Get single user
// @access  Private (Admin only)
router.get('/users/:id', getUser);

// @route   PUT /api/admin/users/:id/status
// @desc    Update user status
// @access  Private (Admin only)
router.put('/users/:id/status', [
  body('status')
    .isIn(['active', 'inactive'])
    .withMessage('Status must be active or inactive')
], updateUserStatus);

// @route   PUT /api/admin/users/:id/kyc
// @desc    Verify user KYC
// @access  Private (Admin only)
router.put('/users/:id/kyc', [
  body('status')
    .isIn(['approved', 'rejected'])
    .withMessage('Status must be approved or rejected'),
  body('notes')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters')
], verifyUserKYC);

// @route   PUT /api/admin/users/:id/balance
// @desc    Adjust user balance
// @access  Private (Super Admin only)
router.put('/users/:id/balance', [
  authorize('super_admin'),
  body('amount')
    .isNumeric()
    .isFloat({ min: 0.01 })
    .withMessage('Amount must be a positive number'),
  body('type')
    .isIn(['add', 'subtract'])
    .withMessage('Type must be add or subtract'),
  body('description')
    .optional()
    .isLength({ max: 200 })
    .withMessage('Description cannot exceed 200 characters')
], adjustUserBalance);

// @route   GET /api/admin/withdrawals
// @desc    Get withdrawal requests
// @access  Private (Admin only)
router.get('/withdrawals', getWithdrawalRequests);

// @route   PUT /api/admin/withdrawals/:id/process
// @desc    Process withdrawal request
// @access  Private (Admin only)
router.put('/withdrawals/:id/process', [
  body('status')
    .isIn(['approved', 'rejected'])
    .withMessage('Status must be approved or rejected'),
  body('notes')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters')
], processWithdrawalRequest);

// @route   GET /api/admin/plans
// @desc    Get investment plans
// @access  Private (Admin only)
router.get('/plans', getInvestmentPlans);

// @route   POST /api/admin/plans
// @desc    Create investment plan
// @access  Private (Super Admin only)
router.post('/plans', [
  authorize('super_admin'),
  body('name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('tier')
    .isIn(['Bronze', 'Silver', 'Gold', 'Platinum'])
    .withMessage('Tier must be Bronze, Silver, Gold, or Platinum'),
  body('amount')
    .isNumeric()
    .isFloat({ min: 0.01 })
    .withMessage('Amount must be a positive number'),
  body('duration')
    .isNumeric()
    .isInt({ min: 1 })
    .withMessage('Duration must be a positive integer'),
  body('returnPercentage')
    .isNumeric()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Return percentage must be between 0 and 100'),
  body('referralCommission')
    .isArray({ min: 1, max: 5 })
    .withMessage('Referral commission must be an array with 1-5 items')
], createInvestmentPlan);

// @route   PUT /api/admin/plans/:id
// @desc    Update investment plan
// @access  Private (Super Admin only)
router.put('/plans/:id', [
  authorize('super_admin'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('tier')
    .optional()
    .isIn(['Bronze', 'Silver', 'Gold', 'Platinum'])
    .withMessage('Tier must be Bronze, Silver, Gold, or Platinum'),
  body('amount')
    .optional()
    .isNumeric()
    .isFloat({ min: 0.01 })
    .withMessage('Amount must be a positive number'),
  body('duration')
    .optional()
    .isNumeric()
    .isInt({ min: 1 })
    .withMessage('Duration must be a positive integer'),
  body('returnPercentage')
    .optional()
    .isNumeric()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Return percentage must be between 0 and 100')
], updateInvestmentPlan);

module.exports = router;
