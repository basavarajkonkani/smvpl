const mongoose = require('mongoose');

const investmentPlanSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Plan name is required'],
    unique: true
  },
  tier: {
    type: String,
    enum: ['Bronze', 'Silver', 'Gold', 'Platinum'],
    required: true
  },
  amount: {
    type: Number,
    required: [true, 'Investment amount is required'],
    min: [0, 'Amount must be positive']
  },
  duration: {
    type: Number,
    required: [true, 'Duration in days is required'],
    min: [1, 'Duration must be at least 1 day']
  },
  returnPercentage: {
    type: Number,
    required: [true, 'Return percentage is required'],
    min: [0, 'Return percentage must be positive'],
    max: [100, 'Return percentage cannot exceed 100%']
  },
  referralCommission: [{
    level: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    }
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  description: String,
  features: [String],
  minWithdrawal: {
    type: Number,
    default: 100
  },
  maxWithdrawal: Number,
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Index for performance
investmentPlanSchema.index({ tier: 1 });
investmentPlanSchema.index({ isActive: 1 });

module.exports = mongoose.model('InvestmentPlan', investmentPlanSchema);
