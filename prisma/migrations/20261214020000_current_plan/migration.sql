ALTER TABLE "Plan" ADD COLUMN "current" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Plan" SET "current"=true WHERE "id"=(SELECT p."id" FROM "Plan" p WHERE p."userId"="Plan"."userId" AND p."termId"="Plan"."termId" ORDER BY p."createdAt" DESC,p."id" DESC LIMIT 1);
CREATE UNIQUE INDEX "Plan_one_current_per_term" ON "Plan"("userId","termId") WHERE "current"=true;
