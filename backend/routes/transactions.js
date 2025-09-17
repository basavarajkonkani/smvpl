const express = require('express');
const { body } = require('express-validator');
const {
  createWithdrawalRequest,
  getWithdrawalRequests,
  getWithdrawalRequest,
  cancelWithdrawalRequest,
  getTransactionSummary
} = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');
const { withdrawalLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// All routes are protected
router.use(protect);

// @route   POST /api/transactions/withdraw
// @desc    Create withdrawal request
// @access  Private
router.post('/withdraw', [
  withdrawalLimiter,
  body('amount')
    .isNumeric()
    .isFloat({ min: 100 })
    .withMessage('Amount must be at least ₹100'),
  body('paymentMethod')
    .isIn(['upi', 'bank_transfer', 'wallet'])
    .withMessage('Invalid payment method'),
  body('paymentDetails')
    .isObject()
    .withMessage('Payment details are required')
], createWithdrawalRequest);

// @route   GET /api/transactions/withdrawals
// @desc    Get withdrawal requests
// @access  Private
router.get('/withdrawals', getWithdrawalRequests);

// @route   GET /api/transactions/withdrawals/:id
// @desc    Get single withdrawal request
// @access  Private
router.get('/withdrawals/:id', getWithdrawalRequest);

// @route   PUT /api/transactions/withdrawals/:id/cancel
// @desc    Cancel withdrawal request
// @access  Private
router.put('/withdrawals/:id/cancel', cancelWithdrawalRequest);

// @route   GET /api/transactions/summary
// @desc    Get transaction summary
// @access  Private
router.get('/summary', getTransactionSummary);

module.exports = router;
