import styles from "./facetButton.module.css";
import { FilterButton } from "@/components/search/filterButton/FilterButton";
import { useModal } from "@/components/_modal";
import { useFacets } from "@/components/search/advancedSearch/useFacets";
import Translate from "@/components/base/translate";
import Text from "@/components/base/text/Text";
import Link from "@/components/base/link/Link";
import { useQuickFilters } from "@/components/search/advancedSearch/useQuickFilters";

export function FacetButton({ cql, isLoading }) {
  const modal = useModal();
  const { selectedFacets, resetFacets } = useFacets();
  const { selectedQuickFilters, resetQuickFilters } = useQuickFilters();
  // find number of filters
  let count = 0;
  selectedFacets?.map((sel) => {
    count += sel?.values?.length;
    return sel?.values;
  });

  count += selectedQuickFilters?.length;

  return (
    <div className={count > 0 ? styles.buttonWrap : styles.counterwrap}>
      <FilterButton
        className={styles.facetbutton}
        count={count.toString()}
        isLoading={isLoading}
        onClick={() => {
          modal.push("mobileFacets", {
            cql,
            draftFacets: selectedFacets,
            draftQuickFilters: selectedQuickFilters,
          });
        }}
      />
      {count > 0 && (
        <Link
          onClick={() => {
            resetFacets();
            resetQuickFilters();
          }}
          border={{
            top: false,
            bottom: {
              keepVisible: true,
            },
          }}
          className={styles.mobileclear}
        >
          <Text tag="span" type="text3">
            {Translate({ context: "facets", label: "label-clear-filters" })}
          </Text>
        </Link>
      )}
    </div>
  );
}
