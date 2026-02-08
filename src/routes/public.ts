import { Hono } from 'hono'

type Bindings = {
    db: D1Database
}

const app = new Hono<{ Bindings: Bindings}>()
const db = (c:any , sqltext: string) => c.env.db.prepare(sqltext)

const publicRoute = app
    .get('/novels' , async (c) => {
        try{
            const { results } = await db(c,
                'SELECT id,title,description,category,created_at FROM novels ORDER BY created_at DESC' 
            ).all()
            return c.json({ novels:results})
        }catch (e:any){
            return c.json({ error: e.message }, 500)
    }        
    })

    .get('/novels/:id', async (c) => {
        const id = c.req.param('id')
        try
    })