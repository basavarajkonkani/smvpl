const mongoose = require('mongoose');

const investmentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  plan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'InvestmentPlan',
    required: true
  },
  amount: {
    type: Number,
    required: [true, 'Investment amount is required'],
    min: [0, 'Investment amount must be positive']
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'completed', 'cancelled'],
    default: 'pending'
  },
  paymentId: {
    type: String,
    required: true
  },
  razorpayOrderId: String,
  razorpayPaymentId: String,
  razorpaySignature: String,
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: Date,
  expectedReturn: {
    type: Number,
    required: true
  },
  actualReturn: {
    type: Number,
    default: 0
  },
  isReturnProcessed: {
    type: Boolean,
    default: false
  },
  returnProcessedAt: Date,
  notes: String
}, {
  timestamps: true
});

// Index for performance
investmentSchema.index({ user: 1 });
investmentSchema.index({ status: 1 });
investmentSchema.index({ startDate: 1 });

module.exports = mongoose.model('Investment', investmentSchema);
