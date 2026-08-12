const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function initializeDatabase() {
  let conn;
  try {
    // Load .env.local
    const envPath = path.join(__dirname, '.env.local');
    const envContent = fs.readFileSync(envPath, 'utf8');
    const env = {};
    envContent.split('\n').forEach(line => {
      const [key, ...valueParts] = line.split('=');
      if (key && valueParts.length > 0) {
        env[key.trim()] = valueParts.join('=').trim();
      }
    });

    const host = env.MYSQL_HOST || '127.0.0.1';
    const port = env.MYSQL_PORT || 3306;
    const user = env.MYSQL_USER || 'root';
    const password = env.MYSQL_PASSWORD || '';
    const database = env.MYSQL_DATABASE || 'bank_app';

    // First, connect without database to create it
    conn = await mysql.createConnection({
      host,
      port: Number(port),
      user,
      password,
    });

    console.log('✅ Connected to MySQL');

    // Create database
    await conn.execute(`CREATE DATABASE IF NOT EXISTS ${database}`);
    console.log('✅ Database created/verified');

    // Close and reconnect to the database
    await conn.end();

    conn = await mysql.createConnection({
      host,
      port: Number(port),
      user,
      password,
      database,
    });

    // Read and execute schema
    const schemaPath = path.join(__dirname, 'database', 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    const statements = schema
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'));

    for (const statement of statements) {
      await conn.execute(statement);
      console.log('✅', statement.substring(0, 50) + '...');
    }

    console.log('\n✅ Database initialized successfully!');
    await conn.end();
  } catch (err) {
    console.error('❌ Error:', err.message);
    if (conn) await conn.end();
    process.exit(1);
  }
}

initializeDatabase();
