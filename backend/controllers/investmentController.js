const Investment = require('../models/Investment');
const InvestmentPlan = require('../models/InvestmentPlan');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { createOrder, verifyPayment } = require('../utils/razorpay');
const { validationResult } = require('express-validator');

// @desc    Get all investment plans
// @route   GET /api/investments/plans
// @access  Public
const getInvestmentPlans = async (req, res) => {
  try {
    const plans = await InvestmentPlan.find({ isActive: true })
      .sort({ amount: 1 })
      .select('-createdBy');

    res.json({
      success: true,
      data: { plans }
    });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get investment plans',
      error: error.message
    });
  }
};

// @desc    Get single investment plan
// @route   GET /api/investments/plans/:id
// @access  Public
const getInvestmentPlan = async (req, res) => {
  try {
    const plan = await InvestmentPlan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Investment plan not found'
      });
    }

    res.json({
      success: true,
      data: { plan }
    });
  } catch (error) {
    console.error('Get plan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get investment plan',
      error: error.message
    });
  }
};

// @desc    Create investment order
// @route   POST /api/investments/create-order
// @access  Private
const createInvestmentOrder = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { planId } = req.body;
    const userId = req.user.id;

    // Get investment plan
    const plan = await InvestmentPlan.findById(planId);
    if (!plan || !plan.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Investment plan not found or inactive'
      });
    }

    // Check if user has sufficient balance (if paying from wallet)
    const user = await User.findById(userId);
    if (user.wallet.balance < plan.amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient wallet balance'
      });
    }

    // Create Razorpay order
    const orderResult = await createOrder(
      plan.amount,
      'INR',
      `INV_${Date.now()}_${userId}`
    );

    if (!orderResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to create payment order',
        error: orderResult.error
      });
    }

    // Create investment record
    const investment = await Investment.create({
      user: userId,
      plan: planId,
      amount: plan.amount,
      paymentId: orderResult.order.id,
      razorpayOrderId: orderResult.order.id,
      expectedReturn: (plan.amount * plan.returnPercentage) / 100,
      endDate: new Date(Date.now() + plan.duration * 24 * 60 * 60 * 1000)
    });

    res.json({
      success: true,
      message: 'Investment order created successfully',
      data: {
        order: orderResult.order,
        investment: {
          id: investment._id,
          amount: investment.amount,
          expectedReturn: investment.expectedReturn,
          endDate: investment.endDate
        }
      }
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create investment order',
      error: error.message
    });
  }
};

// @desc    Verify investment payment
// @route   POST /api/investments/verify-payment
// @access  Private
const verifyInvestmentPayment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const userId = req.user.id;

    // Verify payment signature
    const paymentVerification = verifyPayment(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!paymentVerification.success) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed'
      });
    }

    // Find investment
    const investment = await Investment.findOne({
      razorpayOrderId: razorpay_order_id,
      user: userId,
      status: 'pending'
    }).populate('plan');

    if (!investment) {
      return res.status(404).json({
        success: false,
        message: 'Investment not found'
      });
    }

    // Update investment status
    investment.status = 'active';
    investment.razorpayPaymentId = razorpay_payment_id;
    investment.razorpaySignature = razorpay_signature;
    await investment.save();

    // Create transaction record
    const transaction = await Transaction.create({
      user: userId,
      type: 'investment',
      amount: investment.amount,
      status: 'completed',
      description: `Investment in ${investment.plan.name} plan`,
      reference: `INV_${investment._id}`,
      paymentMethod: 'razorpay',
      paymentId: razorpay_payment_id,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      investment: investment._id
    });

    // Process referral commissions
    await processReferralCommissions(userId, investment.amount, investment.plan);

    res.json({
      success: true,
      message: 'Payment verified and investment activated successfully',
      data: {
        investment: {
          id: investment._id,
          amount: investment.amount,
          status: investment.status,
          expectedReturn: investment.expectedReturn,
          endDate: investment.endDate
        },
        transaction: {
          id: transaction._id,
          amount: transaction.amount,
          type: transaction.type,
          status: transaction.status
        }
      }
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Payment verification failed',
      error: error.message
    });
  }
};

// @desc    Get user investments
// @route   GET /api/investments/my-investments
// @access  Private
const getMyInvestments = async (req, res) => {
  try {
    const userId = req.user.id;
    const { status, page = 1, limit = 10 } = req.query;

    const query = { user: userId };
    if (status) query.status = status;

    const investments = await Investment.find(query)
      .populate('plan', 'name tier amount duration returnPercentage')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Investment.countDocuments(query);

    res.json({
      success: true,
      data: {
        investments,
        pagination: {
          current: parseInt(page),
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get investments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get investments',
      error: error.message
    });
  }
};

// @desc    Get single investment
// @route   GET /api/investments/:id
// @access  Private
const getInvestment = async (req, res) => {
  try {
    const investment = await Investment.findOne({
      _id: req.params.id,
      user: req.user.id
    }).populate('plan', 'name tier amount duration returnPercentage');

    if (!investment) {
      return res.status(404).json({
        success: false,
        message: 'Investment not found'
      });
    }

    res.json({
      success: true,
      data: { investment }
    });
  } catch (error) {
    console.error('Get investment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get investment',
      error: error.message
    });
  }
};

// Process referral commissions
const processReferralCommissions = async (userId, amount, plan) => {
  try {
    const user = await User.findById(userId).populate('referredBy');
    if (!user.referredBy) return;

    const referralChain = [];
    let currentUser = user.referredBy;

    // Build referral chain up to 5 levels
    for (let level = 1; level <= 5 && currentUser; level++) {
      referralChain.push({
        user: currentUser._id,
        level: level,
        commissionPercentage: plan.referralCommission.find(c => c.level === level)?.percentage || 0
      });

      currentUser = await User.findById(currentUser.referredBy);
    }

    // Process commissions for each level
    for (const referral of referralChain) {
      if (referral.commissionPercentage > 0) {
        const commissionAmount = (amount * referral.commissionPercentage) / 100;

        // Update referrer's wallet
        await User.findByIdAndUpdate(referral.user, {
          $inc: {
            'wallet.referralIncome': commissionAmount,
            'wallet.balance': commissionAmount
          }
        });

        // Create transaction record
        await Transaction.create({
          user: referral.user,
          type: 'referral_bonus',
          amount: commissionAmount,
          status: 'completed',
          description: `Referral commission from level ${referral.level}`,
          reference: `REF_${userId}_${Date.now()}`,
          referredUser: userId,
          level: referral.level
        });
      }
    }
  } catch (error) {
    console.error('Referral commission processing error:', error);
  }
};

module.exports = {
  getInvestmentPlans,
  getInvestmentPlan,
  createInvestmentOrder,
  verifyInvestmentPayment,
  getMyInvestments,
  getInvestment,
  processReferralCommissions
};