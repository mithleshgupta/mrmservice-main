const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { sendOtp } = require('../utils/otpGenerator');
const crypto = require('crypto');
const pool = require('../config/database');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;

async function signupUser({ firstName, lastName, username, email, phone, dob, gender, bloodGroup }) {
  const client = await pool.connect();
  try {
    // Check if user already exists
    const existingUserQuery = 'SELECT * FROM users WHERE email = $1 OR username = $2';
    const existingUserResult = await client.query(existingUserQuery, [email, username]);

    if (existingUserResult.rows.length > 0) {
      const existingUser = existingUserResult.rows[0];
      if (existingUser.verified) {
        throw new Error('User with this email or username already exists and is verified.');
      } else {
        // Update existing unverified user
        const updateQuery = `
          UPDATE users 
          SET first_name = $1, last_name = $2, username = $3, email = $4, phone = $5, dob = $6, gender = $7, blood_group = $8, updated_at = CURRENT_TIMESTAMP
          WHERE id = $9
        `;
        await client.query(updateQuery, [firstName, lastName, username, email, phone, dob, gender, bloodGroup, existingUser.id]);
      }
    } else {
      // Insert new user
      const insertQuery = `
        INSERT INTO users (first_name, last_name, username, email, phone, dob, gender, blood_group, verified)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false)
      `;
      await client.query(insertQuery, [firstName, lastName, username, email, phone, dob, gender, bloodGroup]);
    }

    // Generate and send OTP
    const otp = Math.floor(100000 + Math.random() * 900000);
    await sendOtp(email, phone, otp);

    // Store OTP
    const otpQuery = `
      INSERT INTO otps (email, phone, otp)
      VALUES ($1, $2, $3)
      ON CONFLICT (email, phone) DO UPDATE SET otp = $3, created_at = CURRENT_TIMESTAMP
    `;
    await client.query(otpQuery, [email, phone, otp]);

    return { message: 'Signup successful. OTP sent to email/phone.' };
  } finally {
    client.release();
  }
}

async function verifyOtp({ email, phone, otp }) {
  const client = await pool.connect();
  try {
    const query = email 
      ? 'SELECT * FROM otps WHERE email = $1 AND otp = $2'
      : 'SELECT * FROM otps WHERE phone = $1 AND otp = $2';
    
    const result = await client.query(query, [email || phone, otp]);

    if (result.rows.length === 0) throw new Error('Invalid OTP.');

    const otpData = result.rows[0];
    await client.query('DELETE FROM otps WHERE id = $1', [otpData.id]);

    return { message: 'OTP verified successfully.' };
  } finally {
    client.release();
  }
}

async function setPassword({ username, password }) {
  const hashedPassword = await bcrypt.hash(password, 10);

  const query = 'UPDATE users SET password = $1, verified = true, updated_at = CURRENT_TIMESTAMP WHERE username = $2';
  const result = await pool.query(query, [hashedPassword, username]);

  if (result.rowCount === 0) throw new Error('User not found.');

  return { message: 'Password set successfully.' };
}

async function loginUser({ username, password }) {
  const query = 'SELECT * FROM users WHERE username = $1';
  const result = await pool.query(query, [username]);

  if (result.rows.length === 0) throw new Error('Invalid username or password.');

  const user = result.rows[0];
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) throw new Error('Invalid username or password.');

  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '1h' });
  const refreshToken = await generateAndStoreRefreshToken(user.id);

  return { message: 'Login successful.', token, refreshToken, user: { id: user.id, username: user.username } };
}

function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired token.');
  }
}

async function updateUserDetails(userId, updates) {
  const fields = [];
  const values = [];
  let index = 1;

  for (const [key, value] of Object.entries(updates)) {
    fields.push(`${key} = $${index}`);
    values.push(value);
    index++;
  }

  if (fields.length === 0) throw new Error('No fields to update.');

  fields.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(userId);

  const query = `UPDATE users SET ${fields.join(', ')} WHERE id = $${index}`;
  const result = await pool.query(query, values);

  if (result.rowCount === 0) throw new Error('User not found.');

  return { message: 'User details updated successfully.' };
}

async function generateAndStoreRefreshToken(userId) {
  const refreshToken = crypto.randomBytes(64).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); 

  const query = 'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)';
  await pool.query(query, [userId, refreshToken, expiresAt]);

  return refreshToken;
}

async function refreshAccessToken(refreshToken) {
  const query = 'SELECT user_id, expires_at FROM refresh_tokens WHERE token = $1';
  const result = await pool.query(query, [refreshToken]);

  if (result.rows.length === 0) throw new Error('Invalid refresh token');
  
  const tokenData = result.rows[0];
  if (new Date(tokenData.expires_at) < new Date()) throw new Error('Refresh token expired');

  const userQuery = 'SELECT id, username FROM users WHERE id = $1';
  const userResult = await pool.query(userQuery, [tokenData.user_id]);

  if (userResult.rows.length === 0) throw new Error('User not found');

  const user = userResult.rows[0];
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '1h' });

  return { token };
}

module.exports = {
  signupUser,
  verifyOtp,
  setPassword,
  loginUser,
  verifyToken,
  updateUserDetails,
  generateAndStoreRefreshToken,
  refreshAccessToken,
};