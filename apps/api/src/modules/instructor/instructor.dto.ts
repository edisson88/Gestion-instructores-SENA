import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ActualizarLineaBaseInstructorDto {
  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'Matriculados debe ser un entero.' })
  @Min(0, { message: 'Matriculados no puede ser negativo.' })
  @Max(10000)
  matriculados?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'Retirados debe ser un entero.' })
  @Min(0, { message: 'Retirados no puede ser negativo.' })
  @Max(10000)
  retirados?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'Cancelados debe ser un entero.' })
  @Min(0, { message: 'Cancelados no puede ser negativo.' })
  @Max(10000)
  cancelados?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'En formación debe ser un entero.' })
  @Min(0, { message: 'En formación no puede ser negativo.' })
  @Max(10000)
  enFormacion?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'En proceso de cancelación debe ser un entero.' })
  @Min(0, { message: 'En proceso de cancelación no puede ser negativo.' })
  @Max(10000)
  enProcesoCancelacion?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'Participando debe ser un entero.' })
  @Min(0, { message: 'Participando no puede ser negativo.' })
  @Max(10000)
  participando?: number | null;

  @ApiPropertyOptional({ example: '2026-11-29', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Fecha de corte inválida (AAAA-MM-DD).' })
  fechaCorte?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observacionRevision?: string | null;
}
