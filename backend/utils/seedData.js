const User = require('../models/User');
const InvestmentPlan = require('../models/InvestmentPlan');

const seedSuperAdmin = async () => {
  try {
    // Check if super admin already exists
    const existingAdmin = await User.findOne({ role: 'super_admin' });
    if (existingAdmin) {
      console.log('Super admin already exists, skipping seed...');
      return existingAdmin;
    }

    // Create super admin with required referralCode
    const superAdmin = await User.create({
      name: 'Super Admin',
      email: 'admin@smvpl.com',
      phone: '9999999999',
      password: 'admin123',
      referralCode: 'ADMIN001', // Added required referralCode
      role: 'super_admin',
      isEmailVerified: true,
      isPhoneVerified: true,
      isActive: true,
      wallet: {
        balance: 0,
        bonus: 0,
        referralIncome: 0,
        groupIncome: 0
      }
    });

    console.log('Super admin created successfully');
    console.log('Email: admin@smvpl.com');
    console.log('Password: admin123');
    console.log('Referral Code: ADMIN001');
    return superAdmin;
  } catch (error) {
    console.error('Error creating super admin:', error);
    throw error;
  }
};

const seedInvestmentPlans = async (superAdminId) => {
  try {
    // Check if plans already exist
    const existingPlans = await InvestmentPlan.countDocuments();
    if (existingPlans > 0) {
      console.log('Investment plans already exist, skipping seed...');
      return;
    }

    // Create default investment plans with super admin as createdBy
    const plans = [
      {
        name: 'Bronze Plan',
        tier: 'Bronze',
        amount: 399,
        duration: 180, // 6 months
        returnPercentage: 15,
        referralCommission: [
          { level: 1, percentage: 10 },
          { level: 2, percentage: 5 },
          { level: 3, percentage: 3 },
          { level: 4, percentage: 2 },
          { level: 5, percentage: 1 }
        ],
        description: 'Entry-level investment plan with moderate returns',
        features: [
          '6-month investment period',
          '15% return on investment',
          '5-level referral commission',
          'Email support'
        ],
        isActive: true,
        createdBy: superAdminId // Set to super admin ID
      },
      {
        name: 'Silver Plan',
        tier: 'Silver',
        amount: 999,
        duration: 180, // 6 months
        returnPercentage: 20,
        referralCommission: [
          { level: 1, percentage: 12 },
          { level: 2, percentage: 6 },
          { level: 3, percentage: 4 },
          { level: 4, percentage: 3 },
          { level: 5, percentage: 2 }
        ],
        description: 'Mid-tier investment plan with higher returns',
        features: [
          '6-month investment period',
          '20% return on investment',
          '5-level referral commission',
          'Priority support'
        ],
        isActive: true,
        createdBy: superAdminId
      },
      {
        name: 'Gold Plan',
        tier: 'Gold',
        amount: 2999,
        duration: 365, // 12 months
        returnPercentage: 25,
        referralCommission: [
          { level: 1, percentage: 15 },
          { level: 2, percentage: 8 },
          { level: 3, percentage: 5 },
          { level: 4, percentage: 3 },
          { level: 5, percentage: 2 }
        ],
        description: 'Premium investment plan with maximum returns',
        features: [
          '12-month investment period',
          '25% return on investment',
          '5-level referral commission',
          'VIP support',
          'Exclusive features'
        ],
        isActive: true,
        createdBy: superAdminId
      },
      {
        name: 'Platinum Plan',
        tier: 'Platinum',
        amount: 9999,
        duration: 365, // 12 months
        returnPercentage: 30,
        referralCommission: [
          { level: 1, percentage: 18 },
          { level: 2, percentage: 10 },
          { level: 3, percentage: 6 },
          { level: 4, percentage: 4 },
          { level: 5, percentage: 3 }
        ],
        description: 'Elite investment plan with premium returns',
        features: [
          '12-month investment period',
          '30% return on investment',
          '5-level referral commission',
          'Dedicated account manager',
          'Exclusive VIP features',
          'Priority processing'
        ],
        isActive: true,
        createdBy: superAdminId
      }
    ];

    await InvestmentPlan.insertMany(plans);
    console.log('Investment plans seeded successfully');
  } catch (error) {
    console.error('Error seeding investment plans:', error);
    throw error;
  }
};

const seedData = async () => {
  try {
    console.log('Starting database seeding...');
    
    // Create super admin first
    const superAdmin = await seedSuperAdmin();
    
    if (!superAdmin) {
      throw new Error('Failed to create super admin');
    }
    
    // Seed investment plans with super admin ID
    await seedInvestmentPlans(superAdmin._id);
    
    console.log('Database seeding completed successfully!');
    console.log('Created:');
    console.log('- 1 Super Admin (admin@smvpl.com)');
    console.log('- 4 Investment Plans (Bronze, Silver, Gold, Platinum)');
  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  }
};

module.exports = { seedData };
