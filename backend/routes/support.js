const express = require('express');
const { body } = require('express-validator');
const {
  createTicket,
  getUserTickets,
  getTicket,
  addMessage,
  closeTicket,
  getAllTickets,
  assignTicket,
  resolveTicket
} = require('../controllers/supportController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/support/tickets
// @desc    Create support ticket
// @access  Private
router.post('/tickets', [
  protect,
  body('subject')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Subject must be between 5 and 200 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('category')
    .isIn(['general', 'investment', 'withdrawal', 'referral', 'technical', 'kyc', 'other'])
    .withMessage('Invalid category'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority')
], createTicket);

// @route   GET /api/support/tickets
// @desc    Get user's support tickets
// @access  Private
router.get('/tickets', protect, getUserTickets);

// @route   GET /api/support/tickets/:id
// @desc    Get single support ticket
// @access  Private
router.get('/tickets/:id', protect, getTicket);

// @route   POST /api/support/tickets/:id/messages
// @desc    Add message to ticket
// @access  Private
router.post('/tickets/:id/messages', [
  protect,
  body('message')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters')
], addMessage);

// @route   PUT /api/support/tickets/:id/close
// @desc    Close support ticket
// @access  Private
router.put('/tickets/:id/close', protect, closeTicket);

// Admin routes
// @route   GET /api/support/admin/tickets
// @desc    Get all support tickets
// @access  Private (Admin only)
router.get('/admin/tickets', [
  protect,
  authorize('support', 'manager', 'super_admin')
], getAllTickets);

// @route   PUT /api/support/admin/tickets/:id/assign
// @desc    Assign ticket
// @access  Private (Admin only)
router.put('/admin/tickets/:id/assign', [
  protect,
  authorize('support', 'manager', 'super_admin'),
  body('assignedTo')
    .isMongoId()
    .withMessage('Please provide a valid user ID')
], assignTicket);

// @route   PUT /api/support/admin/tickets/:id/resolve
// @desc    Resolve ticket
// @access  Private (Admin only)
router.put('/admin/tickets/:id/resolve', [
  protect,
  authorize('support', 'manager', 'super_admin'),
  body('message')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Message cannot exceed 1000 characters')
], resolveTicket);

module.exports = router;
