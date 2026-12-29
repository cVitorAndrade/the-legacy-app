export { OPT_MAX_UPLOAD_BYTES, OPT_PAYLOAD_LENGTH } from '@repo/contracts';

/** Limite máximo de headerData em containers PS2 (.psu / .xps) para evitar abuso de JSONB (A03-04). */
export const OPT_MAX_CONTAINER_HEADER_BYTES = 256 * 1024;

/** Versão atual do schema de projeção gravado em option_file_snapshots (v2 inclui formationsJson, growthType e shirtNumber nullable). */
export const CURRENT_OPT_PROJECTION_VERSION = 2;

/** Nome padrão do template oficial PES 6 Vanilla importado via CLI ou bootstrap de desenvolvimento. */
export const DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME = 'PES 6 Original (Vanilla)';
