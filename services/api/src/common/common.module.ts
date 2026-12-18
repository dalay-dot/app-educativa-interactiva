import { Global, Module } from '@nestjs/common';
import { AccessPolicy } from './access-policy';
import { AuditService } from './audit.service';

@Global()
@Module({ providers: [AccessPolicy, AuditService], exports: [AccessPolicy, AuditService] })
export class CommonModule {}
