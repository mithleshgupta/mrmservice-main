const fs = require('fs');
const path = require('path');
const pool = require('../config/database');

async function initDatabase() {
  console.log('\\n🚀 Initializing database...');
  
  try {
    // Test connection
    const client = await pool.connect();
    console.log('✓ Connected to database');

    // Read and execute schema
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    console.log('\\n📝 Executing schema...');
    await client.query(schema);
    console.log('✓ Schema executed successfully');

    // Verify tables
    const tablesQuery = `
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `;
    const result = await client.query(tablesQuery);
    
    console.log('\\n✓ Tables created:');
    result.rows.forEach(row => console.log(`  - ${row.table_name}`));

    client.release();
    console.log('\\n✅ Database initialization complete!\\n');
    process.exit(0);
  } catch (error) {
    console.error('\\n❌ Database initialization failed:');
    console.error(error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

initDatabase();
