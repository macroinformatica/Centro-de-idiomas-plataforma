import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { Publico } from './auth/roles.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // GET /api  → sirve para comprobar que el backend está encendido
  @Publico()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
