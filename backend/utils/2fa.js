const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const generateSecret = (userEmail) => {
  const secret = speakeasy.generateSecret({
    name: `SMVPL (${userEmail})`,
    issuer: 'SMVPL Investment Platform',
    length: 32
  });
  return secret;
};

const generateQRCode = async (secret) => {
  try {
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);
    return { success: true, qrCodeUrl };
  } catch (error) {
    console.error('QR Code generation error:', error);
    return { success: false, error: error.message };
  }
};

const verifyToken = (token, secret) => {
  try {
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2 // Allow 2 time steps (60 seconds) of variance
    });
    return { success: verified };
  } catch (error) {
    console.error('Token verification error:', error);
    return { success: false, error: error.message };
  }
};

const generateBackupCodes = () => {
  const codes = [];
  for (let i = 0; i < 10; i++) {
    codes.push(Math.random().toString(36).substring(2, 8).toUpperCase());
  }
  return codes;
};

module.exports = {
  generateSecret,
  generateQRCode,
  verifyToken,
  generateBackupCodes
};
