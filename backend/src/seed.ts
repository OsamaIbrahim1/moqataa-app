// Fills an empty database with the data the mobile app ships with, plus the first admin.
//   npm run seed          (development, ts-node)
//   npm run seed:prod     (after npm run build)
// Safe to run twice: rows that already exist are skipped.
process.env.DB_SYNC = process.env.DB_SYNC || 'true';

import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/sequelize';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from './app.module';
import * as env from './config';
import { Admin, CompanyCode, CountryCode, Product } from './DB/Schemas';
import { Role } from './utils';

const read = (file: string) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-data', file), 'utf8'));

async function main() {
  env.validateEnv();
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD)
    throw new Error(
      'Set ADMIN_EMAIL and ADMIN_PASSWORD to create the first admin',
    );

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  const adminModel = app.get<typeof Admin>(getModelToken(Admin));
  const productModel = app.get<typeof Product>(getModelToken(Product));
  const companyModel = app.get<typeof CompanyCode>(getModelToken(CompanyCode));
  const countryModel = app.get<typeof CountryCode>(getModelToken(CountryCode));

  // the admin: created, or its password reset to the one in the environment
  const hash = bcrypt.hashSync(env.ADMIN_PASSWORD, env.SALT_ROUNDS);
  let admin = await adminModel.findOne({ where: { email: env.ADMIN_EMAIL } });
  if (admin) {
    await admin.update({
      password: hash,
      isEmailVerified: true,
      failedLoginAttempts: 0,
      lockUntil: null,
    });
  } else {
    admin = await adminModel.create({
      name: 'Admin',
      email: env.ADMIN_EMAIL,
      password: hash,
      image: { secure_url: '', public_id: '' },
      folderId: 'seed',
      role: Role.ADMIN,
      isEmailVerified: true,
      token: 'seed',
    } as any);
  }
  console.log(`admin: ${env.ADMIN_EMAIL}`);

  // optional read-only demo account for the public demo
  if (env.DEMO_EMAIL && env.DEMO_PASSWORD) {
    const demoHash = bcrypt.hashSync(env.DEMO_PASSWORD, env.SALT_ROUNDS);
    const demo = await adminModel.findOne({ where: { email: env.DEMO_EMAIL } });
    if (demo) {
      await demo.update({
        password: demoHash,
        role: Role.DEMO,
        isEmailVerified: true,
        failedLoginAttempts: 0,
        lockUntil: null,
      });
    } else {
      await adminModel.create({
        name: 'Demo (read-only)',
        email: env.DEMO_EMAIL,
        password: demoHash,
        image: { secure_url: '', public_id: '' },
        folderId: 'seed',
        role: Role.DEMO,
        isEmailVerified: true,
        token: 'seed',
      } as any);
    }
    console.log(`demo account: ${env.DEMO_EMAIL} (read-only)`);
  }

  let added = 0;
  for (const item of read('products.json')) {
    const [, created] = await productModel.findOrCreate({
      where: { name: item.name },
      defaults: {
        name: item.name,
        category: item.category,
        Boycott: item.boycott,
        boycottReason: item.boycottReason,
        country: item.country,
        image: item.image,
        rate: item.ratign ?? item.rate ?? 3,
        adminId: admin.id,
      } as any,
    });
    if (created) added++;
  }
  console.log(`products: ${added} added`);

  added = 0;
  for (const item of read('company-codes.json')) {
    const [, created] = await companyModel.findOrCreate({
      where: { name: item.name, barcodeNumber: item.barcodeNumber },
      defaults: {
        name: item.name,
        barcodeNumber: item.barcodeNumber,
        adminId: admin.id,
      } as any,
    });
    if (created) added++;
  }
  console.log(`company codes: ${added} added`);

  added = 0;
  for (const item of read('country-codes.json')) {
    const [, created] = await countryModel.findOrCreate({
      where: {
        name: item.name,
        firstCode: item.firstCode,
        lastCode: item.lastCode,
      },
      defaults: {
        name: item.name,
        firstCode: item.firstCode,
        lastCode: item.lastCode,
        adminId: admin.id,
      } as any,
    });
    if (created) added++;
  }
  console.log(`country codes: ${added} added`);

  await app.close();
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
