-- Teste grátis: todo plano passa a ser pago. Casais testam 14 dias desde a criação; fornecedores, 30 dias desde a aprovação.
ALTER TABLE "weddings" ADD COLUMN "trialEndsAt" TIMESTAMP(3) DEFAULT (now() + interval '14 days');
-- Quem já existe ganha 14 dias a partir de agora (ninguém é bloqueado na hora da publicação)
UPDATE "weddings" SET "trialEndsAt" = now() + interval '14 days';

ALTER TABLE "partner_vendors" ADD COLUMN "trialEndsAt" TIMESTAMP(3);
-- Fornecedores já aprovados e sem plano pago começam o teste agora: 30 dias com o Pro
UPDATE "partner_vendors"
SET "trialEndsAt" = now() + interval '30 days', "planTier" = 'PRO', "planExpiresAt" = now() + interval '30 days'
WHERE "curationStatus" = 'APPROVED' AND "planTier" = 'FREE';
