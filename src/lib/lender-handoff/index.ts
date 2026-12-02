export {
  DEFAULT_LENDER_FIELD_MAP,
  MOCK_LENDER_PORTAL_CONFIGS,
  getLenderPortalConfig,
  listLenderPortalConfigs,
  upsertLenderPortalConfig,
} from "@/lib/lender-handoff/config";
export {
  buildLenderHandoffExport,
  buildLenderHandoffPayload,
  describeLenderPageStructure,
} from "@/lib/lender-handoff/export";
export type {
  LenderFieldMapEntry,
  LenderFieldSource,
  LenderHandoffExport,
  LenderHandoffPayload,
  LenderPortalConfig,
} from "@/lib/lender-handoff/types";
