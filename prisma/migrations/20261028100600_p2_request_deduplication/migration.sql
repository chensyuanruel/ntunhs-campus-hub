ALTER TABLE "Plan" ADD COLUMN "requestKey" TEXT;
CREATE UNIQUE INDEX "Plan_userId_requestKey_key" ON "Plan"("userId", "requestKey");
