const authService = require('../services/authService');

async function signup(req, res) {
  try {
    console.log('\n[SIGNUP] Processing signup request...');
    const response = await authService.signupUser(req.body);
    console.log('[SIGNUP] Success:', response.message);
    res.status(200).json({ success: true, ...response });
  } catch (error) {
    console.error('[SIGNUP] Error:', error.message);
    console.error('[SIGNUP] Stack:', error.stack);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function verifyOtp(req, res) {
  try {
    console.log('\n[VERIFY-OTP] Processing OTP verification...');
    const response = await authService.verifyOtp(req.body);
    console.log('[VERIFY-OTP] Success:', response.message);
    res.status(200).json({ success: true, ...response });
  } catch (error) {
    console.error('[VERIFY-OTP] Error:', error.message);
    console.error('[VERIFY-OTP] Stack:', error.stack);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function setPassword(req, res) {
  try {
    console.log('\n[SET-PASSWORD] Processing password setup...');
    const response = await authService.setPassword(req.body);
    console.log('[SET-PASSWORD] Success:', response.message);
    res.status(200).json({ success: true, ...response });
  } catch (error) {
    console.error('[SET-PASSWORD] Error:', error.message);
    console.error('[SET-PASSWORD] Stack:', error.stack);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function login(req, res) {
  try {
    console.log('\n[LOGIN] Processing login request...');
    const response = await authService.loginUser(req.body);
    console.log('[LOGIN] Success - User logged in:', response.user.username);
    res.status(200).json({ success: true, ...response });
  } catch (error) {
    console.error('[LOGIN] Error:', error.message);
    console.error('[LOGIN] Stack:', error.stack);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function updateUserDetails(req, res) {
  try {

    const userId = req.user.id; 

    

    const response = await authService.updateUserDetails(userId, req.body);
    res.status(200).json({ success: true, ...response });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
}

async function refreshToken(req, res) {
  try {
    const { refreshToken } = req.body;
    const response = await authService.refreshAccessToken(refreshToken);
    res.status(200).json({ success: true, ...response });
  } catch (error) {
    res.status(401).json({ success: false, message: error.message });
  }
}

module.exports = {
  signup,
  verifyOtp,
  setPassword,
  login,
  updateUserDetails,
  refreshToken,
};

