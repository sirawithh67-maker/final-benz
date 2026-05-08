require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();

// อนุญาตให้แอปหรือเว็บอื่นเรียกใช้ API นี้ได้
app.use(cors());
// รับข้อมูลแบบ JSON
app.use(express.json());

// ตั้งค่าเชื่อมต่อฐานข้อมูล TiDB Cloud
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 4000,
    // การตั้งค่า SSL จำเป็นมากสำหรับการต่อ TiDB บน Cloud
    ssl: {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true
    }
});

// ==========================================
// เส้นทางที่ 1: เช็คสถานะ API (เปิดหน้าเว็บตรงๆ จะเจออันนี้)
// ==========================================
app.get('/', (req, res) => {
  res.send('Mercedes-Benz Backend API is running on Vercel!');
});

// ==========================================
// เส้นทางที่ 2: ดึงข้อมูลรถ Benz ทั้งหมด
// ==========================================
app.get('/api/cars', async (req, res) => {
    try {
        const [cars] = await pool.query('SELECT * FROM benz_cars');
        res.status(200).json(cars);
    } catch (err) {
        console.error('Error fetching cars:', err);
        res.status(500).json({ error: 'Database connection error', details: err.message });
    }
});

// ==========================================
// เส้นทางที่ 3: ระบบ Login สำหรับผู้ใช้งาน
// ==========================================
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    // เช็คว่าผู้ใช้กรอกข้อมูลมาครบไหม
    if (!username || !password) {
        return res.status(400).json({ status: 'error', message: 'Please enter both username and password' });
    }

    try {
        // ค้นหาในฐานข้อมูล TiDB
        const [users] = await pool.query('SELECT * FROM users WHERE username = ? AND password = ?', [username, password]);
        
        if (users.length > 0) {
            // ล็อกอินสำเร็จ ส่งข้อมูลกลับไปให้ Flutter
            const user = users[0];
            res.status(200).json({
                status: 'ok',
                message: 'Login Success',
                accessToken: 'mbenz-token-success-2026', 
                user: {
                    id: user.id,
                    fname: user.fname,
                    lname: user.lname,
                    username: user.username,
                    email: user.email,
                    avatar: user.avatar
                }
            });
        } else {
            // ล็อกอินไม่ผ่าน
            res.status(401).json({ status: 'error', message: 'Invalid username or password' });
        }
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
});

// คำสั่งนี้สำคัญมาก! ทำให้ Vercel รู้ว่าต้องเอาแอปไปรันต่อ
module.exports = app;

// ส่วนนี้เอาไว้ใช้ตอนกดเทสต์ในคอมพิวเตอร์ตัวเอง (localhost)
if (process.env.NODE_ENV !== 'production') {
    const PORT = process.env.PORT || 3333;
    app.listen(PORT, () => {
        console.log(`Server is running locally on http://localhost:${PORT}`);
    });
}