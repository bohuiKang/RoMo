-- V6: Add stt_id to expenses table for STT-based expense creation
-- Mirrors the existing ocr_id column/constraints symmetrically.

-- 1. Add stt_id column (nullable FK to expense_ocr_results)
ALTER TABLE public.expenses
    ADD COLUMN stt_id bigint;

-- 2. UNIQUE constraint: one STT job can be linked to at most one expense
--    (mirrors expenses.ocr_id which has UNIQUE constraint uksttvmhx72x88csovy3vwgpxup)
ALTER TABLE public.expenses
    ADD CONSTRAINT expenses_stt_id_key UNIQUE (stt_id);

-- 3. FK constraint: stt_id references expense_ocr_results.id
--    (mirrors fkq55nji8r270qyhgd3t70uje1h for ocr_id)
ALTER TABLE public.expenses
    ADD CONSTRAINT fk_expenses_stt_id
    FOREIGN KEY (stt_id)
    REFERENCES public.expense_ocr_results(id);

-- 4. Expand source_type CHECK constraint to allow 'STT'
--    Current constraint (expenses_source_type_check) only allows 'MANUAL' and 'OCR'.
--    Without this change, inserting source_type='STT' will fail at DB level.
ALTER TABLE public.expenses
    DROP CONSTRAINT IF EXISTS expenses_source_type_check;

ALTER TABLE public.expenses
    ADD CONSTRAINT expenses_source_type_check
    CHECK (source_type IN ('MANUAL', 'OCR', 'STT'));
