-- Store event timestamps as timestamps so range filters and sorting use chronological order.
ALTER TABLE "Event"
ALTER COLUMN "createdAt" TYPE TIMESTAMP(3)
USING ("createdAt"::TIMESTAMPTZ AT TIME ZONE 'UTC');

CREATE INDEX "Event_createdAt_idx" ON "Event"("createdAt");
CREATE INDEX "Event_provider_idx" ON "Event"("provider");
CREATE INDEX "Event_model_idx" ON "Event"("model");
CREATE INDEX "Event_status_idx" ON "Event"("status");
