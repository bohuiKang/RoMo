/**
 * 확정된 OCR 정보가 있어 영수증 스캔 하단 시트 오픈을 차단해야 하는지 여부를 반환합니다.
 * @param confirmedOcr 확정된 OCR 상태 객체
 * @returns 차단 여부 (true: 차단, false: 허용)
 */
export function shouldBlockReceiptScanOpen(confirmedOcr: unknown): boolean {
  return Boolean(confirmedOcr);
}
