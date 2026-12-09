/**
 * @file - reuse the filter page from simple search to do facet filters with complex search.
 * this file is a wrapper for filter.page - @see _modal/pages/filter/Filter.page.js
 */

import { useFacets } from "@/components/search/advancedSearch/useFacets";
import {
  Filter,
  FilterSkeleton,
} from "@/components/_modal/pages/filter/Filter.page";
import {
  getCqlAndFacetsQuery,
  parseOutFacets,
} from "@/components/search/advancedSearch/utils";
import { useData } from "@/lib/api/api";
import { complexFacetsOnly } from "@/lib/api/complexSearch.fragments";
import { useQuickFilters } from "@/components/search/advancedSearch/useQuickFilters";
import { useRouter } from "next/router";
import Translate from "@/components/base/translate";
import { useState } from "react";

export default function Wrap(props) {
  const { context, modal } = props;
  const { cql } = context;
  const router = useRouter();

  const { facetsFromEnum, facetLimit, selectedFacets } = useFacets();

  const { selectedQuickFilters } = useQuickFilters();
  const [draftFacets, setDraftFacets] = useState(
    () => context.draftFacets ?? selectedFacets
  );
  const [draftQuickFilters, setDraftQuickFilters] = useState(
    () => context.draftQuickFilters ?? selectedQuickFilters
  );

  const cqlAndFacetsQuery = getCqlAndFacetsQuery({
    cql,
    selectedFacets,
    quickFilters: selectedQuickFilters,
  });

  // fetch facet values using the filters already applied to the search
  const { data: facetResponse, isLoading } = useData(
    complexFacetsOnly({
      cql: cqlAndFacetsQuery,
      facets: {
        facetLimit: facetLimit,
        facets: facetsFromEnum,
      },
    })
  );

  // update the selected facets in both the current modal and the previous modal
  const updateDraftFacets = (next) => {
    setDraftFacets(next);
    context.onDraftFacetsChange?.(next);
  };

  /**
   * A facet is selected - filter page passes ALL the SELECTED values in the onSelect event.
   * .. so we replace the whole value section of the selected facets :)
   *
   * @param selected
   */
  const onSelect = (selected) => {
    const searchIndexName = Object.keys(selected)[0];
    const values = Object.values(selected)[0];
    // replace the selected values for this facet and keep the other facets unchanged
    const next = draftFacets
      .filter((facet) => facet.searchIndex !== searchIndexName)
      .map((facet) => ({
        ...facet,
        values: [...facet.values],
      }));

    if (values.length) {
      next.push({
        searchIndex: searchIndexName,
        values: values.map((value) => ({ name: value, value })),
      });
    }

    updateDraftFacets(next);
  };

  const onQuickFilterSelect = (filter, value, selected) => {
    // structure the next quick filter draft without mutating the current draft
    const next = draftQuickFilters.map((quickFilter) => ({
      ...quickFilter,
    }));
    const index = next.findIndex(
      (quickFilter) => quickFilter.searchIndex === filter.searchIndex
    );

    if ((index !== -1 && !value?.cql) || !selected) {
      next.splice(index, 1);
    } else if (index !== -1) {
      next[index].value = value.cql;
    } else if (value?.cql) {
      next.push({ searchIndex: filter.searchIndex, value: value.cql });
    }

    setDraftQuickFilters(next);
  };

  // apply the selected filters by adding them to the URL
  const onSubmit = () => {
    const query = { ...router.query };
    delete query.modal;
    delete query.page;

    if (draftFacets.length) {
      query.facets = JSON.stringify(draftFacets);
    } else {
      delete query.facets;
    }

    if (draftQuickFilters.length) {
      query.quickfilters = JSON.stringify(draftQuickFilters);
    } else {
      delete query.quickfilters;
    }

    router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    });
  };
  const onClear = () => {
    updateDraftFacets([]);
    setDraftQuickFilters([]);
  };

  // @TODO parse out empty facets (score=0)
  // facetResponse?.complexFacets?.facets
  const facets = parseOutFacets(facetResponse?.complexFacets?.facets);

  // we need to enrich facet values with 'term' .. the filter page expects that
  const enrichedFacets = facets?.map((facet) => ({
    name: facet.name.split(".")[1],
    values: facet.values.map((val) => ({ ...val, ...{ term: val.key } })),
  }));

  // make an object of selected facets that the filter page understands
  const selectedTerms = {};
  let terms = [];
  facets?.map((facet) => {
    const namedfacet = facet?.name.split(".")[1];
    draftFacets?.map((sel) => {
      terms = [];
      if (sel.searchIndex === namedfacet) {
        sel.values.map((val) => terms.push(val.name));

        selectedTerms[namedfacet] = terms;
      }
    });
  });

  if (isLoading) {
    return <FilterSkeleton {...props} />;
  }

  // make a data object for the filter page to handle
  const data = {
    search: {
      facets: enrichedFacets,
      hitcount: facetResponse?.complexFacets?.hitcount,
    },
  };

  return (
    <Filter
      data={data}
      isLoading={isLoading}
      selected={selectedTerms}
      onSelect={onSelect}
      onSubmit={onSubmit}
      onClear={onClear}
      onFacetOpen={(facet) =>
        modal.push("mobileFacets", {
          facet,
          cql,
          draftFacets,
          draftQuickFilters,
          onDraftFacetsChange: setDraftFacets,
        })
      }
      quickFilterProps={{
        selectedQuickFilters: draftQuickFilters,
        addQuickFilter: onQuickFilterSelect,
        resetQuickFilters: () => setDraftQuickFilters([]),
      }}
      submitLabel={Translate({ context: "general", label: "searchButton" })}
      origin="mobileFacets"
      cql={cql}
      {...props}
      translateContext="complex-search-facets"
    />
  );
}
