# SMVPL Investment Platform

A full-stack MERN web application for an investment + referral income platform with multi-tier investment plans, referral system, and comprehensive admin panel.

## Features

### User Features
- **User Registration/Login** with email and phone verification
- **Multi-tier Investment Plans** (Bronze ₹399, Silver ₹999, Gold ₹2999, Platinum ₹9999)
- **5-Level Referral System** with commission distribution (10%, 5%, 3%, 2%, 1%)
- **Razorpay Integration** for secure payments (UPI, cards, net banking)
- **Wallet System** with balance tracking and transaction history
- **Withdrawal System** with auto-approval for amounts < ₹500
- **KYC Upload** for investments above ₹10,000
- **2FA Security** with TOTP authentication
- **Dashboard** with income charts and analytics
- **Referral Tree Visualization**
- **Support Ticket System**

### Admin Features
- **Multi-role Admin System** (Super Admin, Manager, Support)
- **User Management** with approval/rejection capabilities
- **Transaction Management** and withdrawal processing
- **Investment Plan Management** with configurable settings
- **Analytics Dashboard** with comprehensive reporting
- **Referral Tree Management**
- **Support Ticket Management**
- **Manual Balance Adjustments**

## Tech Stack

### Backend
- **Node.js** with Express.js
- **MongoDB** with Mongoose ODM
- **JWT** for authentication
- **Razorpay** for payment processing
- **Nodemailer** for email notifications
- **Speakeasy** for 2FA
- **Multer** for file uploads
- **Express Rate Limiting** for security

### Frontend
- **React.js** with TypeScript
- **TailwindCSS** for styling
- **Chart.js** for data visualization
- **React Router** for navigation
- **Axios** for API calls
- **Heroicons** for icons

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- MongoDB
- Razorpay account

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```

4. Update the `.env` file with your configuration:
```env
MONGODB_URI=mongodb://localhost:27017/smvpl
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRE=7d
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000
```

5. Start the backend server:
```bash
npm run dev
```

The backend will be available at `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```

4. Update the `.env` file:
```env
REACT_APP_API_URL=http://localhost:5000/api
```

5. Start the frontend development server:
```bash
npm start
```

The frontend will be available at `http://localhost:3000`

## Default Admin Account

After running the backend for the first time, a super admin account will be created:

- **Email:** admin@smvpl.com
- **Password:** admin123

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/verify-email` - Email verification
- `POST /api/auth/forgot-password` - Password reset request
- `POST /api/auth/reset-password` - Password reset
- `POST /api/auth/setup-2fa` - Setup 2FA
- `POST /api/auth/verify-2fa` - Verify 2FA
- `GET /api/auth/me` - Get current user

### User Management
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile
- `POST /api/users/kyc` - Upload KYC documents
- `GET /api/users/dashboard` - Get dashboard data
- `GET /api/users/referrals` - Get referral tree
- `GET /api/users/transactions` - Get transaction history

### Investments
- `GET /api/investments/plans` - Get investment plans
- `POST /api/investments/create-order` - Create investment order
- `POST /api/investments/verify-payment` - Verify payment
- `GET /api/investments/my-investments` - Get user investments

### Transactions
- `POST /api/transactions/withdraw` - Create withdrawal request
- `GET /api/transactions/withdrawals` - Get withdrawal requests
- `GET /api/transactions/summary` - Get transaction summary

### Admin
- `GET /api/admin/dashboard` - Get admin dashboard stats
- `GET /api/admin/users` - Get all users
- `PUT /api/admin/users/:id/status` - Update user status
- `PUT /api/admin/users/:id/kyc` - Verify user KYC
- `PUT /api/admin/users/:id/balance` - Adjust user balance
- `GET /api/admin/withdrawals` - Get withdrawal requests
- `PUT /api/admin/withdrawals/:id/process` - Process withdrawal
- `GET /api/admin/plans` - Get investment plans
- `POST /api/admin/plans` - Create investment plan
- `PUT /api/admin/plans/:id` - Update investment plan

### Support
- `POST /api/support/tickets` - Create support ticket
- `GET /api/support/tickets` - Get user tickets
- `POST /api/support/tickets/:id/messages` - Add message to ticket
- `GET /api/support/admin/tickets` - Get all tickets (Admin)

## Security Features

- **JWT Authentication** with refresh tokens
- **2FA Support** using TOTP
- **Rate Limiting** to prevent abuse
- **Input Validation** and sanitization
- **Password Hashing** with bcrypt
- **Account Lockout** after failed attempts
- **CORS Protection**
- **Helmet.js** for security headers

## Database Schema

### Users
- Personal information (name, email, phone)
- Authentication data (password, 2FA secret)
- Wallet information (balance, referral income, etc.)
- KYC documents and verification status
- Referral relationships

### Investments
- Investment details (amount, plan, status)
- Payment information (Razorpay integration)
- Return calculations and processing

### Transactions
- Transaction history with types and status
- Payment method and reference tracking
- Referral commission tracking

### Investment Plans
- Plan configuration (tier, amount, duration)
- Return percentage and referral commissions
- Active status and features

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the ISC License.

## Support

For support, email support@smvpl.com or create a support ticket in the application.
