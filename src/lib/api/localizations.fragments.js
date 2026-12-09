import { ApiEnums } from "@/lib/api/api";

export function localizationsAgencies({ pids }) {
  return {
    apiUrl: ApiEnums.FBI_API,
    query: `
    query GetLocalizationAgencies($pids: [String!]!) {
      localizations(pids: $pids) {
        count
        agencies {
          agencyId
        }
      }
    }`,
    variables: { pids },
    slowThreshold: 3000,
  };
}

export function holdingsPublicLibraries({
  agencyId,
  pids,
  complete = false,
  mergePids = true,
}) {
  return {
    apiUrl: ApiEnums.FBI_API,
    query: `
    query HoldingsPublicLibraries($agencyId: String!, $id: [String!]!, $complete: Boolean = false, $mergePids: Boolean = true) {
      holdings {
        publicLibraries(agencyId: $agencyId, id: $id, complete: $complete, mergePids: $mergePids) {
          incomplete
          groups {
            ids
            agencies {
              agencyId
              incomplete
              agency {
                name
                lookupUrl
              }
              branch {
                name
                type
                lookupUrl
              }
              status
              copyCount
              onShelfBranchCount
              restriction
              expectedAvailable
              branches {
                branchId
                branch {
                  name
                  type
                }
                status
                onShelfCount
                restriction
              }
            }
          }
        }
      }
    }`,
    variables: { agencyId, id: pids, complete, mergePids },
    slowThreshold: 3000,
  };
}
