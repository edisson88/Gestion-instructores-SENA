import { Global, Module } from '@nestjs/common';
import { FichaAccessService } from './ficha-access.service';

@Global()
@Module({
  providers: [FichaAccessService],
  exports: [FichaAccessService],
})
export class AccessModule {}
