import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { EstadoInforme } from '../../generated/prisma/enums';

/**
 * Todos los conteos se introducen manualmente y admiten null ("sin diligenciar")
 * o un entero >= 0 (incluyendo 0 como valor reportado explícito).
 * No se impone la regla completos + pendientes = evaluados.
 */
export class GuardarJuicioEvaluativoDto {
  @ApiPropertyOptional({ example: '2026-11-28', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Fecha de corte inválida (AAAA-MM-DD).' })
  fechaCorte?: string | null;

  @ApiPropertyOptional({ example: 28, nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad de aprendices evaluados debe ser un entero.' })
  @Min(0, { message: 'La cantidad de aprendices evaluados no puede ser negativa.' })
  @Max(10000)
  cantidadEvaluados?: number | null;

  @ApiPropertyOptional({ example: 22, nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad con juicios completos debe ser un entero.' })
  @Min(0, { message: 'La cantidad con juicios completos no puede ser negativa.' })
  @Max(10000)
  cantidadJuiciosCompletos?: number | null;

  @ApiPropertyOptional({ example: 6, nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad con juicios pendientes debe ser un entero.' })
  @Min(0, { message: 'La cantidad con juicios pendientes no puede ser negativa.' })
  @Max(10000)
  cantidadJuiciosPendientes?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observaciones?: string | null;

  @ApiPropertyOptional({ enum: EstadoInforme, default: EstadoInforme.BORRADOR })
  @IsOptional()
  @IsEnum(EstadoInforme)
  estado?: EstadoInforme;

  @ApiPropertyOptional({
    description: 'URL HTTPS del reporte de juicios en el OneDrive institucional del instructor.',
    example: 'https://sena4-my.sharepoint.com/:x:/g/personal/ejemplo/abc123',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  urlSoporte?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcionSoporte?: string | null;
}
