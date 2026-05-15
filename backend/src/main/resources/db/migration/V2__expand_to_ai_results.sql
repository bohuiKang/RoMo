-- V2__expand_to_ai_results.sql
-- 기존 영수증 OCR 결과를 저장하던 테이블을 STT(음성 인식) 처리 결과도 함께 담을 수 있도록 확장합니다.

-- 1. task_type 컬럼 추가 (OCR인지 STT인지 구분)
ALTER TABLE expense_ocr_results 
ADD COLUMN task_type VARCHAR(20) DEFAULT 'OCR';

-- 기존 데이터는 모두 영수증(OCR) 결과이므로 기본값을 'OCR'로 주었습니다.
-- 이후 새로 들어오는 데이터부터는 명시적으로 'OCR' 또는 'STT'를 저장합니다.
