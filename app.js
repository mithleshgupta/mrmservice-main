require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const authRoutes = require('./routes/authRoutes');
const docRoutes = require("./routes/docRoutes")

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON body FIRST
app.use(bodyParser.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`\n=== Incoming Request ===`);
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  console.log('Headers:', JSON.stringify(req.headers, null, 2));
  console.log('Body:', JSON.stringify(req.body, null, 2));
  next();
});
app.use('/api/auth', authRoutes);
app.use('/api/docs', docRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error('\n=== Global Error Handler ===');
  console.error('Error:', err);
  console.error('Stack:', err.stack);
  res.status(500).json({ success: false, message: err.message || 'Internal Server Error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
});
