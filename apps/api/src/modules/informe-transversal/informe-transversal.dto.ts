import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { EstadoInforme, TipoDocumento, TipoSoporte } from '../../generated/prisma/enums';

export const ROLES_INFORME_TRANSVERSAL = [
  'TRANSVERSAL',
  'COMPLEMENTARIO',
  'ETAPA_PRODUCTIVA',
] as const;

export const TIPOS_SOPORTE_TRANSVERSAL_FICHA = [
  'REGISTRO_TRANSVERSAL',
  'EVIDENCIA_PENDIENTE',
] as const satisfies readonly TipoSoporte[];

export type TipoSoporteTransversalFicha = (typeof TIPOS_SOPORTE_TRANSVERSAL_FICHA)[number];

export class GuardarInformeTransversalDto {
  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad de aprendices debe ser un entero.' })
  @Min(0, { message: 'La cantidad de aprendices no puede ser negativa.' })
  @Max(10000)
  cantidadAprendices?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad de aprendices inscritos debe ser un entero.' })
  @Min(0, { message: 'La cantidad de aprendices inscritos no puede ser negativa.' })
  @Max(10000)
  cantidadInscritos?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad de aprendices certificados debe ser un entero.' })
  @Min(0, { message: 'La cantidad de aprendices certificados no puede ser negativa.' })
  @Max(10000)
  cantidadCertificados?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt({ message: 'La cantidad de aprendices cancelados debe ser un entero.' })
  @Min(0, { message: 'La cantidad de aprendices cancelados no puede ser negativa.' })
  @Max(10000)
  cantidadCancelados?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  competencias?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  observaciones?: string | null;

  @ApiPropertyOptional({ enum: EstadoInforme, default: EstadoInforme.BORRADOR })
  @IsOptional()
  @IsEnum(EstadoInforme)
  estado?: EstadoInforme;
}

export class CrearAprendizPendienteDto {
  @ApiProperty({ enum: TipoDocumento, example: 'CC' })
  @IsEnum(TipoDocumento)
  tipoDocumentoAprendiz!: TipoDocumento;

  @ApiProperty({ example: '1023456789' })
  @IsString()
  @MinLength(4, { message: 'El número de documento debe tener al menos 4 caracteres.' })
  @MaxLength(30)
  numeroDocumentoAprendiz!: string;

  @ApiProperty({ example: 'Laura Martínez Díaz' })
  @IsString()
  @MinLength(3, { message: 'El nombre del aprendiz debe tener al menos 3 caracteres.' })
  @MaxLength(150)
  nombreAprendiz!: string;

  @ApiProperty({ example: 'Taller de comunicación asertiva y evidencia de inglés' })
  @IsString()
  @MinLength(3, { message: 'Indica las evidencias pendientes (mín. 3 caracteres).' })
  @MaxLength(1000)
  evidenciasPendientes!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

export class RegistrarSoporteTransversalDto {
  @ApiProperty({ enum: TIPOS_SOPORTE_TRANSVERSAL_FICHA })
  @IsIn(TIPOS_SOPORTE_TRANSVERSAL_FICHA, {
    message: 'Tipo de soporte no válido para el informe transversal.',
  })
  tipoSoporte!: TipoSoporteTransversalFicha;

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

export class GuardarAnalisisTransversalDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  analisisGeneral?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  dificultades?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  recomendaciones?: string | null;

  @ApiPropertyOptional({ enum: EstadoInforme, default: EstadoInforme.BORRADOR })
  @IsOptional()
  @IsEnum(EstadoInforme)
  estado?: EstadoInforme;
}

export class RegistrarSoporteAnalisisTransversalDto {
  @ApiProperty({ example: 'https://sena4-my.sharepoint.com/:w:/g/personal/...' })
  @IsString()
  @MaxLength(2048)
  url!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string | null;
}
