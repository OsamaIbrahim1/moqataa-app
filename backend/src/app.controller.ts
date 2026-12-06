import { Controller, Get, HttpException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiExcludeController()
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  info() {
    return this.appService.info();
  }

  // liveness: the process is up
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  // readiness: MySQL is reachable
  @Get('health/ready')
  async ready() {
    if (!(await this.appService.databaseUp())) {
      throw new HttpException(
        { message: 'database is down', status: 503 },
        503,
      );
    }
    return { status: 'ready', db: 'up' };
  }
}
