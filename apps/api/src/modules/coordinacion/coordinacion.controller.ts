import { Controller, Get, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/auth/auth.decorators';
import { CoordinacionService } from './coordinacion.service';

@ApiTags('Coordinación')
@ApiBearerAuth()
@Roles('ADMIN', 'COORDINADOR')
@Controller('coordinacion')
export class CoordinacionController {
  constructor(private readonly svc: CoordinacionService) { }

  @Get('dashboard')
  @ApiQuery({ name: 'periodoId', required: false })
  @ApiOperation({ summary: 'Dashboard de avance de fichas, métricas agregadas y revisión de soportes' })
  dashboard(@Query('periodoId', new ParseUUIDPipe({ optional: true })) periodoId?: string) {
    return this.svc.dashboard(periodoId);
  }
}
