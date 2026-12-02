import { useState } from "react";
import { useRouter } from "next/router";
import Button from "@/components/base/button";
import Translate from "@/components/base/translate";
import { SelectedFilter } from "@/components/_modal/pages/filter/Filter.page";
import { useFacets } from "@/components/search/advancedSearch/useFacets";
import styles from "./SelectFacet.module.css";

export function SelectFacet({
  facet,
  terms,
  onSelect,
  onSubmit,
  modal,
  active,
  sortByTerm,
}) {
  return (
    <div className={styles.selectFacet} data-cy="select-facet-modal">
      <div className={styles.values}>
        <SelectedFilter
          data={facet}
          terms={terms}
          onSelect={onSelect}
          modal={modal}
          active={active}
          sortByTerm={sortByTerm}
          showScore
          translateContext="complex-search-facets"
        />
      </div>
      <div className={styles.footer}>
        <Button onClick={onSubmit} dataCy="submit-facet">
          {Translate({ context: "general", label: "searchButton" })}
        </Button>
      </div>
    </div>
  );
}

export default function Wrap({ context, modal, active }) {
  const { facet } = context;
  const router = useRouter();
  const { selectedFacets, sortChronological } = useFacets();
  const [terms, setTerms] = useState(() =>
    (
      selectedFacets.find((item) => item.searchIndex === facet.name)?.values ||
      []
    ).map((value) => value.name)
  );

  const onSubmit = () => {
    const next = selectedFacets.filter(
      (item) => item.searchIndex !== facet.name
    );
    if (terms.length) {
      next.push({
        searchIndex: facet.name,
        values: terms.map((term) => ({ name: term, value: term })),
      });
    }

    const query = { ...router.query };
    delete query.modal;
    delete query.page;
    if (next.length) {
      query.facets = JSON.stringify(next);
    } else {
      delete query.facets;
    }
    router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    });
  };

  return (
    <SelectFacet
      facet={facet}
      terms={terms}
      onSelect={(selected) => setTerms(selected[facet.name])}
      onSubmit={onSubmit}
      modal={modal}
      active={active}
      sortByTerm={sortChronological.includes(facet.name)}
    />
  );
}
