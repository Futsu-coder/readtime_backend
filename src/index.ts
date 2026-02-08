import { Hono } from 'hono'
import { cors } from 'hono/cors'
import authRoute from './routes/auth'
import novelRoute from './routes/novel'

type Bindings = {
  db: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()
app.use('/*', cors())

const routes = app
.route('/api', authRoute)
.route('/api/protected/novels', novelRoute)

export type AppType = typeof routes
export default app


// import { Hono } from 'hono'
// import { cors } from 'hono/cors'
// import { jwt, sign, verify } from 'hono/jwt'
// import { compare, hash } from 'bcryptjs'

// type Bindings = {
//   db: D1Database
//   JWT_SECRET: string
// }

// const db = (c:any , sqltext : string) => c.env.db.prepare(sqltext)
// const json = (c:any ) => c.req.json()
// const app = new Hono<{ Bindings: Bindings }>()
// app.use('/*', cors())

// app.use('/api/protected/*', (c, next) => {
//   const jwtMiddleware = jwt({
//     secret: 'my-secret-key',
//     alg: 'HS256'
//   })
//   return jwtMiddleware(c, next)  
// })
// const routes = app
// .post('/api/register', async (c) => {
//   const { username, password } = await json(c)
//   const passwordHash = await hash(password, 8)
//   try {
//     await db(c,
//       'INSERT INTO users (username, password) VALUES (?,?)'
//     ).bind(username, passwordHash).run()
//     return c.json({ message: 'สมัครสมาชิกสำเร็จ'})
//   } catch(e:any) {
//     console.log(e)
//     return c.json({ error: e.message }, 400)
//   }
// })

// .post('/api/login', async (c) => {
//   const { username, password } = await json(c)
  
//   const user = await db(c,
//     'SELECT * FROM users WHERE username = ?'
//   ).bind(username).first()
//   if (!user) return c.json({ error: 'ไม่พบผู้ใช้'}, 401)
  
//   const isValid = await compare(password, user.password as string)
//   if (!isValid) return c.json({ error: 'รหัสผ่านติด' }, 401)
  
//   const token = await sign({
//     id: user.id,
//     username: user.username,
//     exp: Math.floor(Date.now() / 1000) + 60 * 60 
//   }, 'my-secret-key')

//   return c.json({ token })
// })

// .get('/api/protected/profile', (c) => {
//   const payload = c.get('jwtPayload')
//   return c.json({
//     message: `ยินดีต้อนรับกลับ:${payload.username}`,
//     secret: 'ความลับ'
//   })
// })

// export type AppType = typeof routes
// export default app