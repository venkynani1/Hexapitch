import { route } from "@/lib/api";
import { xlsxResponse } from "@/lib/xlsx";
import { activityPopularity } from "@/lib/services/analytics";

export const GET = route(async () => {
  const rows = await activityPopularity({}, 1000);
  return xlsxResponse("activities", [{ name: "Activities", columns: ["Title", "Type", "Status", "Registered", "Attended", "Conversion %", "Avg rating"], rows: rows.map((r) => [r.title, r.type, r.status, r.registered, r.attended, r.conversion, r.rating]) }]);
}, { perm: ["analytics.view"] });
