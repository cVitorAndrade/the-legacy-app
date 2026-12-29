import { access, readFile } from 'fs/promises';
import { resolve } from 'path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from 'src/app.module';
import { DeployFederationUseCase } from 'src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case';
import { FederationSlugAlreadyExistsError } from 'src/modules/federation/application/errors/federation-slug-already-exists.error';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { CreateIdentityUseCase } from 'src/modules/identity/application/use-cases/create-identity/create-identity.use-case';
import { CreateUserUseCase } from 'src/modules/user/application/use-cases/create-user/create-user.use-case';
import { FindUserByEmailUseCase } from 'src/modules/user/application/use-cases/find-user-by-email/find-user-by-email.use-case';
import { HasherProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';

const DEMO_OWNER_EMAIL = 'comissao@thelegacy.gg';

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function runSeed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'seed:dev não pode ser executado com NODE_ENV=production por segurança.',
    );
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const findUserByEmail = app.get(FindUserByEmailUseCase);
    const createUser = app.get(CreateUserUseCase);
    const createIdentity = app.get(CreateIdentityUseCase);
    const hasherProvider = app.get(HasherProvider);
    const getDefaultCatalog = app.get(GetDefaultOptionFileCatalogUseCase);
    const parseAndStoreOpt = app.get(ParseAndStoreOptionFileUseCase);
    const deployFederation = app.get(DeployFederationUseCase);

    let owner = await findUserByEmail.execute({ email: DEMO_OWNER_EMAIL });
    if (!owner) {
      owner = await createUser.execute({
        name: 'Comissão The Legacy',
        email: DEMO_OWNER_EMAIL,
        username: 'comissao_legacy',
      });
      const passwordHash = await hasherProvider.hash('LegacyDev#2026');
      await createIdentity.execute({
        userId: owner.id,
        provider: AuthProvider.LOCAL,
        providerId: owner.email,
        passwordHash,
      });
    }

    let snapshot = await getDefaultCatalog.execute();
    if (!snapshot) {
      const defaultOptPath = resolve(
        process.cwd(),
        '../../opt/KONAMI-WIN32PES6OPT',
      );
      if (await fileExists(defaultOptPath)) {
        const buffer = await readFile(defaultOptPath);
        const imported = await parseAndStoreOpt.execute({
          fileName: 'KONAMI-WIN32PES6OPT',
          name: DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME,
          buffer,
          setAsDefaultTemplate: true,
          isOfficialTemplate: true,
          uploadedByUserId: owner.id,
        });
        snapshot = imported.snapshot;
      }
    }

    if (!snapshot) {
      throw new Error(
        'Nenhum template OPT padrão encontrado no banco nem em opt/KONAMI-WIN32PES6OPT. Importe primeiro com pnpm --filter api opt:import-template.',
      );
    }

    const clubPool = snapshot.clubs.slice(0, 16);
    const playerPool = [...snapshot.players]
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 420);

    const demoDefinitions = [
      {
        name: 'Master Liga Brasil (MLB)',
        slug: 'master-liga-brasil',
        seasonName: 'Temporada 01 — 2026',
        description:
          'Comunidade oficial de Master Liga online de PES 6 com economia isolada, 2 divisões e Copa Nacional.',
        visibility: 'public' as const,
        launchMode: 'open_registrations' as const,
        clubAssignmentMode: 'self_pick' as const,
        clubsSlice: clubPool.slice(0, 8),
        budget: 80_000_000,
      },
      {
        name: 'Liga Firebird Europeia',
        slug: 'liga-firebird-europeia',
        seasonName: 'Temporada 05',
        description:
          'Campeonato europeu de pontos corridos com clubes clássicos do PES 6 e sorteio de clubes por seed.',
        visibility: 'request' as const,
        launchMode: 'open_registrations' as const,
        clubAssignmentMode: 'club_draw' as const,
        clubsSlice: clubPool.slice(8, 14),
        budget: 65_000_000,
      },
      {
        name: 'Copa Elitária X1',
        slug: 'copa-elitaria-x1',
        seasonName: 'Split 01 — 2026',
        description:
          'Circuito competitivo com times originais do PES 6 Vanilla, Mata-Mata Final e comissão dedicada.',
        visibility: 'public' as const,
        launchMode: 'open_registrations' as const,
        clubAssignmentMode: 'admin_assign' as const,
        clubsSlice: clubPool.slice(0, 6),
        budget: 50_000_000,
      },
    ];

    const created: string[] = [];
    const skipped: string[] = [];

    for (const demo of demoDefinitions) {
      const selectedClubIds = demo.clubsSlice.map((c) =>
        String(c.optClubIndex),
      );
      const selectedPlayerIds = playerPool.map((p) => String(p.optPlayerId));
      const half = Math.max(2, Math.floor(selectedClubIds.length / 2));

      try {
        const receipt = await deployFederation.execute({
          ownerUserId: owner.id,
          identity: {
            name: demo.name,
            slug: demo.slug,
            seasonName: demo.seasonName,
            patchLabel: snapshot.name,
            description: demo.description,
            visibility: demo.visibility,
            launchMode: demo.launchMode,
          },
          clubAssignment: {
            mode: demo.clubAssignmentMode,
            allowPreferenceList: true,
            hidePreDrawnRoster: true,
            respectDivisionsOnDraw: true,
            allowWaitlistWhenFull: true,
            allowSpectatorOrAdminWithoutClub: true,
          },
          setup: {
            optSnapshotId: snapshot.id,
            positionCounts: {
              goalkeepers: 2,
              defenders: 6,
              midfielders: 8,
              forwards: 4,
            },
            selectedClubIds,
            selectedPlayerIds,
            overallRules: [],
            preAllocatedPlayers: [],
          },
          competitions: {
            leagues: [
              {
                id: `${demo.slug}-serie-a`,
                name: 'Série A Elite',
                acronym: 'SAE',
                divisionLevel: 1,
                clubsCount: half,
                clubIds: selectedClubIds.slice(0, half),
                color: '#9cff93',
                leagueFormat: 'points',
                format: 'round_trip',
                alternateHomeAway: true,
                pointsWin: 3,
                pointsDraw: 1,
                pointsLoss: 0,
                tiebreakers: ['wins', 'goal_diff', 'goals_for', 'draw'],
                promotionSlots: 0,
                relegationSlots: 1,
                relegationDestinationId: `${demo.slug}-serie-b`,
              },
              {
                id: `${demo.slug}-serie-b`,
                name: 'Série B Acesso',
                acronym: 'SRB',
                divisionLevel: 2,
                clubsCount: selectedClubIds.length - half,
                clubIds: selectedClubIds.slice(half),
                color: '#00e3fd',
                leagueFormat: 'points',
                format: 'round_trip',
                alternateHomeAway: true,
                pointsWin: 3,
                pointsDraw: 1,
                pointsLoss: 0,
                tiebreakers: ['wins', 'goal_diff', 'goals_for', 'draw'],
                promotionSlots: 1,
                promotionDestinationId: `${demo.slug}-serie-a`,
                relegationSlots: 0,
              },
            ],
            cups: [
              {
                id: `${demo.slug}-copa`,
                name: 'Copa Nacional',
                acronym: 'CPN',
                category: 'main',
                color: '#ffe333',
                totalSlots: selectedClubIds.length,
                cupFormat: 'knockout',
                knockoutLegs: 'two_legs',
                finalLegs: 'single_leg',
                knockoutTiebreak: 'extra_time_penalties',
                awayGoalsRule: false,
                seedingMode: 'seeded_ranking',
                thirdPlaceMatch: false,
                qualificationRules: [
                  {
                    sourceType: 'all_federation',
                    positionFrom: 1,
                    slotsCount: selectedClubIds.length,
                    entryStage: 'initial',
                  },
                ],
              },
            ],
          },
          finances: {
            budgetMode: 'single_value',
            singleBudget: demo.budget,
            currencyPreset: 'EUR',
            currencySymbol: '€',
            seasonRolloverMode: 'accumulate',
            seasonInjection: null,
            balanceCap: null,
            divisionMovementAdjustmentEnabled: false,
            promotionBonus: 0,
            relegationPenalty: 0,
            reserveBalanceOnBid: true,
            negativeBalanceMode: 'block',
            negativeBalanceLimit: 0,
            salariesEnabled: true,
            ovrSalaryTiers: [
              {
                id: 'tier-1',
                minOverall: 90,
                maxOverall: 99,
                salaryPerRound: 250_000,
              },
              {
                id: 'tier-2',
                minOverall: 80,
                maxOverall: 89,
                salaryPerRound: 120_000,
              },
              {
                id: 'tier-3',
                minOverall: 1,
                maxOverall: 79,
                salaryPerRound: 25_000,
              },
            ],
            salaryBillingCycle: 'per_closed_round',
            loanSalaryPayer: 'receiving_club',
            salaryCapEnabled: false,
            salaryCapAmount: 0,
            salaryCapExceedAction: 'block_signings',
            salaryCapFineAmount: 0,
            salaryCapPointsDeduction: 0,
            winBonusEnabled: false,
            winBonusAmount: 0,
            drawBonusEnabled: false,
            drawBonusAmount: 0,
            goalScoredBonusEnabled: false,
            goalScoredBonusAmount: 0,
            cleanSheetBonusEnabled: false,
            cleanSheetBonusAmount: 0,
            lossPenaltyEnabled: false,
            lossPenaltyAmount: 0,
            matchBonusAppliesTo: { leagues: true, cups: false },
            positionPrizesEnabled: false,
            cupPrizesEnabled: false,
            topScorerPrizeEnabled: false,
            topScorerPrizeAmount: 0,
            bestGoalkeeperPrizeEnabled: false,
            bestGoalkeeperPrizeAmount: 0,
            fairPlayPrizeEnabled: false,
            fairPlayPrizeAmount: 0,
            topAssisterPrizeEnabled: false,
            topAssisterPrizeAmount: 0,
            mostMotmsPrizeEnabled: false,
            mostMotmsPrizeAmount: 0,
            highestAvgRatingPrizeEnabled: false,
            highestAvgRatingPrizeAmount: 0,
            prizePayoutTiming: 'on_season_close',
            balanceVisibility: 'public',
            manualAdminAdjustmentEnabled: true,
            marketPurchaseTaxEnabled: false,
            marketPurchaseTaxPercent: 0,
            playerReleaseRefundMode: 'none',
            playerReleaseRefundPercent: 0,
            ovrReferenceValueEnabled: false,
            ovrReferenceValueTiers: [],
            fixedRoundRevenueEnabled: false,
            fixedRoundRevenueAmount: 0,
            negativeBalanceRoundFineEnabled: false,
            negativeBalanceRoundFineAmount: 0,
          },
          operations: {
            registerMode: 'any',
            autoConfirmMatchingScore: true,
            resultDetailLevel: 'full_with_cards',
            playerRatingsMode: 'optional',
            technicalStatsEnabled: false,
            requireScoreScreenshot: false,
            approvalMode: 'auto_timed',
            autoApprovalHours: 24,
            conflictResolver: 'admin_or_commissioner',
            postRoundGraceHours: 6,
            expireAction: 'notify_admin',
            expireExtendHours: 24,
            earlyWarningEnabled: false,
            earlyWarningHours: 12,
            woDefaultWinnerGoals: 3,
            woFineEnabled: false,
            woFineAmount: 0,
            woSeasonLimitEnabled: false,
            woSeasonLimitCount: 3,
            cardCountScope: 'per_competition',
            yellowCardSuspensionEnabled: true,
            yellowCardsThreshold: 3,
            yellowCardResetMode: 'never',
            yellowCardResetRounds: 10,
            redCardSuspensionEnabled: true,
            redCardSuspensionMatches: 1,
            trainingEnabled: true,
            trainingProgressBy: 'closed_round',
            trainingAllowStats: true,
            trainingAllowSpecialSkills: true,
            trainingAllowPositions: true,
            trainingDurationMultiplier: '1',
            trainingClubSlotLimit: 6,
            maxAttributeCap: 99,
            auctionOpenerRole: 'members_with_approval',
            directProposalsEnabled: true,
            directProposalApprovalMode: 'admin_after_accept',
            directProposalResponseHours: 24,
            allowCounterProposals: true,
            allowPlayerSwaps: true,
            minTransferPriceMode: 'none',
            minTransferPriceFixedAmount: 0,
            minTransferPriceOvrPercent: 50,
            windowRegime: 'always_open',
            transferWindows: [],
            windowTransferLimitsEnabled: false,
            maxIncomingPerWindow: 5,
            maxOutgoingPerWindow: 5,
            auctionDefaultDurationHours: 24,
            auctionMinIncrementMode: 'fixed_amount',
            auctionMinIncrementFixedAmount: 500_000,
            auctionMinIncrementPercent: 5,
            auctionHiddenReserveEnabled: false,
            auctionAntiSnipingEnabled: true,
            auctionAntiSnipingWindowMinutes: 5,
            auctionAntiSnipingExtensionMinutes: 5,
            loansEnabled: true,
            loanMaxDurationRounds: 10,
            loanOriginCanRecall: false,
          },
          draft: {
            engineVersion: '1.0.0',
            configVersion: 1,
            draftMode: 'balanced_auto',
            executionTiming: 'post_deploy',
            seed: `SEED-${demo.slug.toUpperCase()}`,
            isDrawLocked: false,
            allowPostDeployReroll: true,
            maxPostDeployRerolls: 2,
            balanceOvrEnabled: true,
            maxOvrSpreadTenths: 15,
            clubOrderMode: 'random_seed',
            divisionPriority: 'lower_first',
            manualClubOrder: [],
            surplusPolicy: 'free_agents',
            pickTimerSeconds: 120,
            timeoutPolicy: 'auto_pick_best_fit',
            rosterSnapshot: null,
          },
          manifestFingerprint: `SEED-${demo.slug.slice(0, 8).toUpperCase()}`,
        });
        created.push(`${receipt.slug} (${receipt.inviteCode})`);
      } catch (err) {
        if (err instanceof FederationSlugAlreadyExistsError) {
          skipped.push(demo.slug);
          continue;
        }
        throw err;
      }
    }

    process.stdout.write(
      `${JSON.stringify(
        {
          status: 'ok',
          snapshotUsed: `${snapshot.name} (${snapshot.clubsCount} clubes, ${snapshot.playersCount} atletas)`,
          created,
          skipped,
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    await app.close();
  }
}

runSeed().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Erro ao executar seed dev: ${message}\n`);
  process.exit(1);
});
