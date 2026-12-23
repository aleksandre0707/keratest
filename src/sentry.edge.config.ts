import * as Sentry from "@sentry/nextjs";
import { monitoringDsn, monitoringOptions } from "@/lib/monitoring";

// Error reports from the edge runtime. Nothing starts without a DSN.
if (monitoringDsn()) Sentry.init(monitoringOptions());
