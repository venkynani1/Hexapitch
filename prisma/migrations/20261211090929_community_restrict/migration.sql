-- AlterTable
ALTER TABLE "CandidateProfile" ADD COLUMN     "communityRestrictedUntil" TIMESTAMP(3),
ADD COLUMN     "ownedItems" TEXT[];
