const SupportTicket = require('../models/SupportTicket');
const User = require('../models/User');
const { validationResult } = require('express-validator');

// @desc    Create support ticket
// @route   POST /api/support/tickets
// @access  Private
const createTicket = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { subject, description, category, priority } = req.body;
    const userId = req.user.id;

    const ticket = await SupportTicket.create({
      user: userId,
      subject,
      description,
      category,
      priority
    });

    res.status(201).json({
      success: true,
      message: 'Support ticket created successfully',
      data: { ticket }
    });
  } catch (error) {
    console.error('Create ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create support ticket',
      error: error.message
    });
  }
};

// @desc    Get user's support tickets
// @route   GET /api/support/tickets
// @access  Private
const getUserTickets = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10, status, category } = req.query;

    const query = { user: userId };
    if (status) query.status = status;
    if (category) query.category = category;

    const tickets = await SupportTicket.find(query)
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await SupportTicket.countDocuments(query);

    res.json({
      success: true,
      data: {
        tickets,
        pagination: {
          current: parseInt(page),
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get support tickets',
      error: error.message
    });
  }
};

// @desc    Get single support ticket
// @route   GET /api/support/tickets/:id
// @access  Private
const getTicket = async (req, res) => {
  try {
    const ticket = await SupportTicket.findOne({
      _id: req.params.id,
      user: req.user.id
    })
      .populate('user', 'name email')
      .populate('assignedTo', 'name email')
      .populate('messages.sender', 'name email role');

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    res.json({
      success: true,
      data: { ticket }
    });
  } catch (error) {
    console.error('Get ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get support ticket',
      error: error.message
    });
  }
};

// @desc    Add message to ticket
// @route   POST /api/support/tickets/:id/messages
// @access  Private
const addMessage = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { message } = req.body;
    const ticketId = req.params.id;
    const userId = req.user.id;

    const ticket = await SupportTicket.findOne({
      _id: ticketId,
      user: userId
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    if (ticket.status === 'closed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot add message to closed ticket'
      });
    }

    // Add message
    ticket.messages.push({
      sender: userId,
      message,
      isAdmin: req.user.role !== 'user'
    });

    // Update ticket status if user is responding
    if (req.user.role === 'user' && ticket.status === 'resolved') {
      ticket.status = 'open';
    }

    await ticket.save();

    res.json({
      success: true,
      message: 'Message added successfully',
      data: {
        message: ticket.messages[ticket.messages.length - 1]
      }
    });
  } catch (error) {
    console.error('Add message error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add message',
      error: error.message
    });
  }
};

// @desc    Close support ticket
// @route   PUT /api/support/tickets/:id/close
// @access  Private
const closeTicket = async (req, res) => {
  try {
    const ticketId = req.params.id;
    const userId = req.user.id;

    const ticket = await SupportTicket.findOne({
      _id: ticketId,
      user: userId
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    if (ticket.status === 'closed') {
      return res.status(400).json({
        success: false,
        message: 'Ticket is already closed'
      });
    }

    ticket.status = 'closed';
    ticket.closedAt = new Date();
    await ticket.save();

    res.json({
      success: true,
      message: 'Ticket closed successfully'
    });
  } catch (error) {
    console.error('Close ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to close ticket',
      error: error.message
    });
  }
};

// @desc    Get all support tickets (Admin)
// @route   GET /api/support/admin/tickets
// @access  Private (Admin only)
const getAllTickets = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, category, priority, assignedTo } = req.query;

    const query = {};
    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;
    if (assignedTo) query.assignedTo = assignedTo;

    const tickets = await SupportTicket.find(query)
      .populate('user', 'name email phone')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await SupportTicket.countDocuments(query);

    res.json({
      success: true,
      data: {
        tickets,
        pagination: {
          current: parseInt(page),
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get all tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get support tickets',
      error: error.message
    });
  }
};

// @desc    Assign ticket (Admin)
// @route   PUT /api/support/admin/tickets/:id/assign
// @access  Private (Admin only)
const assignTicket = async (req, res) => {
  try {
    const { assignedTo } = req.body;
    const ticketId = req.params.id;

    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    // Verify assigned user is admin
    const assignedUser = await User.findById(assignedTo);
    if (!assignedUser || assignedUser.role === 'user') {
      return res.status(400).json({
        success: false,
        message: 'Invalid admin user for assignment'
      });
    }

    ticket.assignedTo = assignedTo;
    ticket.status = 'in_progress';
    await ticket.save();

    res.json({
      success: true,
      message: 'Ticket assigned successfully',
      data: { ticket }
    });
  } catch (error) {
    console.error('Assign ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to assign ticket',
      error: error.message
    });
  }
};

// @desc    Resolve ticket (Admin)
// @route   PUT /api/support/admin/tickets/:id/resolve
// @access  Private (Admin only)
const resolveTicket = async (req, res) => {
  try {
    const { message } = req.body;
    const ticketId = req.params.id;

    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    ticket.status = 'resolved';
    ticket.resolvedAt = new Date();

    if (message) {
      ticket.messages.push({
        sender: req.user.id,
        message,
        isAdmin: true
      });
    }

    await ticket.save();

    res.json({
      success: true,
      message: 'Ticket resolved successfully',
      data: { ticket }
    });
  } catch (error) {
    console.error('Resolve ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resolve ticket',
      error: error.message
    });
  }
};

module.exports = {
  createTicket,
  getUserTickets,
  getTicket,
  addMessage,
  closeTicket,
  getAllTickets,
  assignTicket,
  resolveTicket
};
