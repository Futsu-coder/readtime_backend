import { Hono } from 'hono'
import { hash, compare } from 'bcryptjs'
import { sign } from 'hono/jwt'
import { jwt } from 'hono/jwt'
type Bindings = {
    db: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()
const json = (c:any ) => c.req.json()
const db = (c:any , sqltext : string) => c.env.db.prepare(sqltext)
const authRoute = app
.post('/register', async (c) => {
    try {
        const { username, password } = await json(c)
        if (!username || !password){
            return c.json({error: 'กรุณากรอก Username และ Password'},400)
        }
        if (username.length < 3 || password.length < 4){
            return c.json({ error: 'ชื่อต้องยาว 3 ตัวขึ้นไป และรหัสต้องยาว 4 ตัวขึ้นไป' }, 400)
        }
        const passwordHash = await hash(password, 8)
        await db(c,
            'INSERT INTO users (username, password) VALUES (?,?)'
        ).bind(username, passwordHash).run()
        return c.json({ message: 'สมัครสมาชิกสำเร็จ'})
    } catch(e:any) {
        console.log(e)
        return c.json({ error: e.message }, 400)
    }
})

.post('/login', async (c) => {
    try {
        const { username , password} = await json(c)
        const user = await db(c,
            'SELECT * FROM users WHERE username = ?'
        ).bind(username).first()
        if (!user) {
            return c.json({ error: 'ไม่มีผู้ใช้นี้ในระบบ' }, 400)
        }
        const passwordValid = await compare(password, user.password as string)
        if (!passwordValid) {
            return c.json({ error: 'รหัสผ่านไม่ถูกต้อง' }, 400)
        }
        const token = await sign({
            id: user.id,
            username: user.username,
            exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24) // 1 day
        },'my-secret-key')
        return c.json({ token })
    } catch(e:any){
        return c.json({ error: e.message }, 400)
    }
})           
.get('/me', jwt({ secret: 'my-secret-key', alg: 'HS256' }), async (c) => {
    try {
      // 1. แกะ Token ดูว่า ID อะไร
      const payload = c.get('jwtPayload')
      
      // 2. เอา ID ไปเช็คใน Database จริงๆ (กันเหนียว)
      const user = await db(c,
        'SELECT id, username, created_at FROM users WHERE id = ?'
      ).bind(payload.id).first()

      if (!user) {
        // ถ้า Token มี ID แต่ใน Database หาไม่เจอ (เช่น ลบ DB ทิ้งไปแล้ว)
        return c.json({ error: 'User not found in Database' }, 404)
      }

      // ถ้าเจอ ก็ส่งข้อมูลกลับไป
      return c.json({ user })
    } catch (e) {
      return c.json({ error: 'Invalid Token' }, 401)
    }
}) 
export default authRoute            