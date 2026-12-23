import { startMonitoring } from "@/lib/report-error";

// Browser error reports: errors only, scrubbed of anything personal
// (src/lib/monitoring.ts). Nothing is loaded or sent without a DSN.
startMonitoring();
