// @ts-nocheck
/* Parâmetros de criptografia do bloqueio e do backup cifrado. NÃO mudar sem revisão do Pedro (RN-41 a RN-46, SEC-01 a SEC-10):
   mudar iterações ou formato quebra a leitura de PIN e backups já existentes. */
export const SEG_PIN_ITER = 600000;
export const BACKUP_ITER = 1000000, BACKUP_ITER_MIN = 100000, BACKUP_ITER_MAX = 3000000;
export const BACKUP_FORMATO = 'zion-agenda-backup-cifrado';
