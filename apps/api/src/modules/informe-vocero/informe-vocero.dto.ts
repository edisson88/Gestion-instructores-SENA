import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EstadoInforme, TipoDocumento, TipoSoporte } from '../../generated/prisma/enums';

export const TIPOS_SOPORTE_VOCERO = [
  'REGISTRO_VOCERO',
  'REPORTE_CANCELACION',
  'CONDICIONAMIENTO',
  'ANALISIS_VOCERO',
] as const satisfies readonly TipoSoporte[];

export type TipoSoporteVocero = (typeof TIPOS_SOPORTE_VOCERO)[number];

export class AnalisisVoceroDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  fortalezas?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  dificultades?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  acciones?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  analisisGeneral?: string | null;
}

export class GuardarInformeVoceroDto {
  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad de aprendices debe ser un entero.' })
  @Min(0, { message: 'La cantidad de aprendices no puede ser negativa.' })
  @Max(10000)
  cantidadAprendices?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad de activos debe ser un entero.' })
  @Min(0, { message: 'La cantidad de activos no puede ser negativa.' })
  @Max(10000)
  cantidadActivos?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  observacionesGenerales?: string | null;

  @ApiPropertyOptional({ enum: EstadoInforme, default: EstadoInforme.BORRADOR })
  @IsOptional()
  @IsEnum(EstadoInforme)
  estado?: EstadoInforme;

  @ApiPropertyOptional({ type: AnalisisVoceroDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AnalisisVoceroDto)
  analisis?: AnalisisVoceroDto | null;
}

export class CrearReporteCancelacionDto {
  @ApiProperty({ enum: TipoDocumento, example: 'CC' })
  @IsEnum(TipoDocumento)
  tipoDocumentoAprendiz!: TipoDocumento;

  @ApiProperty({ example: '1023456789' })
  @IsString()
  @MinLength(4, { message: 'El número de documento debe tener al menos 4 caracteres.' })
  @MaxLength(30)
  numeroDocumentoAprendiz!: string;

  @ApiProperty({ example: 'Juan Pérez Gómez' })
  @IsString()
  @MinLength(3, { message: 'El nombre del aprendiz debe tener al menos 3 caracteres.' })
  @MaxLength(150)
  nombreAprendiz!: string;

  @ApiProperty({ example: 'Inasistencia injustificada superior al 20%' })
  @IsString()
  @MinLength(3, { message: 'El motivo es obligatorio (mín. 3 caracteres).' })
  @MaxLength(500)
  motivo!: string;

  @ApiPropertyOptional({ example: '2026-11-15', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Fecha de reporte inválida (AAAA-MM-DD).' })
  fechaReporte?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

export class CrearCondicionamientoDto {
  @ApiProperty({ enum: TipoDocumento, example: 'TI' })
  @IsEnum(TipoDocumento)
  tipoDocumentoAprendiz!: TipoDocumento;

  @ApiProperty({ example: '1098765432' })
  @IsString()
  @MinLength(4, { message: 'El número de documento debe tener al menos 4 caracteres.' })
  @MaxLength(30)
  numeroDocumentoAprendiz!: string;

  @ApiProperty({ example: 'María López Ruiz' })
  @IsString()
  @MinLength(3, { message: 'El nombre del aprendiz debe tener al menos 3 caracteres.' })
  @MaxLength(150)
  nombreAprendiz!: string;

  @ApiProperty({ example: 'Plan de mejoramiento académico pendiente de entrega' })
  @IsString()
  @MinLength(3, { message: 'La descripción es obligatoria (mín. 3 caracteres).' })
  @MaxLength(500)
  descripcion!: string;

  @ApiPropertyOptional({ example: '2026-10-20', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Fecha de condicionamiento inválida (AAAA-MM-DD).' })
  fechaCondicionamiento?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

export class RegistrarSoporteVoceroDto {
  @ApiProperty({ enum: TIPOS_SOPORTE_VOCERO })
  @IsIn(TIPOS_SOPORTE_VOCERO, { message: 'Tipo de soporte no válido para el informe del vocero.' })
  tipoSoporte!: TipoSoporteVocero;

  @ApiProperty({ example: 'https://sena4-my.sharepoint.com/:x:/g/personal/...' })
  @IsString()
  @MaxLength(2048)
  url!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string | null;
}
