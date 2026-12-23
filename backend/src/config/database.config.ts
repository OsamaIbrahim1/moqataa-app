import { SequelizeModuleOptions } from '@nestjs/sequelize';
import * as env from './app.environments';
import { Admin, CompanyCode, CountryCode, Denotion, Product, Report } from '../DB/Schemas';

export const databaseConfig: SequelizeModuleOptions = {
    dialect: 'mysql',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    models: [Admin, Product, Report, Denotion, CompanyCode, CountryCode],
    autoLoadModels: true,
    synchronize: env.DB_SYNC,
    logging: false,
    dialectOptions: {
        ...(env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL ? { allowPublicKeyRetrieval: true } : {}),
        ...(env.DB_SSL ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
    },
};
