-- Add missing exchange fields expected by BudgetContribution.
ALTER TABLE public.budget_contributions
    ADD COLUMN IF NOT EXISTS exchange_rate numeric(15,6) DEFAULT 1.0;

ALTER TABLE public.budget_contributions
    ADD COLUMN IF NOT EXISTS amount_in_krw numeric(15,2);

UPDATE public.budget_contributions
SET amount_in_krw = contribution_amount * COALESCE(exchange_rate, 1.0)
WHERE amount_in_krw IS NULL;
