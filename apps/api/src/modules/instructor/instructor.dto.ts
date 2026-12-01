import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ROLES_FICHA, type CodigoRolFicha } from '../../common/auth/roles.constants';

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


/** Estadísticas opcionales de línea base al registrar una ficha manualmente. */
export class LineaBaseRegistroFichaDto extends ActualizarLineaBaseInstructorDto {
  @ApiPropertyOptional({ example: '2026-02-02', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Inicio de etapa lectiva inválido (AAAA-MM-DD).' })
  inicioLectiva?: string | null;

  @ApiPropertyOptional({ example: '2027-02-01', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Fin de etapa lectiva inválido (AAAA-MM-DD).' })
  finLectiva?: string | null;

  @ApiPropertyOptional({ example: '2027-08-01', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Fin de etapa productiva inválido (AAAA-MM-DD).' })
  finProductiva?: string | null;

  @ApiPropertyOptional({ example: '2027-08-01', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Fin de ficha inválido (AAAA-MM-DD).' })
  finFicha?: string | null;
}

/**
 * Registro manual de una ficha por parte del instructor (cuando Coordinación
 * le asignó una ficha que aún no existe en el sistema o que no tiene vinculada).
 */
export class RegistrarFichaInstructorDto {
  @ApiProperty({ description: 'Periodo de reporte (debe estar ABIERTO).' })
  @IsUUID('all', { message: 'Periodo inválido.' })
  periodoId!: string;

  @ApiProperty({ example: '3235963' })
  @IsString()
  @Matches(/^\s*[0-9]{4,12}\s*$/, { message: 'El número de ficha debe tener solo dígitos (4-12).' })
  numero!: string;

  @ApiProperty({ example: 'Coordinación de Procesos Logísticos' })
  @IsString()
  @MinLength(3, { message: 'El programa de formación debe tener al menos 3 caracteres.' })
  @MaxLength(200)
  programaFormacion!: string;

  @ApiPropertyOptional({ example: 'Tecnólogo' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  nivelFormacion?: string | null;

  @ApiPropertyOptional({ example: 'Diurna' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  jornada?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  sede?: string | null;

  @ApiProperty({ enum: ROLES_FICHA, description: 'Rol del instructor en la ficha.' })
  @IsIn(ROLES_FICHA, { message: 'Rol de ficha inválido.' })
  rol!: CodigoRolFicha;

  @ApiPropertyOptional({ type: LineaBaseRegistroFichaDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => LineaBaseRegistroFichaDto)
  lineaBase?: LineaBaseRegistroFichaDto | null;
}


/** Vinculación directa de una ficha existente al instructor autenticado. */
export class VincularFichaInstructorDto {
  @ApiProperty({ description: 'Periodo de reporte (debe estar ABIERTO).' })
  @IsUUID('all', { message: 'Periodo inválido.' })
  periodoId!: string;

  @ApiProperty({ description: 'ID de la ficha existente a vincular.' })
  @IsUUID('all', { message: 'Ficha inválida.' })
  fichaId!: string;

  @ApiProperty({ enum: ROLES_FICHA, description: 'Rol del instructor en la ficha.' })
  @IsIn(ROLES_FICHA, { message: 'Rol de ficha inválido.' })
  rol!: CodigoRolFicha;
}
