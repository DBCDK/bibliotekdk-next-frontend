import Translate from "@/components/base/translate";
import LocalizationsBase from "@/components/_modal/pages/base/localizationsBase/LocalizationsBase";
import AgencyLocalizationItem from "./agencyLocalizationItem/AgencyLocalizationItem";
import { useState } from "react";
import isEmpty from "lodash/isEmpty";
import styles from "./AgencyLocalizations.module.css";
import Text from "@/components/base/text/Text";
import { AvailabilityLight } from "@/components/_modal/pages/base/localizationsBase/localizationItemBase/AvailabilityLight";
import cx from "classnames";
import { useHoldingsForAgencies } from "@/components/hooks/useHoldings";
import { IconLink } from "@/components/base/iconlink/IconLink";
import ExternalSvg from "@/public/icons/external_small.svg";

const PAGE_SIZE = 25;

function NoMaterialsHomeAtLocalizations({ labelBase, lamp }) {
  return (
    <LocalizationsBase.Information
      className={cx(styles.no_match_for_library_search, styles.row_wrapper)}
    >
      {lamp && <AvailabilityLight branch={{ holdingsLamp: lamp }} />}
      <div className={styles.result}>
        <Text type="text2">
          {Translate({
            context: "localizations",
            label: `${labelBase}_1`,
          })}
        </Text>
        <Text type="text2" className={styles.hint_for_no_search_results}>
          {Translate({
            context: "localizations",
            label: `${labelBase}_2`,
          })}
        </Text>
      </div>
    </LocalizationsBase.Information>
  );
}

/**
 * {@link AgencyLocalizations} presents the possible agencies with holdings or conforming to query
 *   (or message when query yields not results). It uses {@link LocalizationsBase} and its compounded components
 *
 * @param {Object} props
 * @param {Object.<string, any>} props.context
 * @param {Object.<string, any>} props.modal
 * @returns {React.ReactElement | null}
 */
export default function AgencyLocalizations({ context, modal }) {
  const { pids, workId } = context;
  const [query, setQuery] = useState("");

  const {
    agencies,
    noHoldingsLamp,
    isLoading,
    graphiqlUrl,
    holdingsServiceUrl,
  } = useHoldingsForAgencies({
    workId,
    pids,
    query,
  });

  return (
    <LocalizationsBase
      modal={modal}
      context={context}
      pids={pids}
      subheader={Translate({
        context: "localizations",
        label: "reminder_can_be_ordered_from_anywhere",
      })}
      query={query}
      setQuery={setQuery}
    >
      {!isEmpty(query) && isEmpty(agencies) && !isLoading ? (
        <NoMaterialsHomeAtLocalizations
          labelBase={"no_match_for_library_search"}
        />
      ) : isEmpty(query) && isEmpty(agencies) && !isLoading ? (
        <NoMaterialsHomeAtLocalizations
          labelBase={"no_libraries_with_material_home"}
          lamp={noHoldingsLamp}
        />
      ) : (
        <LocalizationsBase.List>
          {(agencies ?? Array(PAGE_SIZE).fill())?.map((agency, index) => (
            <li key={JSON.stringify(agency?.agencyId + "-" + index)}>
              <AgencyLocalizationItem
                context={context}
                modal={modal}
                agency={agency}
                pids={pids}
                query={query}
              />
            </li>
          ))}
        </LocalizationsBase.List>
      )}
      {graphiqlUrl && (
        <div className={styles.debug_links}>
          <IconLink
            iconPlacement="right"
            iconSrc={ExternalSvg}
            textType="text3"
            href={graphiqlUrl}
            target="_blank"
          >
            Se i GraphiQL
          </IconLink>
          <IconLink
            iconPlacement="right"
            iconSrc={ExternalSvg}
            textType="text3"
            href={holdingsServiceUrl}
            target="_blank"
          >
            Se i holdings-service
          </IconLink>
        </div>
      )}
    </LocalizationsBase>
  );
}
