import { SequelizeModule } from '@nestjs/sequelize';
import {
  Admin,
  CompanyCode,
  CountryCode,
  Denotion,
  Product,
  Report,
} from './Schemas';

export const models = SequelizeModule.forFeature([
  Admin,
  Product,
  Report,
  Denotion,
  CountryCode,
  CompanyCode,
]);
