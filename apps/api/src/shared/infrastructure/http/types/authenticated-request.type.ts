import { Request } from 'express';
import { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { FederationAccessContext } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  federationAccess?: FederationAccessContext;
}
