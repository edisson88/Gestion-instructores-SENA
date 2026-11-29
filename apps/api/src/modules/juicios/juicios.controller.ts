import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth/auth.decorators';
import { GuardarJuicioEvaluativoDto } from './juicios.dto';
import { JuiciosService } from './juicios.service';

@ApiTags('Juicios evaluativos SOFIA Plus')
@ApiBearerAuth()
@Controller('fichas/:fichaId/periodos/:periodoId/juicios')
export class JuiciosController {
  constructor(private readonly svc: JuiciosService) {}

  @Get()
  @ApiOperation({ summary: 'Consulta el registro de juicios evaluativos y su soporte vigente' })
  obtener(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
  ) {
    return this.svc.obtener(user, fichaId, periodoId);
  }

  @Put()
  @ApiOperation({ summary: 'Crea o actualiza los juicios evaluativos manuales y el vínculo OneDrive' })
  guardar(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: GuardarJuicioEvaluativoDto,
  ) {
    return this.svc.guardar(user, fichaId, periodoId, dto);
  }
}
