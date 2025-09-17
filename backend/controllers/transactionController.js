const Transaction = require('../models/Transaction');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const User = require('../models/User');
const { validationResult } = require('express-validator');

// @desc    Create withdrawal request
// @route   POST /api/transactions/withdraw
// @access  Private
const createWithdrawalRequest = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { amount, paymentMethod, paymentDetails } = req.body;
    const userId = req.user.id;

    // Check minimum withdrawal amount
    if (amount < 100) {
      return res.status(400).json({
        success: false,
        message: 'Minimum withdrawal amount is ₹100'
      });
    }

    // Get user with wallet balance
    const user = await User.findById(userId);
    if (user.wallet.balance < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient wallet balance'
      });
    }

    // Check if user has pending withdrawal requests
    const pendingWithdrawal = await WithdrawalRequest.findOne({
      user: userId,
      status: { $in: ['pending', 'processing'] }
    });

    if (pendingWithdrawal) {
      return res.status(400).json({
        success: false,
        message: 'You already have a pending withdrawal request'
      });
    }

    // Create withdrawal request
    const withdrawalRequest = await WithdrawalRequest.create({
      user: userId,
      amount,
      paymentMethod,
      paymentDetails
    });

    // Create pending transaction
    const transaction = await Transaction.create({
      user: userId,
      type: 'withdrawal',
      amount: -amount, // Negative amount for withdrawal
      status: 'pending',
      description: `Withdrawal request of ₹${amount}`,
      reference: `WD_${withdrawalRequest._id}`,
      paymentMethod: 'manual',
      withdrawalRequest: withdrawalRequest._id
    });

    res.json({
      success: true,
      message: 'Withdrawal request created successfully',
      data: {
        withdrawalRequest: {
          id: withdrawalRequest._id,
          amount: withdrawalRequest.amount,
          status: withdrawalRequest.status,
          paymentMethod: withdrawalRequest.paymentMethod,
          createdAt: withdrawalRequest.createdAt
        },
        transaction: {
          id: transaction._id,
          amount: transaction.amount,
          status: transaction.status
        }
      }
    });
  } catch (error) {
    console.error('Create withdrawal error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create withdrawal request',
      error: error.message
    });
  }
};

// @desc    Get withdrawal requests
// @route   GET /api/transactions/withdrawals
// @access  Private
const getWithdrawalRequests = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;

    const query = { user: userId };
    if (status) query.status = status;

    const withdrawals = await WithdrawalRequest.find(query)
      .populate('processedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await WithdrawalRequest.countDocuments(query);

    res.json({
      success: true,
      data: {
        withdrawals,
        pagination: {
          current: parseInt(page),
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get withdrawals error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get withdrawal requests',
      error: error.message
    });
  }
};

// @desc    Get single withdrawal request
// @route   GET /api/transactions/withdrawals/:id
// @access  Private
const getWithdrawalRequest = async (req, res) => {
  try {
    const withdrawal = await WithdrawalRequest.findOne({
      _id: req.params.id,
      user: req.user.id
    }).populate('processedBy', 'name email');

    if (!withdrawal) {
      return res.status(404).json({
        success: false,
        message: 'Withdrawal request not found'
      });
    }

    res.json({
      success: true,
      data: { withdrawal }
    });
  } catch (error) {
    console.error('Get withdrawal error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get withdrawal request',
      error: error.message
    });
  }
};

// @desc    Cancel withdrawal request
// @route   PUT /api/transactions/withdrawals/:id/cancel
// @access  Private
const cancelWithdrawalRequest = async (req, res) => {
  try {
    const withdrawal = await WithdrawalRequest.findOne({
      _id: req.params.id,
      user: req.user.id,
      status: 'pending'
    });

    if (!withdrawal) {
      return res.status(404).json({
        success: false,
        message: 'Withdrawal request not found or cannot be cancelled'
      });
    }

    // Update withdrawal status
    withdrawal.status = 'cancelled';
    await withdrawal.save();

    // Update transaction status
    await Transaction.findOneAndUpdate(
      { withdrawalRequest: withdrawal._id },
      { status: 'cancelled' }
    );

    res.json({
      success: true,
      message: 'Withdrawal request cancelled successfully'
    });
  } catch (error) {
    console.error('Cancel withdrawal error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel withdrawal request',
      error: error.message
    });
  }
};

// @desc    Get transaction summary
// @route   GET /api/transactions/summary
// @access  Private
const getTransactionSummary = async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = '30' } = req.query; // days

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    // Get transaction summary
    const summary = await Transaction.aggregate([
      {
        $match: {
          user: userId,
          status: 'completed',
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$type',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Get monthly income data
    const monthlyData = await Transaction.aggregate([
      {
        $match: {
          user: userId,
          type: { $in: ['referral_bonus', 'group_income', 'return'] },
          status: 'completed',
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          totalIncome: { $sum: '$amount' }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 }
      }
    ]);

    res.json({
      success: true,
      data: {
        summary,
        monthlyData
      }
    });
  } catch (error) {
    console.error('Transaction summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transaction summary',
      error: error.message
    });
  }
};

module.exports = {
  createWithdrawalRequest,
  getWithdrawalRequests,
  getWithdrawalRequest,
  cancelWithdrawalRequest,
  getTransactionSummary
};
