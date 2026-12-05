import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';

@Injectable()
export class AppService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) { }

  info() {
    return { name: 'moqataa-api', status: 'ok', docs: '/docs' };
  }

  // true when MySQL answers
  async databaseUp() {
    try {
      await this.sequelize.authenticate();
      return true;
    } catch {
      return false;
    }
  }
}
