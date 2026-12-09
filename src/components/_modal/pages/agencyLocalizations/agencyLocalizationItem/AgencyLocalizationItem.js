import Text from "@/components/base/text/Text";
import LocalizationItemBase from "@/components/_modal/pages/base/localizationsBase/localizationItemBase/LocalizationItemBase";
import isEmpty from "lodash/isEmpty";
import { highlightMarkedWords } from "@/components/_modal/utils";
import Translate from "@/components/base/translate";

/**
 * Shows the result from querying, which is the formatted branches which the necessary data for highlighting queried fields
 * @param {Object} props
 * @param {Array.<Object.<string, any>>} props.branchesWithHighlights
 * @returns {React.ReactElement | null}
 */
function FormattedBranchesWithHighlights({ branchesWithHighlights }) {
  const branchesFormattedWithHighlights = branchesWithHighlights
    ?.filter((branch) => {
      return branch?.highlights?.some((highlight) =>
        ["name", "postalCode", "city"].includes(highlight.key),
      );
    })
    ?.map((branch) => {
      const branchName = branch?.highlights.find(
        (highlight) => highlight.key === "name",
      )?.value;
      const postalCode = branch?.highlights.find(
        (highlight) => highlight.key === "postalCode",
      )?.value;
      const city = branch?.highlights.find(
        (highlight) => highlight.key === "city",
      )?.value;
      return {
        branchName: branchName ? highlightMarkedWords(branchName) : branch.name,
        postalCode: postalCode ? highlightMarkedWords(postalCode) : null,
        city: city ? highlightMarkedWords(city) : null,
      };
    })
    ?.map((branch, index) => {
      return (
        <Text clamp={true} key={index}>
          {branch.branchName}
          {branch.postalCode && ", "}
          {branch.postalCode}
          {branch.city && ", "}
          {branch.city}
        </Text>
      );
    });

  return branchesFormattedWithHighlights?.length > 4 ? (
    <>
      {branchesFormattedWithHighlights?.slice(0, 3)}
      <Text>
        {Translate({
          context: "localizations",
          label: "additional_branches_available",
          vars: [branchesFormattedWithHighlights?.slice(3)?.length],
        })}
      </Text>
    </>
  ) : (
    <>{branchesFormattedWithHighlights}</>
  );
}

/**
 * {@link AgencyLocalizationItem} shows each agency found by {@link AgencyLocalizations}
 * @param {Object} props
 * @param {Object.<string, any>} props.context
 * @param {Object.<string, any>} props.modal
 * @param {Object.<string, any>} props.agency
 * @param {Array.<string>} props.pids
 * @param {string} props.query
 * @returns {React.ReactElement | null}
 */
export default function AgencyLocalizationItem({
  context,
  modal,
  agency,
  pids,
  query,
}) {
  const {
    agencyId,
    name,
    agencyHoldingsLamp,
    agencyAvailabilityMessage,
    agencyHighlight,
    branchesWithHighlights,
    incomplete,
  } = agency ?? {};

  return (
    <LocalizationItemBase
      branch={{ holdingsLamp: !incomplete && agencyHoldingsLamp }}
      query={query}
      itemLoading={!agency || !pids}
      modalPush={() =>
        modal.push("branchLocalizations", {
          ...context,
          title: name,
          pids: pids,
          agencyId: agencyId,
        })
      }
    >
      {agencyHighlight ? (
        <Text type={"text2"}>
          {highlightMarkedWords(agencyHighlight, "text2", "text1")}
        </Text>
      ) : (
        <Text type="text2">{name}</Text>
      )}
      {isEmpty(query) &&
        (incomplete ? (
          <Text skeleton={true} lines={1} />
        ) : (
          <Text clamp={true}>{agencyAvailabilityMessage}</Text>
        ))}
      {!isEmpty(query) && !agencyHighlight && (
        <FormattedBranchesWithHighlights
          branchesWithHighlights={branchesWithHighlights}
        />
      )}
    </LocalizationItemBase>
  );
}
