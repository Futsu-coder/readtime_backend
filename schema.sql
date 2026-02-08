-- ล้างตารางเก่าทิ้งก่อน (เรียงลำดับจากลูกไปหาแม่ เพื่อไม่ให้ติด Foreign Key)
DROP TABLE IF EXISTS chapters;
DROP TABLE IF EXISTS novels;
DROP TABLE IF EXISTS users;

-- 1. ตาราง Users (เก็บข้อมูลสมาชิก)
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL, -- ชื่อห้ามซ้ำ
  password TEXT NOT NULL,        -- รหัสผ่าน (ที่ Hash แล้ว)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. ตาราง Novels (เก็บหัวข้อนิยาย)
CREATE TABLE novels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,     -- ใครเป็นเจ้าของเรื่องนี้
  title TEXT NOT NULL,           -- ชื่อเรื่อง
  description TEXT,              -- เรื่องย่อ / คำโปรย
  category TEXT DEFAULT 'General', -- หมวดหมู่ (เผื่อไว้)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id)
);

-- 3. ตาราง Chapters (เก็บเนื้อหาตอนย่อย)
CREATE TABLE chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  novel_id INTEGER NOT NULL,     -- ผูกกับนิยายเรื่องไหน
  title TEXT NOT NULL,           -- ชื่อตอน (เช่น ตอนที่ 1)
  content TEXT NOT NULL,         -- เนื้อหานิยายยาวๆ เก็บตรงนี้
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
);