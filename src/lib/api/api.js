/**
 * @file
 * In this file we have functions related to data fetching.
 */
import { createContext, useContext, useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import useCookieConsent from "@/components/hooks/useCookieConsent";
import { useRouter } from "next/router";
import { mutate as globalMutate } from "swr";
import getConfig from "next/config";
import config from "@/config";

export const APIMockContext = createContext();

/**
 * Converts a query object to stringified key
 *
 * @param {Object} query - A query object.
 *
 * @returns {string} Stringified representation of the input
 */
export function generateKey(query) {
  // Consider hashing the string to make
  // keys smaller
  return JSON.stringify(query);
}

let debug = false;

export function enableDebug() {
  debug = true;
}

const forced_profile =
  getConfig()?.publicRuntimeConfig?.fbi_api_force_profile || null;

// SSR calls should stay inside the pod to avoid a roundtrip through HAProxy.
const serverSideAppUrl = `http://127.0.0.1:${config.port}`;

/**
 * Our custom fetcher
 *
 * @param {string || Object} queryStr
 * @param {string || null} userAgent
 * @param {string || null} xForwardedFor
 */
export async function fetcher(
  queryStr,
  userAgent = null,
  xForwardedFor = null,
  extra = {}
) {
  const {
    apiUrl: apiUrlFromQuery,
    profile: requestedProfile,
    query,
    variables,
    delay,
  } = typeof queryStr === "string" ? JSON.parse(queryStr) : queryStr;

  const {
    uniqueVisitorId,
    visitorFingerprint,
    statistics,
    parentTraceId,
    headers: orgHeaders = {},
  } = extra;

  // Calculate apiUrl
  const host =
    typeof window === "undefined" ? serverSideAppUrl : window.location.origin;

  const profile =
    requestedProfile === "present"
      ? getConfig()?.publicRuntimeConfig?.fbi_api_present_profile ||
        "Huskeliste"
      : forced_profile ||
        (apiUrlFromQuery === ApiEnums.FBI_API_SIMPLESEARCH
          ? "SimpleSearch"
          : "bibdk21");

  const headers = {
    ...orgHeaders,
    "Content-Type": "application/json",
    "X-Session-Token": uniqueVisitorId || "",
    "X-Client-Fingerprint": visitorFingerprint || "",
    "X-Tracking-Consent": !!statistics,
  };
  if (parentTraceId) {
    headers["X-Caused-By"] = parentTraceId;
  }

  if (userAgent) {
    headers["user-agent"] = userAgent;
  }
  if (xForwardedFor) {
    headers["x-forwarded-for"] = xForwardedFor;
  }

  const start = Date.now();
  // Temporary: put the operation name on the URL so Chrome's Network panel can tell the calls apart.
  const operationName = query?.match(
    /(?:query|mutation)\s+([A-Za-z0-9_]+)/
  )?.[1];
  const url = operationName
    ? `${host}/api/${profile}/graphql?op=${encodeURIComponent(operationName)}`
    : `${host}/api/${profile}/graphql`;
  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  if (debug && typeof window !== "undefined") {
    const normalStyle = "text-decoration: none;font-weight:normal;";
    const boldStyle = "font-weight:bold;";
    const headerStyle = "text-decoration: underline;padding-bottom: 8px;";
    console.log(
      `%cFBI-API DEBUG
%cOperation: %c${query.match(/query\s+(.*?)\s*\(/)?.[1] || "UNNAMED"}
%cHTTP status: ${res.status}
GraphiQL: https://fbi-api.dbc.dk/graphiql?query=${encodeURIComponent(
        query
      )}&variables=${encodeURIComponent(JSON.stringify(variables))}
      
`,
      headerStyle,
      normalStyle,
      boldStyle,
      normalStyle,
      { variables }
    );
  }

  if (res.status !== 200) {
    throw { status: res.status, message: res.statusText };
  }

  const duration = Date.now() - start;

  if (delay && typeof window !== "undefined") {
    const remaining = delay - duration;
    if (remaining > 0) {
      await new Promise((r) => {
        setTimeout(r, remaining);
      });
    }
  }

  return res.json();
}

/**
 * A custom React hook for sending mutate requests to the GraphQL API
 */
export function useMutate() {
  const [isLoading, setisLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const fetcherImpl = useFetcherImpl();
  const keyGenerator = useKeyGenerator();

  function reset() {
    setisLoading(false);
    setData(false);
    setError(false);
  }

  async function post(query) {
    const key = keyGenerator(query);
    setisLoading(true);
    setData(null);
    setError(null);
    let res;
    let error;
    try {
      res = await fetcherImpl(key);
      if (res.errors) {
        throw res.errors[0].message;
      }
      setData(res);
    } catch (e) {
      error = e;
      setError(e);
    }
    setisLoading(false);
    return { data: res?.data, error };
  }
  return {
    data: data?.data,
    error: error || data?.errors,
    isLoading,
    post,
    reset,
  };
}

let fetching = {};

/**
 * A custom React hook for fetching data from the GraphQL API
 * https://reactjs.org/docs/hooks-custom.html
 *
 * @param {Object} query - A query object.
 */
export function useData(query) {
  const keyGenerator = useKeyGenerator();
  const fetcherImpl = useFetcherImpl();
  const key = keyGenerator(query);
  const onLoad = query?.onLoad;
  const revalidateOptions = !!query?.revalidate
    ? { revalidateOnFocus: true, revalidateOnMount: true }
    : {
        revalidateOnFocus: false,
        revalidateOnMount: false,
      };
  // isSlow is set to true, when query is slow
  const [isSlow, setIsSlow] = useState(false);

  // Fetch data
  const { data, error, mutate, isValidating } = useSWR(key, fetcherImpl, {
    loadingTimeout: query?.slowThreshold || 5000,
    onLoadingSlow: () => setIsSlow(true),
    ...revalidateOptions,
  });
  useEffect(() => {
    if (!query?.revalidate && data) {
      delete fetching[key];
    }

    if (data) {
      onLoad?.({
        data: data?.data,
        keyGenerator,
        cache: (key, val) => globalMutate(key, val, false),
      });
    }
  }, [data]);

  useEffect(() => {
    if (!query?.revalidate && key && !data && !fetching[key]) {
      fetching[key] = true;
      mutate();
    }
  }, [key]);

  return {
    data: data?.data,
    error: error || data?.errors,
    isLoading: query && !data,
    isSlow: data ? false : isSlow,
    mutate,
    isValidating,
  };
}

/**
 * A custom React hook for using the fetcher
 */
export function useFetcher() {
  const fetcherImpl = useFetcherImpl();
  const keyGenerator = useKeyGenerator();

  async function doFetch(query) {
    // The key for this query
    const key = keyGenerator(query);
    return await fetcherImpl(key);
  }

  return doFetch;
}

/**
 * A custom React hook for fetching data with caching capabilities using SWR
 *
 * This hook provides a cached data fetching mechanism that can either return
 * cached data immediately (if available) or revalidate and fetch fresh data from the API.
 * It's particularly useful for scenarios where you need fine-grained control
 * over when to use cached data vs. when to fetch fresh data.
 */
export const useFetcherWithCache = ({ revalidate = true } = {}) => {
  const fetcherImpl = useFetcherImpl();
  const keyGenerator = useKeyGenerator();
  const { cache } = useSWRConfig();

  async function doFetch(query) {
    // The key for this query
    const key = keyGenerator(query);

    let result = cache.get(key)?.data;

    if (!result || revalidate) {
      // Use globalMutate to revalidate and fetch fresh data
      // globalMutate will update the cache with the fresh data
      result = await globalMutate(key, fetcherImpl(key), true);
    }

    return result;
  }

  return doFetch;
};

function getStackTrace() {
  const obj = {};
  try {
    // does not work in firefox..
    Error.captureStackTrace(obj, getStackTrace);
  } catch (e) {}

  return obj.stack;
}

const useRouterImpl = process.env.STORYBOOK_ACTIVE ? () => ({}) : useRouter;
/**
 * Will return specific implementation of fetcher
 * either a mocked one, or the real deal
 */
function useFetcherImpl() {
  const router = useRouterImpl();
  const tid = router?.query?.tid;
  const consent = useCookieConsent();
  const { fetcher: mockedFetcher } = useContext(APIMockContext) || {};
  if (mockedFetcher) {
    const stackTrace = getStackTrace();
    return (queryStr) => mockedFetcher(queryStr, stackTrace);
  }

  return (key) => fetcher(key, null, null, { ...consent, parentTraceId: tid });
}

/**
 * Generates key based on the GraphQL query/variables
 */
function useKeyGenerator() {
  return (query) => query && generateKey({ ...query } || "");
}

export const ApiEnums = Object.freeze({
  FBI_API: "fbi_api",
  FBI_API_SIMPLESEARCH: "fbi_api_simplesearch",
});
