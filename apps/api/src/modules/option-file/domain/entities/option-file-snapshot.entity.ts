import { randomUUID } from 'crypto';
import { Replace } from 'src/utils/replace';
import { OptParseError } from '../errors/opt-parse.error';
import {
  OPT_PLATFORMS,
  OptContainerMeta,
  OptParseWarning,
  OptPlatform,
  ParsedOptClub,
  ParsedOptFormation,
  ParsedOptPlayer,
  ParsedOptSquad,
} from '../types/opt-snapshot.types';

const SHA256_REGEX = /^[a-f0-9]{64}$/;
const VALID_PLATFORMS = new Set<string>(OPT_PLATFORMS);

export interface OptionFileSnapshotProps {
  sha256: string;
  name: string;
  fileName: string;
  platform: OptPlatform;
  storageKey: string | null;
  containerMeta: OptContainerMeta | null;
  projectionVersion: number;
  isOfficialTemplate: boolean;
  isDefaultTemplate: boolean;
  clubsCount: number;
  playersCount: number;
  clubs: ParsedOptClub[];
  players: ParsedOptPlayer[];
  squads: ParsedOptSquad[];
  formations: ParsedOptFormation[];
  warnings: OptParseWarning[];
  uploadedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class OptionFileSnapshot {
  private _id: string;
  private props: OptionFileSnapshotProps;

  constructor(
    props: Replace<
      OptionFileSnapshotProps,
      {
        storageKey?: string | null;
        containerMeta?: OptContainerMeta | null;
        projectionVersion?: number;
        isOfficialTemplate?: boolean;
        isDefaultTemplate?: boolean;
        clubsCount?: number;
        playersCount?: number;
        formations?: ParsedOptFormation[];
        warnings?: OptParseWarning[];
        uploadedByUserId?: string | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const sha256 = props.sha256.trim().toLowerCase();
    if (!SHA256_REGEX.test(sha256)) {
      throw new OptParseError(
        'Hash SHA-256 inválido para OptionFileSnapshot.',
        {
          code: 'OPT_SNAPSHOT_INVALID',
          field: 'sha256',
        },
      );
    }

    const name = props.name.trim();
    if (!name) {
      throw new OptParseError('Nome do snapshot OPT é obrigatório.', {
        code: 'OPT_SNAPSHOT_INVALID',
        field: 'name',
      });
    }

    const fileName = props.fileName.trim();
    if (!fileName) {
      throw new OptParseError('Nome do arquivo OPT é obrigatório.', {
        code: 'OPT_SNAPSHOT_INVALID',
        field: 'fileName',
      });
    }

    if (!VALID_PLATFORMS.has(props.platform)) {
      throw new OptParseError(
        `Plataforma OPT inválida: "${String(props.platform)}".`,
        {
          code: 'OPT_SNAPSHOT_INVALID',
          field: 'platform',
        },
      );
    }

    const projectionVersion = props.projectionVersion ?? 1;
    if (!Number.isInteger(projectionVersion) || projectionVersion < 1) {
      throw new OptParseError(
        'Versão de projeção inválida para OptionFileSnapshot.',
        {
          code: 'OPT_SNAPSHOT_INVALID',
          field: 'projectionVersion',
        },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      sha256,
      name,
      fileName,
      platform: props.platform,
      storageKey: props.storageKey ?? null,
      containerMeta: props.containerMeta ?? null,
      projectionVersion,
      isOfficialTemplate: props.isOfficialTemplate ?? false,
      isDefaultTemplate: props.isDefaultTemplate ?? false,
      clubsCount: props.clubsCount ?? props.clubs.length,
      playersCount: props.playersCount ?? props.players.length,
      clubs: props.clubs,
      players: props.players,
      squads: props.squads,
      formations: props.formations ?? [],
      warnings: props.warnings ?? [],
      uploadedByUserId: props.uploadedByUserId ?? null,
      createdAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }

  get sha256(): string {
    return this.props.sha256;
  }

  get name(): string {
    return this.props.name;
  }

  get fileName(): string {
    return this.props.fileName;
  }

  get platform(): OptPlatform {
    return this.props.platform;
  }

  get storageKey(): string | null {
    return this.props.storageKey;
  }

  get containerMeta(): OptContainerMeta | null {
    return this.props.containerMeta;
  }

  get projectionVersion(): number {
    return this.props.projectionVersion;
  }

  get isOfficialTemplate(): boolean {
    return this.props.isOfficialTemplate;
  }

  get isDefaultTemplate(): boolean {
    return this.props.isDefaultTemplate;
  }

  get clubsCount(): number {
    return this.props.clubsCount;
  }

  get playersCount(): number {
    return this.props.playersCount;
  }

  get clubs(): ParsedOptClub[] {
    return this.props.clubs;
  }

  get players(): ParsedOptPlayer[] {
    return this.props.players;
  }

  get squads(): ParsedOptSquad[] {
    return this.props.squads;
  }

  get formations(): ParsedOptFormation[] {
    return this.props.formations;
  }

  get warnings(): OptParseWarning[] {
    return this.props.warnings;
  }

  get uploadedByUserId(): string | null {
    return this.props.uploadedByUserId;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
