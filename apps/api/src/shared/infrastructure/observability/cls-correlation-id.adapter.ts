import { Injectable, Optional } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';

@Injectable()
export class ClsCorrelationIdAdapter implements CorrelationIdProvider {
  constructor(@Optional() private readonly cls?: ClsService) {}

  getCorrelationId(): string | null {
    if (!this.cls || !this.cls.isActive()) {
      return null;
    }

    const id = this.cls.getId();
    return typeof id === 'string' && id.trim().length > 0 ? id.trim() : null;
  }
}
