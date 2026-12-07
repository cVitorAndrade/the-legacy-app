import { DefaultFederationAccessChecker } from './default-federation-access-checker.adapter';

describe('DefaultFederationAccessChecker', () => {
  it('opera em modo fail-closed retornando sempre null', async () => {
    const checker = new DefaultFederationAccessChecker();

    await expect(checker.findMembership()).resolves.toBeNull();
  });
});
