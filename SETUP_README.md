# MRM Service - AWS Migration Setup

This project has been migrated from Supabase to AWS (RDS + S3).

## Prerequisites

- Node.js installed
- AWS Account with RDS and S3 configured
- PostgreSQL database on AWS RDS
- S3 bucket created

## Setup Instructions

### 1. Update Environment Variables

Edit the `.env` file with your actual AWS credentials:

```env
# Database Configuration (AWS RDS)
DB_HOST=your-rds-endpoint.rds.amazonaws.com
DB_PORT=5432
DB_NAME=postgres
DB_USER=postgres
DB_PASSWORD=your-rds-password

# AWS S3 Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key-id
AWS_SECRET_ACCESS_KEY=your-secret-access-key
S3_BUCKET_NAME=your-bucket-name

# JWT Secret
JWT_SECRET=Mz/kaTPVSeIBcO8xSa31o7dUBtOeOx85bUNZIe/faEDBwHhU6scgW331h7DnUqUrYNOiyPFpzq6bPGslppw1UQ==

# Email Configuration
EMAIL_USER=records.mrm@gmail.com
EMAIL_PASSWORD=jqgq edfl wyoj ycum

# Server Configuration
PORT=3000
```

### 2. Initialize Database

Run this command to create all tables and indexes in your RDS database:

```bash
node scripts/initDatabase.js
```

This will:
- Create all required tables (users, otps, refresh_tokens, documents, document_types, document_media)
- Insert default document types
- Create indexes for performance

### 3. Install Dependencies (if needed)

```bash
npm install
```

### 4. Start the Server

```bash
npm start
```

Server will run on `http://localhost:3000`

## API Endpoints

### Authentication APIs

1. **Signup** - `POST /api/auth/signup`
2. **Verify OTP** - `POST /api/auth/verify-otp`
3. **Set Password** - `POST /api/auth/set-password`
4. **Login** - `POST /api/auth/login`
5. **Update User** - `PUT /api/auth/update` (requires auth token)
6. **Refresh Token** - `POST /api/auth/refresh-token`

### Document APIs

1. **Get Document Types** - `GET /api/docs/types`
2. **Create Document** - `POST /api/docs/create` (with file upload)
3. **Get User Documents** - `GET /api/docs/user/:userId`
4. **Get Document by ID** - `GET /api/docs/:documentId`
5. **Update Document** - `PUT /api/docs/update/:documentId`
6. **Delete Document** - `DELETE /api/docs/:documentId`
7. **Search Documents** - `GET /api/docs/search?query=...`

## Changes from Supabase to AWS

### Database
- **Before**: Supabase PostgreSQL
- **After**: AWS RDS PostgreSQL
- Using `pg` package for direct PostgreSQL connections

### File Storage
- **Before**: Supabase Storage
- **After**: AWS S3
- Files are stored with structured keys: `documents/{userId}/{timestamp}_{filename}`
- Pre-signed URLs generated for secure file access (1 hour expiry)

### Authentication
- JWT tokens remain the same
- Refresh tokens stored in PostgreSQL instead of Supabase

## Troubleshooting

### Database Connection Issues
- Verify RDS endpoint and credentials in `.env`
- Check RDS security group allows connections from your IP
- Ensure RDS is publicly accessible (for development)

### S3 Upload Issues
- Verify IAM user has S3 permissions
- Check bucket name is correct
- Ensure AWS credentials are valid

### Email Issues
- Gmail requires "App Password" not regular password
- Enable 2FA and generate App Password in Google Account settings

## Project Structure

```
.
├── app.js                  # Main application entry
├── config/
│   ├── database.js        # PostgreSQL connection pool
│   └── s3.js              # AWS S3 client
├── controllers/
│   ├── authController.js  # Auth endpoints
│   └── docController.js   # Document endpoints
├── services/
│   ├── authService.js     # Auth business logic (PostgreSQL)
│   └── docServices.js     # Document logic (PostgreSQL + S3)
├── middleware/
│   └── authMiddleware.js  # JWT authentication
├── routes/
│   ├── authRoutes.js
│   └── docRoutes.js
├── utils/
│   ├── docmulter.js       # File upload configuration
│   └── otpGenerator.js    # OTP generation and email
├── database/
│   └── schema.sql         # Database schema
└── scripts/
    └── initDatabase.js    # Database initialization script
```

## Security Notes

- Never commit `.env` file to git
- Use IAM roles on EC2 instead of access keys in production
- Enable SSL for RDS connections
- Use S3 bucket policies to restrict access
- Rotate JWT secrets regularly

## Next Steps

1. ✅ Configure `.env` with your AWS credentials
2. ✅ Run `node scripts/initDatabase.js`
3. ✅ Test with `npm start`
4. ✅ Test APIs with Postman
5. Deploy to EC2 for production
