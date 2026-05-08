-- Settlement History Table
CREATE TABLE IF NOT EXISTS settlement_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    plan_id BIGINT NOT NULL,
    settlement_type VARCHAR(30) NOT NULL,
    settled_dates TEXT,
    total_shared_amount DECIMAL(15, 2) NOT NULL,
    total_personal_amount DECIMAL(15, 2) NOT NULL,
    total_settlement_amount DECIMAL(15, 2) NOT NULL,
    details_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Multi-Currency support for PlanBudget
ALTER TABLE plan_budgets ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'KRW';
ALTER TABLE plan_budgets ADD COLUMN IF NOT EXISTS exchange_rate DECIMAL(15, 6) DEFAULT 1.0;
ALTER TABLE plan_budgets ADD COLUMN IF NOT EXISTS amount_in_krw DECIMAL(15, 2);

-- Multi-Currency support for BudgetContribution
ALTER TABLE budget_contributions ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'KRW';
ALTER TABLE budget_contributions ADD COLUMN IF NOT EXISTS exchange_rate DECIMAL(15, 6) DEFAULT 1.0;
ALTER TABLE budget_contributions ADD COLUMN IF NOT EXISTS amount_in_krw DECIMAL(15, 2);

-- Ensure Expense multi-currency columns exist (they should already exist based on entity)
ALTER TABLE expenses MODIFY COLUMN currency VARCHAR(10) NOT NULL DEFAULT 'KRW';
ALTER TABLE expenses MODIFY COLUMN exchange_rate DECIMAL(15, 6) NOT NULL DEFAULT 1.0;
ALTER TABLE expenses MODIFY COLUMN amount_in_krw DECIMAL(15, 2) NOT NULL DEFAULT 0.0;
