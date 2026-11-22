-- AlterTable
ALTER TABLE `evaluations` ADD COLUMN `is_fallback` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `scored_by` VARCHAR(191) NULL;
