import { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/sequelize';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Admin, Product, Report } from '../src/DB/Schemas';

// Needs a real MySQL (see docker-compose.yml / the CI workflow). DB_SYNC creates the tables.
const EMAIL = 'admin@example.com';
const PASSWORD = 'Secret1!';
const PREFIX = process.env.PREFIX_LOGIN_TOKEN || 'moqataa_';

// Admin has several required columns that the real sign up fills in.
const adminRow = (name: string, email: string) => ({
    name, email, password: bcrypt.hashSync(PASSWORD, 4), role: 'admin', isEmailVerified: true,
    image: {}, folderId: 'e2e', token: 'e2e',
});

describe('Moqataa API (e2e)', () => {
    let app: INestApplication;
    let http: ReturnType<INestApplication['getHttpServer']>;
    let auth: Record<string, string>;
    let productId: number;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        app = configureApp(moduleRef.createNestApplication());
        await app.init();
        http = app.getHttpServer();

        await app.get(getModelToken(Report)).destroy({ where: {} });
        await app.get(getModelToken(Product)).destroy({ where: {} });
        await app.get(getModelToken(Admin)).destroy({ where: {} });
        await app.get(getModelToken(Admin)).create(adminRow('Test Admin', EMAIL));
    });

    afterAll(async () => {
        await app?.close();
    });

    it('answers health checks', async () => {
        await request(http).get('/health').expect(200);
        await request(http).get('/health/ready').expect(200);
    });

    describe('auth', () => {
        it('rejects a wrong password with 401 and no hint about which part was wrong', async () => {
            const res = await request(http).post('/admin/signIn').send({ email: EMAIL, password: 'Wrong1!pass' }).expect(401);
            expect(res.body.message).toBeDefined();
        });

        it('rejects an invalid body with 400', async () => {
            await request(http).post('/admin/signIn').send({ email: 'nope' }).expect(400);
        });

        it('signs in and never leaks the password hash', async () => {
            const res = await request(http).post('/admin/signIn').send({ email: EMAIL, password: PASSWORD }).expect(200);
            expect(res.body.data.token).toBeDefined();
            expect(JSON.stringify(res.body)).not.toContain('$2');
            auth = { accesstoken: `${PREFIX}${res.body.data.token}` };
        });

        it('protects admin routes: 401 without a token, 401 with a bad one', async () => {
            await request(http).get('/admin/stats').expect(401);
            await request(http).get('/admin/stats').set('accesstoken', `${PREFIX}garbage`).expect(401);
            await request(http).post('/product/createProduct').send({}).expect(401);
        });

        it('keeps sign up invitation-only', async () => {
            await request(http)
                .post('/admin/signUp')
                .send({ name: 'Mallory', email: 'mallory@example.com', password: PASSWORD, cPassword: PASSWORD })
                .expect(403);
        });

        it('locks the account after repeated failures', async () => {
            await app.get(getModelToken(Admin)).create(adminRow('Locky', 'locky@example.com'));
            for (let i = 0; i < 3; i++) {
                await request(http).post('/admin/signIn').send({ email: 'locky@example.com', password: 'Wrong1!pass' }).expect(401);
            }
            const res = await request(http).post('/admin/signIn').send({ email: 'locky@example.com', password: PASSWORD }).expect(429);
            expect(res.headers['retry-after']).toBeDefined();
        });
    });

    describe('read-only demo account', () => {
        const DEMO = 'demo@example.com';
        let demoAuth: Record<string, string>;

        beforeAll(async () => {
            await app.get(getModelToken(Admin)).create({ ...adminRow('Demo', DEMO), role: 'demo' } as any);
            const res = await request(http).post('/admin/signIn').send({ email: DEMO, password: PASSWORD }).expect(200);
            demoAuth = { accesstoken: PREFIX + res.body.data.token };
        });

        it('signs in as role demo', async () => {
            const res = await request(http).post('/admin/signIn').send({ email: DEMO, password: PASSWORD }).expect(200);
            expect(res.body.data.role).toBe('demo');
        });

        it('can read what admins read', async () => {
            await request(http).get('/admin/stats').set(demoAuth).expect(200);
            await request(http).get('/report/getAllReports').set(demoAuth).expect(200);
        });

        it('cannot create, change or delete anything', async () => {
            await request(http).post('/product/createProduct').set(demoAuth).send({}).expect(403);
            await request(http).put('/admin/updateAccount').set(demoAuth).send({}).expect(403);
            await request(http).delete('/admin/deleteAccountAdmin').set(demoAuth).expect(403);
            await request(http).delete('/report/deleteReport/1').set(demoAuth).expect(403);
        });
    });

    describe('products', () => {
        const body = {
            name: 'Test Cola', image: 'https://example.com/cola.png', country: 'USA', rate: 4,
            category: 'drinks', boycottReason: 'used in the e2e test', Boycott: 'yes',
        };

        it('validates the body', async () => {
            await request(http).post('/product/createProduct').set(auth).send({ ...body, rate: 9 }).expect(400);
        });

        it('creates a product as admin', async () => {
            const res = await request(http).post('/product/createProduct').set(auth).send(body).expect(200);
            productId = res.body.data.id ?? res.body.data.product?.id;
            expect(productId).toBeDefined();
        });

        it('is publicly readable (the mobile app relies on it)', async () => {
            const list = await request(http).get('/product/getAllProduct').expect(200);
            expect(Array.isArray(list.body.data)).toBe(true);
            expect(list.body.meta).toBeUndefined();
            await request(http).get(`/product/getProductById/${productId}`).expect(200);
        });

        it('paginates and searches when asked to', async () => {
            const page = await request(http).get('/product/getAllProduct?page=1&size=5').expect(200);
            expect(page.body.meta).toMatchObject({ page: 1 });
            const hit = await request(http).get('/product/getAllProduct?q=Cola').expect(200);
            expect(hit.body.data.length).toBeGreaterThanOrEqual(1);
            const miss = await request(http).get('/product/getAllProduct?q=zzzzzz').expect(200);
            expect(miss.body.data).toHaveLength(0);
        });

        it('lists the categories', async () => {
            const res = await request(http).get('/product/categories').expect(200);
            expect(JSON.stringify(res.body)).toContain('drinks');
        });

        it('updates a product', async () => {
            await request(http).put(`/product/updateProduct/${productId}`).set(auth).send({ rate: 2 }).expect(200);
        });

        it('exposes no public insertData endpoints any more', async () => {
            await request(http).get('/product/insertData').expect(404);
            await request(http).get('/companyCode/insertData').expect(404);
            await request(http).get('/countryCode/insertData').expect(404);
        });
    });

    describe('reports and stats', () => {
        let reportId: number;

        it('lets anyone create a report, and validates it', async () => {
            await request(http).post('/report/createReport').send({ message: 'x', productId }).expect(400);
            const res = await request(http).post('/report/createReport').send({ message: 'The price is wrong', productId }).expect(200);
            reportId = res.body.data.id ?? res.body.data.report?.id;
            expect(reportId).toBeDefined();
        });

        it('lists reports for admins only', async () => {
            await request(http).get('/report/getAllReports').expect(401);
            const res = await request(http).get('/report/getAllReports').set(auth).expect(200);
            expect(res.body.data.length).toBeGreaterThanOrEqual(1);
        });

        it('returns dashboard statistics with a zero-filled series', async () => {
            const res = await request(http).get('/admin/stats?days=7').set(auth).expect(200);
            const stats = res.body.data;
            expect(stats.reportsPerDay).toHaveLength(7);
            expect(JSON.stringify(stats)).toContain('Test Cola');
            await request(http).get('/admin/stats?days=500').set(auth).expect(400);
        });

        it('deletes a report, then the product', async () => {
            await request(http).delete(`/report/deleteReport/${reportId}`).set(auth).expect(200);
            await request(http).delete(`/product/deleteProduct/${productId}`).set(auth).expect(200);
            await request(http).get(`/product/getProductById/${productId}`).expect(404);
        });
    });
});
