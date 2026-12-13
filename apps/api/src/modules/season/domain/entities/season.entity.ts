import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { Replace } from 'src/utils/replace';
import {
  FEDERATION_LAUNCH_MODES,
  FederationLaunchMode,
  SEASON_STATUSES,
  SeasonStatus,
  deriveSeasonStatusFromLaunchMode,
} from '../enums/season-status.enum';

const VALID_STATUSES = new Set<string>(SEASON_STATUSES);
const VALID_LAUNCH_MODES = new Set<string>(FEDERATION_LAUNCH_MODES);

export interface SeasonProps {
  federationId: string;
  number: number;
  name: string;
  status: SeasonStatus;
  launchMode: FederationLaunchMode;
  rulesVersion: number;
  setupConfig: JsonObject;
  financesConfig: JsonObject;
  operationsConfig: JsonObject;
  draftConfig: JsonObject;
  manifestSnapshot: JsonObject | null;
  manifestFingerprint: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Season {
  private _id: string;
  private props: SeasonProps;

  constructor(
    props: Replace<
      SeasonProps,
      {
        status?: SeasonStatus;
        rulesVersion?: number;
        manifestSnapshot?: JsonObject | null;
        manifestFingerprint?: string | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    if (!federationId) {
      throw new DomainError('federationId é obrigatório na temporada.', {
        code: 'INVALID_SEASON',
      });
    }

    const name = props.name.trim();
    if (name.length < 2 || name.length > 50) {
      throw new DomainError(
        'O nome da temporada deve ter entre 2 e 50 caracteres.',
        { code: 'INVALID_SEASON' },
      );
    }

    if (!Number.isInteger(props.number) || props.number < 1) {
      throw new DomainError(
        'O número da temporada deve ser um inteiro positivo.',
        { code: 'INVALID_SEASON' },
      );
    }

    if (!VALID_LAUNCH_MODES.has(props.launchMode)) {
      throw new DomainError('Modo de lançamento da temporada inválido.', {
        code: 'INVALID_SEASON',
      });
    }

    const status =
      props.status ?? deriveSeasonStatusFromLaunchMode(props.launchMode);
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de temporada inválido.', {
        code: 'INVALID_SEASON',
      });
    }

    const rulesVersion = props.rulesVersion ?? 1;
    if (!Number.isInteger(rulesVersion) || rulesVersion < 1) {
      throw new DomainError('rulesVersion deve ser um inteiro >= 1.', {
        code: 'INVALID_SEASON',
      });
    }

    const now = props.createdAt ?? new Date();

    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      number: props.number,
      name,
      status,
      launchMode: props.launchMode,
      rulesVersion,
      setupConfig: props.setupConfig,
      financesConfig: props.financesConfig,
      operationsConfig: props.operationsConfig,
      draftConfig: props.draftConfig,
      manifestSnapshot: props.manifestSnapshot ?? null,
      manifestFingerprint: props.manifestFingerprint ?? null,
      createdAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get number(): number {
    return this.props.number;
  }
  get name(): string {
    return this.props.name;
  }
  get status(): SeasonStatus {
    return this.props.status;
  }
  get launchMode(): FederationLaunchMode {
    return this.props.launchMode;
  }
  get rulesVersion(): number {
    return this.props.rulesVersion;
  }
  get setupConfig(): JsonObject {
    return this.props.setupConfig;
  }
  get financesConfig(): JsonObject {
    return this.props.financesConfig;
  }
  get operationsConfig(): JsonObject {
    return this.props.operationsConfig;
  }
  get draftConfig(): JsonObject {
    return this.props.draftConfig;
  }
  get manifestSnapshot(): JsonObject | null {
    return this.props.manifestSnapshot;
  }
  get manifestFingerprint(): string | null {
    return this.props.manifestFingerprint;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
