const nodemailer = require('nodemailer');


const transporter = nodemailer.createTransport({
  service: 'gmail', 
  auth: {
    user: 'records.mrm@gmail.com',
    pass: 'jqgq edfl wyoj ycum', 
  },
});


async function sendOtp(email, phone, otp) {
  console.log(`[OTP] Attempting to send OTP: ${otp} to email: ${email}, phone: ${phone}`);
  
  if (email) {

    const mailOptions = {
      from: 'records.mrm@gmail.com',
      to: email,
      subject: 'Your OTP Code',
      text: `Your OTP code is: ${otp}`,
    };

    try {
      console.log('[OTP] Connecting to email service...');
      await transporter.sendMail(mailOptions);
      console.log(`[OTP] ✓ OTP sent successfully to ${email}`);
    } catch (error) {
      console.error('[OTP] ✗ Error sending OTP email:', error.message);
      console.error('[OTP] Full error:', error);
      throw new Error('Failed to send OTP email.');
    }
  }

}

module.exports = { sendOtp };