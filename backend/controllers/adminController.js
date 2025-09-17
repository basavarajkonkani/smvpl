const User = require('../models/User');
const Investment = require('../models/Investment');
const InvestmentPlan = require('../models/InvestmentPlan');
const Transaction = require('../models/Transaction');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const SupportTicket = require('../models/SupportTicket');
const { validationResult } = require('express-validator');

// @desc    Get admin dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private (Admin only)
const getDashboardStats = async (req, res) => {
  try {
    // Get total users
    const totalUsers = await User.countDocuments({ role: 'user' });
    const activeUsers = await User.countDocuments({ 
      role: 'user', 
      isActive: true,
      lastLogin: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });

    // Get total investments
    const totalInvestments = await Investment.countDocuments();
    const activeInvestments = await Investment.countDocuments({ status: 'active' });
    const totalInvestmentAmount = await Investment.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Get pending withdrawals
    const pendingWithdrawals = await WithdrawalRequest.countDocuments({ 
      status: { $in: ['pending', 'processing'] } 
    });
    const pendingWithdrawalAmount = await WithdrawalRequest.aggregate([
      { $match: { status: { $in: ['pending', 'processing'] } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Get total transactions
    const totalTransactions = await Transaction.countDocuments();
    const completedTransactions = await Transaction.countDocuments({ status: 'completed' });

    // Get recent activities
    const recentUsers = await User.find({ role: 'user' })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email createdAt');

    const recentInvestments = await Investment.find()
      .populate('user', 'name email')
      .populate('plan', 'name tier')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentWithdrawals = await WithdrawalRequest.find()
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get monthly revenue data
    const monthlyRevenue = await Transaction.aggregate([
      {
        $match: {
          type: 'investment',
          status: 'completed',
          createdAt: { $gte: new Date(Date.now() - 12 * 30 * 24 * 60 * 60 * 1000) }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          revenue: { $sum: '$amount' }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          totalUsers,
          activeUsers,
          totalInvestments,
          activeInvestments,
          totalInvestmentAmount: totalInvestmentAmount[0]?.total || 0,
          pendingWithdrawals,
          pendingWithdrawalAmount: pendingWithdrawalAmount[0]?.total || 0,
          totalTransactions,
          completedTransactions
        },
        recentActivities: {
          users: recentUsers,
          investments: recentInvestments,
          withdrawals: recentWithdrawals
        },
        monthlyRevenue
      }
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard stats',
      error: error.message
    });
  }
};

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private (Admin only)
const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, role, status } = req.query;

    const query = { role: 'user' };
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    const users = await User.find(query)
      .populate('referredBy', 'name email referralCode')
      .select('-password -twoFactorSecret')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          current: parseInt(page),
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users',
      error: error.message
    });
  }
};

// @desc    Get single user
// @route   GET /api/admin/users/:id
// @access  Private (Admin only)
const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('referredBy', 'name email referralCode')
      .select('-password -twoFactorSecret');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get user's investments
    const investments = await Investment.find({ user: user._id })
      .populate('plan', 'name tier amount returnPercentage')
      .sort({ createdAt: -1 });

    // Get user's transactions
    const transactions = await Transaction.find({ user: user._id })
      .sort({ createdAt: -1 })
      .limit(20);

    // Get user's referral tree
    const referralCount = await User.countDocuments({ referredBy: user._id });

    res.json({
      success: true,
      data: {
        user,
        investments,
        transactions,
        referralCount
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user',
      error: error.message
    });
  }
};

// @desc    Update user status
// @route   PUT /api/admin/users/:id/status
// @access  Private (Admin only)
const updateUserStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const userId = req.params.id;

    const user = await User.findByIdAndUpdate(
      userId,
      { isActive: status === 'active' },
      { new: true }
    ).select('-password -twoFactorSecret');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: `User ${status === 'active' ? 'activated' : 'deactivated'} successfully`,
      data: { user }
    });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user status',
      error: error.message
    });
  }
};

// @desc    Verify user KYC
// @route   PUT /api/admin/users/:id/kyc
// @access  Private (Admin only)
const verifyUserKYC = async (req, res) => {
  try {
    const { status, notes } = req.body;
    const userId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.kyc.isVerified = status === 'approved';
    user.kyc.verifiedAt = new Date();
    if (notes) user.kyc.notes = notes;

    await user.save();

    res.json({
      success: true,
      message: `KYC ${status === 'approved' ? 'approved' : 'rejected'} successfully`,
      data: { kyc: user.kyc }
    });
  } catch (error) {
    console.error('Verify KYC error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify KYC',
      error: error.message
    });
  }
};

// @desc    Adjust user balance
// @route   PUT /api/admin/users/:id/balance
// @access  Private (Super Admin only)
const adjustUserBalance = async (req, res) => {
  try {
    const { amount, type, description } = req.body;
    const userId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update user balance
    const balanceUpdate = type === 'add' ? amount : -amount;
    user.wallet.balance += balanceUpdate;
    await user.save();

    // Create transaction record
    const transaction = await Transaction.create({
      user: userId,
      type: 'bonus',
      amount: balanceUpdate,
      status: 'completed',
      description: description || `Admin ${type === 'add' ? 'credit' : 'debit'}`,
      reference: `ADMIN_${Date.now()}`,
      paymentMethod: 'manual',
      processedBy: req.user.id
    });

    res.json({
      success: true,
      message: `Balance ${type === 'add' ? 'added' : 'deducted'} successfully`,
      data: {
        newBalance: user.wallet.balance,
        transaction: {
          id: transaction._id,
          amount: transaction.amount,
          type: transaction.type,
          description: transaction.description
        }
      }
    });
  } catch (error) {
    console.error('Adjust balance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to adjust balance',
      error: error.message
    });
  }
};

// @desc    Get withdrawal requests
// @route   GET /api/admin/withdrawals
// @access  Private (Admin only)
const getWithdrawalRequests = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;

    const query = {};
    if (status) query.status = status;

    const withdrawals = await WithdrawalRequest.find(query)
      .populate('user', 'name email phone')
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

// @desc    Process withdrawal request
// @route   PUT /api/admin/withdrawals/:id/process
// @access  Private (Admin only)
const processWithdrawalRequest = async (req, res) => {
  try {
    const { status, notes } = req.body;
    const withdrawalId = req.params.id;

    const withdrawal = await WithdrawalRequest.findById(withdrawalId)
      .populate('user', 'name email wallet');

    if (!withdrawal) {
      return res.status(404).json({
        success: false,
        message: 'Withdrawal request not found'
      });
    }

    if (withdrawal.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Withdrawal request has already been processed'
      });
    }

    // Update withdrawal status
    withdrawal.status = status;
    withdrawal.processedBy = req.user.id;
    withdrawal.processedAt = new Date();
    if (notes) withdrawal.notes = notes;

    await withdrawal.save();

    // Update transaction status
    const transaction = await Transaction.findOneAndUpdate(
      { withdrawalRequest: withdrawalId },
      { 
        status: status === 'approved' ? 'completed' : 'failed',
        processedBy: req.user.id,
        processedAt: new Date(),
        notes
      },
      { new: true }
    );

    // If approved, deduct from user's wallet
    if (status === 'approved') {
      await User.findByIdAndUpdate(withdrawal.user._id, {
        $inc: { 'wallet.balance': -withdrawal.amount }
      });
    }

    res.json({
      success: true,
      message: `Withdrawal request ${status} successfully`,
      data: {
        withdrawal: {
          id: withdrawal._id,
          status: withdrawal.status,
          processedAt: withdrawal.processedAt
        },
        transaction: {
          id: transaction._id,
          status: transaction.status
        }
      }
    });
  } catch (error) {
    console.error('Process withdrawal error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process withdrawal request',
      error: error.message
    });
  }
};

// @desc    Get investment plans
// @route   GET /api/admin/plans
// @access  Private (Admin only)
const getInvestmentPlans = async (req, res) => {
  try {
    const plans = await InvestmentPlan.find()
      .populate('createdBy', 'name email')
      .sort({ amount: 1 });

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

// @desc    Create investment plan
// @route   POST /api/admin/plans
// @access  Private (Super Admin only)
const createInvestmentPlan = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const planData = {
      ...req.body,
      createdBy: req.user.id
    };

    const plan = await InvestmentPlan.create(planData);

    res.status(201).json({
      success: true,
      message: 'Investment plan created successfully',
      data: { plan }
    });
  } catch (error) {
    console.error('Create plan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create investment plan',
      error: error.message
    });
  }
};

// @desc    Update investment plan
// @route   PUT /api/admin/plans/:id
// @access  Private (Super Admin only)
const updateInvestmentPlan = async (req, res) => {
  try {
    const plan = await InvestmentPlan.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Investment plan not found'
      });
    }

    res.json({
      success: true,
      message: 'Investment plan updated successfully',
      data: { plan }
    });
  } catch (error) {
    console.error('Update plan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update investment plan',
      error: error.message
    });
  }
};

module.exports = {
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
};
