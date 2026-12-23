import * as Sentry from "@sentry/nextjs";
import { monitoringDsn, monitoringOptions } from "@/lib/monitoring";

// Server-side error reports. Nothing starts without a DSN.
if (monitoringDsn()) Sentry.init(monitoringOptions());
