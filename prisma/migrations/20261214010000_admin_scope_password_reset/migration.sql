ALTER TABLE "User" ADD COLUMN "adminScope" TEXT NOT NULL DEFAULT 'SYSTEM' CHECK ("adminScope" IN ('SYSTEM','COURSE'));
ALTER TABLE "User" ADD COLUMN "passwordResetRequired" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "PasswordReset" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "requestedBy" TEXT NOT NULL,
  "requestKey" TEXT NOT NULL,
  "expiresAt" DATETIME NOT NULL,
  "usedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordReset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PasswordReset_tokenHash_key" ON "PasswordReset"("tokenHash");
CREATE UNIQUE INDEX "PasswordReset_requestedBy_requestKey_key" ON "PasswordReset"("requestedBy","requestKey");
CREATE INDEX "PasswordReset_userId_idx" ON "PasswordReset"("userId");
