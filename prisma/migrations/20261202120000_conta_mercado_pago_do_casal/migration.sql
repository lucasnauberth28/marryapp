-- Conta do casal no Mercado Pago (OAuth) e quem recebeu cada presente.
CREATE TYPE "GiftSettlement" AS ENUM ('PLATFORM', 'CONNECTED');

ALTER TABLE "transactions" ADD COLUMN "settlement" "GiftSettlement" NOT NULL DEFAULT 'PLATFORM';
ALTER TABLE "transactions" ADD COLUMN "releaseAt" TIMESTAMP(3);

CREATE TABLE "wedding_mercadopago_connections" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "mpUserId" TEXT NOT NULL,
    "accessTokenEnc" TEXT NOT NULL,
    "refreshTokenEnc" TEXT,
    "publicKey" TEXT NOT NULL,
    "accessExpiresAt" TIMESTAMP(3) NOT NULL,
    "connectedByUserId" TEXT,
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wedding_mercadopago_connections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "wedding_mercadopago_connections_weddingId_key" ON "wedding_mercadopago_connections"("weddingId");

ALTER TABLE "wedding_mercadopago_connections" ADD CONSTRAINT "wedding_mercadopago_connections_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "weddings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
