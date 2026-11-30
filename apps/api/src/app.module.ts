import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { AccessModule } from './common/auth/access.module';
import { AuthGuard } from './common/auth/auth.guard';
import { AuthModule } from './modules/auth/auth.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { AcademicoModule } from './modules/academico/academico.module';
import { SolicitudesModule } from './modules/solicitudes/solicitudes.module';
import { InstructorModule } from './modules/instructor/instructor.module';
import { JuiciosModule } from './modules/juicios/juicios.module';
import { InformeVoceroModule } from './modules/informe-vocero/informe-vocero.module';
import { InformeTransversalModule } from './modules/informe-transversal/informe-transversal.module';
import { SoportesModule } from './modules/soportes/soportes.module';
import { CoordinacionModule } from './modules/coordinacion/coordinacion.module';
import { HealthModule } from './modules/health/health.module';
import { ImportacionFichasModule } from './modules/importacion-fichas/importacion-fichas.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    AccessModule,
    HealthModule,
    AuthModule,
    UsuariosModule,
    AcademicoModule,
    SolicitudesModule,
    InstructorModule,
    JuiciosModule,
    InformeVoceroModule,
    InformeTransversalModule,
    SoportesModule,
    CoordinacionModule,
    ImportacionFichasModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
