import { useData } from "@/lib/api/api";
import * as workFragments from "@/lib/api/work.fragments";
import {
  branchesByQuery,
  branchesHighlightsByAgency,
  branchHoldings,
} from "@/lib/api/branches.fragments";
import { getLibraryType, LibraryTypeEnum } from "@/lib/utils";
import { dateToShortDate } from "@/utils/datetimeConverter";
import { useMemo } from "react";
import groupBy from "lodash/groupBy";
import uniq from "lodash/uniq";
import Translate from "@/components/base/translate";

import * as localizationsFragments from "@/lib/api/localizations.fragments";

const BIBDK_AGENCY_ID = "190101";

export const HoldingStatusEnum = Object.freeze({
  ON_SHELF: "ON_SHELF",
  ON_SHELF_RESTRICTED: "ON_SHELF_RESTRICTED",
  NOT_ON_SHELF: "NOT_ON_SHELF",
  UNKNOWN: "UNKNOWN",
});

export const RestrictionStatusEnum = Object.freeze({
  NOT_FOR_LOAN: "NOT_FOR_LOAN",
  NO_AUTOMATIC_ILL: "NO_AUTOMATIC_ILL",
  COPY_INSTEAD_OF_LOAN: "COPY_INSTEAD_OF_LOAN",
  SUPERVISED_READING_ROOM_ONLY: "SUPERVISED_READING_ROOM_ONLY",
  BEING_ACQUIRED: "BEING_ACQUIRED",
  ON_SITE_USE_ONLY: "ON_SITE_USE_ONLY",
  OWN_USERS_ONLY: "OWN_USERS_ONLY",
  UNKNOWN: "UNKNOWN",
});

/**
 * Lamp and message for a status and restriction from the publicLibraries holdings.
 * Shared by agencies and branches. onShelfText is what we say about what is on the shelf,
 * e.g. "Hjemme på 2 afdelinger" for an agency or "2 på hylden" for a branch.
 * ownedByAgency tells if the agency owns the material, when a branch has no status.
 */
function getStatusMappings(
  { status, restriction } = {},
  onShelfText,
  ownedByAgency
) {
  const { ON_SHELF, ON_SHELF_RESTRICTED, NOT_ON_SHELF, UNKNOWN } =
    HoldingStatusEnum;
  const { OWN_USERS_ONLY, NOT_FOR_LOAN } = RestrictionStatusEnum;

  let src, alt, message;
  if (status === ON_SHELF) {
    src = "status__green.svg";
    alt = "lamp_alt_ON_SHELF";
    message = onShelfText;
  } else if (status === ON_SHELF_RESTRICTED && restriction === OWN_USERS_ONLY) {
    src = "status__green_nofill.svg";
    alt = "lamp_alt_ON_SHELF";
    message =
      onShelfText +
      Translate({ context: "localizations", label: "home_loan_restricted" });
  } else if (status === ON_SHELF_RESTRICTED && restriction === NOT_FOR_LOAN) {
    src = "status__red.svg";
    alt = "lamp_alt_NOT_OWNED";
    message =
      onShelfText +
      Translate({ context: "localizations", label: "home_not_for_loan" });
  } else if (status === ON_SHELF_RESTRICTED) {
    const limitedAccess = Translate({
      context: "order",
      label: "own-users-only",
    });
    src = "status__red.svg";
    alt = "lamp_alt_NOT_OWNED";
    message = `${onShelfText}. ${limitedAccess}`;
  } else if (status === NOT_ON_SHELF) {
    src = "status__yellow.svg";
    alt = "lamp_alt_NOT_ON_SHELF";
    message = Translate({
      context: "localizations",
      label: "order_now_pickup_at_some_point",
    });
  } else if (status === UNKNOWN) {
    src = "status__grey.svg";
    alt = "lamp_alt_UNKNOWN_STATUS";
    message = Translate({
      context: "localizations",
      label: "agency_shelf_status_unknown",
    });
  } else if (ownedByAgency) {
    // The agency owns the material, but this branch does not
    src = "status__red.svg";
    alt = "lamp_alt_NOT_OWNED";
    message = Translate({ context: "holdings", label: "message_NOT_ON_SHELF" });
  } else {
    // No status means it is not in the publicLibraries holdings, i.e. it does not own the material
    src = "status__red.svg";
    alt = "lamp_alt_NOT_OWNED";
    message = Translate({ context: "holdings", label: "message_NOT_OWNED" });
  }

  return {
    lamp: { src, alt: Translate({ context: "holdings", label: alt }) },
    message,
  };
}

/**
 * Places without public access, like book storage, are not shown as branches.
 * They are either unknown in VIP or service points.
 */
function isUnlistedBranch(branch) {
  return !branch?.branch || branch.branch.type === "servicepunkt";
}

/**
 * The branches of an agency from the publicLibraries holdings.
 * When agencyId identifies a branch, the branch itself is included with the agency's status.
 */
function getBranches(agency) {
  const branches = agency?.branches ?? [];
  if (!agency?.branch) {
    return branches;
  }
  return [
    {
      branchId: agency.agencyId,
      branch: agency.branch,
      status: agency.status,
      restriction: agency.restriction,
    },
    ...branches.filter((branch) => branch.branchId !== agency.agencyId),
  ];
}

/**
 * Maps an agency from the publicLibraries holdings to what the agency row shows.
 */
function getAgencyMappings(agency) {
  const agencyId = agency?.agencyId;
  const onShelfBranchCount = agency?.onShelfBranchCount ?? 0;

  // "Hjemme på 2 afdelinger", "Hjemme på én afdeling" or just "Hjemme"
  let home = Translate({
    context: "localizations",
    label: "home_no_branch_specified",
  });
  if (onShelfBranchCount > 0) {
    const several = onShelfBranchCount > 1;
    const isDanishPublicLibrary =
      getLibraryType(agencyId) === LibraryTypeEnum.DANISH_PUBLIC_LIBRARY;
    const homeAt = Translate({
      context: "localizations",
      label: several ? "home_at_branches" : "home_at_1_branch",
      vars: [onShelfBranchCount],
    });
    const branches = Translate({
      context: "localizations",
      label: !isDanishPublicLibrary
        ? "or_more_branches"
        : several
        ? "branches"
        : "branch",
    });
    home = `${homeAt} ${branches}`;
  }

  const { lamp, message } = getStatusMappings(agency, home);

  // Places without public access are not in the branch list, so we tell how many have the material on the shelf
  const agencyBranches = getBranches(agency);
  const unlistedOnShelfCount = agencyBranches.filter(
    (branch) =>
      isUnlistedBranch(branch) &&
      (branch.status === HoldingStatusEnum.ON_SHELF ||
        branch.status === HoldingStatusEnum.ON_SHELF_RESTRICTED)
  ).length;
  const listedOnShelf = agencyBranches.some(
    (branch) =>
      !isUnlistedBranch(branch) && branch.status === HoldingStatusEnum.ON_SHELF
  );

  let agencyMessage;
  if (agency?.expectedAvailable) {
    agencyMessage = Translate({
      context: "holdings",
      label: "message_expectedAgencyReturnDate",
      vars: [dateToShortDate(agency.expectedAvailable)],
      renderAsHtml: true,
    });
  } else if (!listedOnShelf && unlistedOnShelfCount > 0) {
    agencyMessage = Translate({
      context: "holdings",
      label:
        unlistedOnShelfCount > 1
          ? "message_unlisted_at_branches"
          : "message_unlisted_at_1_branch",
      vars: [unlistedOnShelfCount],
    });
  }

  return {
    agencyId,
    name:
      agency &&
      ((agency.agency ?? agency.branch)?.name ?? `MANGLER: navn (${agencyId})`),
    agencyHoldingsLamp: lamp,
    agencyAvailabilityMessage: message,
    agencyMessage,
    // The number of copies can't be trusted when the status is unknown
    copyCount:
      agency?.status !== HoldingStatusEnum.UNKNOWN
        ? agency?.copyCount
        : undefined,
    lookupUrl: (agency?.agency ?? agency?.branch)?.lookupUrl,
    incomplete: agency?.incomplete,
  };
}

/**
 * Maps a branch from the publicLibraries holdings to what the branch row shows.
 */
function getBranchMappings(branch, agency) {
  const branchId = branch?.branchId;
  // When the agency status is unknown, we don't know if a branch without holdings has the material
  const status =
    branch?.status ??
    (agency?.status === HoldingStatusEnum.UNKNOWN
      ? HoldingStatusEnum.UNKNOWN
      : undefined);
  const onShelfCount = branch?.onShelfCount ?? 0;

  // "2 på hylden" when we know the number of copies on the shelf, otherwise "På hylden"
  const onShelf = Translate({ context: "holdings", label: "message_ON_SHELF" });
  const onShelfText =
    onShelfCount > 0 ? `${onShelfCount} ${onShelf.toLowerCase()}` : onShelf;

  const { lamp, message } = getStatusMappings(
    { ...branch, status },
    onShelfText,
    !!agency?.status
  );

  return {
    agencyId: agency?.agencyId,
    branchId,
    name: branch?.branch?.name ?? `MANGLER: navn (${branchId})`,
    status,
    holdingsLamp: lamp,
    holdingsMessage: message,
  };
}

/**
 * Only waits for the complete holdings when the agency is missing or incomplete in the first response.
 */
function isAgencyLoading(isLoading, agency) {
  return isLoading && !(agency && !agency.incomplete);
}

function findAgency(data, agencyId) {
  return data?.agencies?.find((entry) => entry.agencyId === agencyId);
}

/**
 * The publicLibraries holdings that the other holdings hooks build on.
 * With complete, it makes an extra call that waits for all agencies, when the first response is incomplete.
 */
function useHoldingsData({ workId, pids, complete = false }) {
  // Check if this is a request for multiple pids, where the result is aggregated
  // across multiple manifestations (merged result), or a request for a single pid, where
  // we have an optimized way of fetching all manifestations in one request.
  const mergePids = pids?.length > 1;

  // When we are not merging, we need to fetch all physical pids in the work
  const workData = useData(
    workId && !mergePids && workFragments.cacheWork({ workId })
  );

  // And get list of pids for all physical manifestations
  const allPhysicalPids = useMemo(
    () =>
      workData?.data?.work?.manifestations?.mostRelevant
        ?.filter((m) => m.accessTypes.some((at) => at.code === "PHYSICAL"))
        ?.map((m) => m.pid),
    [workData?.data]
  );

  const pidsToFetch = mergePids ? pids : allPhysicalPids;
  const variables = pidsToFetch?.length > 0 && {
    agencyId: BIBDK_AGENCY_ID,
    pids: pidsToFetch,
    mergePids,
  };
  const completeQuery =
    variables &&
    localizationsFragments.holdingsPublicLibraries({
      ...variables,
      complete: true,
    });

  const {
    data: maybeIncompleteData,
    isLoading: isLoadingMaybeIncomplete,
    isSlow,
  } = useData(
    variables &&
      localizationsFragments.holdingsPublicLibraries({
        ...variables,
        complete: false,
      })
  );

  // Is the data we fetched incomplete?
  const incomplete =
    maybeIncompleteData?.holdings?.publicLibraries?.incomplete === true;

  // When data is incomplete, we make a call that waits up to 30 seconds.
  const { data: dataComplete, isLoading: isLoadingComplete } = useData(
    complete && incomplete && completeQuery
  );

  const isLoading =
    workData.isLoading || isLoadingMaybeIncomplete || isLoadingComplete;
  const data = dataComplete || maybeIncompleteData;

  const group = mergePids
    ? data?.holdings?.publicLibraries?.groups?.[0]
    : data?.holdings?.publicLibraries?.groups?.find(
        (group) => group.ids?.[0] === pids?.[0]
      );

  return { data: group, isLoading, isSlow, completeQuery };
}

/**
 * Links for POs to see the complete publicLibraries holdings in GraphiQL and in the holdings service.
 */
function getDebugUrls(completeQuery) {
  if (!completeQuery) {
    return {};
  }
  const { query, variables } = completeQuery;
  const graphiqlUrl = `https://fbi-api.dbc.dk/graphiql?query=${encodeURIComponent(
    query
  )}&variables=${encodeURIComponent(JSON.stringify(variables))}`;

  // Same request as FBI API makes to the holdings service
  const params = new URLSearchParams({ agencyId: variables.agencyId });
  variables.id.forEach((pid) => params.append("id", pid));
  if (variables.mergePids) {
    params.set("mergePids", "true");
  }
  params.set("complete", "true");
  const holdingsServiceUrl = `http://all-holdings.cisterne.svc.cloud.dbc.dk/api/v1/holdings-service/public-libraries?${params}`;

  return { graphiqlUrl, holdingsServiceUrl };
}

/**
 * Number of agencies that own the material. Does not wait for the complete holdings.
 */
export function useHoldingsAgencyCount({ workId, pids }) {
  const { data, isLoading, isSlow } = useHoldingsData({ workId, pids });
  return { count: data?.agencies?.length ?? 0, isLoading, isSlow };
}

/**
 * Holdings for one agency from the publicLibraries holdings.
 */
export function useHoldingsForAgency({ agencyId, workId, pids }) {
  const { data, isLoading } = useHoldingsData({
    workId,
    pids,
    complete: true,
  });
  const agency = useMemo(() => findAgency(data, agencyId), [data, agencyId]);
  const agencyMappings = useMemo(() => getAgencyMappings(agency), [agency]);

  return {
    ...agencyMappings,
    isLoading: isAgencyLoading(isLoading, agency),
  };
}

/**
 * Danish alphabetical order, with agencies without a name last.
 */
function sortByAgencyName(a, b) {
  if (!a.name || !b.name) {
    return Number(!a.name) - Number(!b.name);
  }
  return a.name.localeCompare(b.name, "da");
}

/**
 * The agencies for the localizations list. Without a query it is the agencies that own the material.
 * With a query it is the agencies with branches matching the query, with holdings for those that own the material.
 */
export function useHoldingsForAgencies({ workId, pids, query }) {
  const { data, isLoading, completeQuery } = useHoldingsData({
    workId,
    pids,
    complete: true,
  });
  const { data: queryData, isLoading: queryIsLoading } = useData(
    query && branchesByQuery({ q: query, limit: 100 })
  );

  const agencies = useMemo(() => {
    // Does not wait for the complete holdings, agencies not yet complete are marked incomplete
    if ((isLoading && !data) || queryIsLoading) {
      return undefined;
    }
    if (!query) {
      return data?.agencies?.map(getAgencyMappings).sort(sortByAgencyName);
    }
    const branches = queryData?.branches?.result?.filter(
      (branch) => branch.branchType !== "servicepunkt"
    );
    return Object.values(groupBy(branches, "agencyId"))
      .map((agencyBranches) => {
        const agencyId = agencyBranches[0].agencyId;
        const agencyMappings = getAgencyMappings(findAgency(data, agencyId));
        return {
          ...agencyMappings,
          agencyId,
          name: agencyMappings.name ?? agencyBranches[0].agencyName,
          agencyHighlight: agencyBranches
            .flatMap((branch) => branch.highlights ?? [])
            .find((highlight) => highlight.key === "agencyName")?.value,
          branchesWithHighlights: agencyBranches,
        };
      })
      .sort(
        (a, b) =>
          Number(!!b.agencyHighlight) - Number(!!a.agencyHighlight) ||
          sortByAgencyName(a, b)
      );
  }, [isLoading, queryIsLoading, query, data, queryData]);

  return {
    agencies,
    noHoldingsLamp: getStatusMappings().lamp,
    isLoading: isLoading || queryIsLoading,
    ...getDebugUrls(completeQuery),
  };
}

/**
 * All branches of one agency, with holdings from the publicLibraries holdings.
 */
export function useHoldingsForBranches({ agencyId, workId, pids }) {
  const { data, isLoading } = useHoldingsData({
    workId,
    pids,
    complete: true,
  });
  const agency = useMemo(() => findAgency(data, agencyId), [data, agencyId]);
  const agencyIsLoading = isAgencyLoading(isLoading, agency);

  // publicLibraries only has the branches that own the material, so we fetch all branches of the agency
  const { data: agencyBranches, isLoading: agencyBranchesIsLoading } = useData(
    agencyId && branchesHighlightsByAgency({ agencyId })
  );

  const branches = useMemo(() => {
    if (agencyIsLoading || agencyBranchesIsLoading) {
      return undefined;
    }
    const withHoldings = getBranches(agency)
      .filter((branch) => !isUnlistedBranch(branch))
      .map((branch) => getBranchMappings(branch, agency));
    const withoutHoldings = (agencyBranches?.branches?.result ?? [])
      .filter(
        (branch) =>
          branch.branchType !== "servicepunkt" &&
          !withHoldings.some((entry) => entry.branchId === branch.branchId)
      )
      .map((branch) =>
        getBranchMappings(
          { branchId: branch.branchId, branch: { name: branch.name } },
          agency ?? { agencyId }
        )
      );
    return [...withHoldings, ...withoutHoldings].sort((a, b) =>
      a.name.localeCompare(b.name, "da")
    );
  }, [
    agencyIsLoading,
    agencyBranchesIsLoading,
    agency,
    agencyBranches,
    agencyId,
  ]);

  return { branches, isLoading: agencyIsLoading || agencyBranchesIsLoading };
}

/**
 * One branch for the branch details. Status is from the publicLibraries holdings, like in the branch list,
 * while details like shelf locations and the lookupUrl for the material are from the branch holdings.
 */
export function useHoldingsForBranch({ branchId, agencyId, workId, pids }) {
  const { data, isLoading } = useHoldingsData({
    workId,
    pids,
    complete: true,
  });
  const { data: branchData, isLoading: branchIsLoading } = useData(
    branchId && pids?.length > 0 && branchHoldings({ branchId, pids })
  );
  const agency = useMemo(() => findAgency(data, agencyId), [data, agencyId]);
  const agencyIsLoading = isAgencyLoading(isLoading, agency);

  const branch = useMemo(() => {
    const details = branchData?.branches?.result?.[0];
    if (agencyIsLoading || !details) {
      return undefined;
    }
    const { holdings, ...branchDetails } = details;
    const publicLibrariesBranch = getBranches(agency).find(
      (entry) => entry.branchId === branchId
    );
    const { status, holdingsLamp, holdingsMessage } = getBranchMappings(
      publicLibrariesBranch ?? { branchId },
      agency
    );

    return {
      ...branchDetails,
      status,
      lookupUrl: holdings?.lookupUrl,
      holdingsLamp,
      holdingsMessage,
      locations: uniq(
        holdings?.items?.map((item) =>
          [item.department, item.location, item.subLocation]
            .filter(Boolean)
            .join(" > ")
        )
      ),
    };
  }, [agencyIsLoading, branchData, agency, branchId]);

  return { branch, isLoading: agencyIsLoading || branchIsLoading };
}
