import { Hono } from 'hono'
import { jwt } from 'hono/jwt'
import { z } from 'zod'
import { zValidator } from '@hono/zod-validator'

type Bindings = {
    db: D1Database
    JWT_SECRET: string // ถ้าใช้ env variable (หรือจะใส่ hardcode ตามเดิมก็ได้)
}

const app = new Hono<{ Bindings: Bindings }>()
const db = (c: any, sqltext: string) => c.env.db.prepare(sqltext)
const json = (c: any) => c.req.json()

// 🔐 Middleware: ตรวจสอบกุญแจ (Token) ทุกครั้งที่เรียกใช้งาน
app.use('/*', jwt({
    secret: 'my-secret-key', // ต้องตรงกับหน้า Login (auth.ts)
    alg: 'HS256'
}))

const novelRoute = app
    // 1. ดึงนิยายทั้งหมดของ "ฉัน" (Dashboard)
    .get('/', async (c) => {
        try {
            const user = c.get('jwtPayload')
            // ดึงเฉพาะนิยายที่เป็นของ User คนนี้
            const { results } = await db(c,
                'SELECT * FROM novels WHERE owner_id = ? ORDER BY created_at DESC'
            ).bind(user.id).all()
            
            return c.json({ novels: results })
        } catch (e: any) {
            return c.json({ error: e.message }, 500)
        }
    })

    // 2. สร้างนิยายเรื่องใหม่
    .post('/', async (c) => {
        try {
            const user = c.get('jwtPayload')
            const { title, description, category } = await json(c)

            if (!title) return c.json({ error: 'กรุณากรอกชื่อเรื่อง' }, 400)

            await db(c,
                `INSERT INTO novels (title, description, category, owner_id) 
                 VALUES (?, ?, ?, ?)`
            ).bind(title, description || '', category || 'General', user.id).run()

            return c.json({ message: '✅ สร้างนิยายสำเร็จ!' })
        } catch (e: any) {
            return c.json({ error: 'สร้างนิยายไม่สำเร็จ: ' + e.message }, 500)
        }
    })

    // 3. ดึงข้อมูลนิยาย 1 เรื่อง + สารบัญตอน (หน้ารายละเอียด)
    .get('/:id', async (c) => {
        const id = c.req.param('id')
        try {
            // ดึงข้อมูลหลักนิยาย
            const novel = await db(c, 'SELECT * FROM novels WHERE id = ?').bind(id).first()
            
            if (!novel) return c.json({ error: 'ไม่พบนิยาย' }, 404)

            // ดึงรายการตอน (Chapters)
            const { results } = await db(c,
                'SELECT id, title, created_at FROM chapters WHERE novel_id = ? ORDER BY created_at ASC'
            ).bind(id).all()

            return c.json({ novel, chapters: results })
        } catch (e: any) {
            return c.json({ error: e.message }, 500)
        }
    })

    // 4. แก้ไขข้อมูลนิยาย (PUT) ✏️
    .put('/:id',zValidator('json', z.object({
            title: z.string(),
            description: z.string().optional(), 
            category: z.string().optional()
        })), async (c) => {
        const id = c.req.param('id')
        const user = c.get('jwtPayload')
        const { title, description, category } = c.req.valid('json')

        try {
            // เช็คความเป็นเจ้าของ
            const novel = await db(c, 'SELECT owner_id FROM novels WHERE id = ?').bind(id).first()
            if (!novel) return c.json({ error: 'ไม่พบนิยาย' }, 404)
            if (novel.owner_id !== user.id) return c.json({ error: 'ห้ามแก้ไขนิยายคนอื่น' }, 403)

            // อัปเดตข้อมูล
            await db(c,
                'UPDATE novels SET title = ?, description = ?, category = ? WHERE id = ?'
            ).bind(title, description, category, id).run()

            return c.json({ message: '✅ แก้ไขสำเร็จ' })
        } catch (e: any) {
            return c.json({ error: e.message }, 500)
        }
    })

    // 5. ลบนิยาย (DELETE) 🗑️
    .delete('/:id', async (c) => {
        const id = c.req.param('id')
        const user = c.get('jwtPayload')

        try {
            // เช็คความเป็นเจ้าของ
            const novel = await db(c, 'SELECT owner_id FROM novels WHERE id = ?').bind(id).first()
            if (!novel) return c.json({ error: 'ไม่พบนิยาย' }, 404)
            if (novel.owner_id !== user.id) return c.json({ error: 'ห้ามลบนิยายคนอื่น' }, 403)

            // ลบตอนทั้งหมดก่อน แล้วค่อยลบนิยาย
            await db(c, 'DELETE FROM chapters WHERE novel_id = ?').bind(id).run()
            await db(c, 'DELETE FROM novels WHERE id = ?').bind(id).run()

            return c.json({ message: '🗑️ ลบนิยายเรียบร้อย' })
        } catch (e: any) {
            return c.json({ error: e.message }, 500)
        }
    })

    // 6. เพิ่มตอนใหม่ (Create Chapter)
    .post('/:id/chapters', async (c) => {
        const novelID = c.req.param('id')
        const user = c.get('jwtPayload')
        const { title, content } = await json(c)

        if (!title || !content) return c.json({ error: 'กรุณาใส่ชื่อตอนและเนื้อหา' }, 400)

        try {
            // เช็คว่าเป็นเจ้าของนิยายไหม
            const novel = await db(c, 'SELECT owner_id FROM novels WHERE id = ?').bind(novelID).first()
            if (!novel) return c.json({ error: 'ไม่พบนิยาย' }, 404)
            if (novel.owner_id !== user.id) return c.json({ error: 'คุณไม่มีสิทธิ์เพิ่มตอน' }, 403)

            await db(c,
                'INSERT INTO chapters (novel_id, title, content) VALUES (?, ?, ?)'
            ).bind(Number(novelID), title, content).run()

            return c.json({ message: 'เพิ่มตอนใหม่สำเร็จ' })
        } catch (e: any) {
            return c.json({ error: 'บันทึกไม่ผ่าน: ' + e.message }, 500)
        }
    })

    // 7. อ่านตอนนิยาย (Read Chapter) 📖
    .get('/:id/chapters/:chapterID', async (c) => {
        const id = c.req.param('id')
        const chapterID = c.req.param('chapterID')

        try {
            const chapterIdNum = Number(chapterID)
            const novelIdNum = Number(id)

            // 🔥 แก้ไขจุดที่เคย Error: ต้อง bind ค่าให้ครบ 2 ตัว
            const chapter = await db(c,
                'SELECT * FROM chapters WHERE id = ? AND novel_id = ?'
            ).bind(chapterIdNum, novelIdNum).first()

            if (!chapter) {
                return c.json({ error: 'ไม่พบเนื้อหาตอน' }, 404)
            }

            return c.json({ chapter })

        } catch (e: any) {
            return c.json({ error: e.message }, 500)
        }
    })

export default novelRoute