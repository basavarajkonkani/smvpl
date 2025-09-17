const express = require('express');
const { body } = require('express-validator');
const {
  getInvestmentPlans,
  getInvestmentPlan,
  createInvestmentOrder,
  verifyInvestmentPayment,
  getMyInvestments,
  getInvestment
} = require('../controllers/investmentController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/investments/plans
// @desc    Get all investment plans
// @access  Public
router.get('/plans', getInvestmentPlans);

// @route   GET /api/investments/plans/:id
// @desc    Get single investment plan
// @access  Public
router.get('/plans/:id', getInvestmentPlan);

// @route   POST /api/investments/create-order
// @desc    Create investment order
// @access  Private
router.post('/create-order', [
  protect,
  body('planId')
    .isMongoId()
    .withMessage('Please provide a valid plan ID')
], createInvestmentOrder);

// @route   POST /api/investments/verify-payment
// @desc    Verify investment payment
// @access  Private
router.post('/verify-payment', [
  protect,
  body('razorpay_order_id')
    .notEmpty()
    .withMessage('Razorpay order ID is required'),
  body('razorpay_payment_id')
    .notEmpty()
    .withMessage('Razorpay payment ID is required'),
  body('razorpay_signature')
    .notEmpty()
    .withMessage('Razorpay signature is required')
], verifyInvestmentPayment);

// @route   GET /api/investments/my-investments
// @desc    Get user investments
// @access  Private
router.get('/my-investments', protect, getMyInvestments);

// @route   GET /api/investments/:id
// @desc    Get single investment
// @access  Private
router.get('/:id', protect, getInvestment);

module.exports = router;
