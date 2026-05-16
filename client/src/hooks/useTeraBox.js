import { useState, useCallback, useRef } from "react";
import { api } from "../utils/api.js";
import { parseSurl, sortFiles } from "../utils/format.js";

const ROOT_BREADCRUMB = [{ label: "root", dir: "/" }];

function normaliseDir(dir = "/") {
  if (!dir || dir === "") return "/";
  return dir.startsWith("/") ? dir : `/${dir}`;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function buildBreadcrumb(dir = "/") {
  const safeDir = normaliseDir(dir);
  if (safeDir === "/") return ROOT_BREADCRUMB;

  const parts = safeDir.split("/").filter(Boolean);
  return [
    ...ROOT_BREADCRUMB,
    ...parts.map((part, index) => ({
      label: safeDecode(part),
      dir: `/${parts.slice(0, index + 1).join("/")}`,
    })),
  ];
}

export function useTeraBox() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [breadcrumb, setBreadcrumb] = useState(ROOT_BREADCRUMB);
  const [surlInput, setSurlInputState] = useState("");

  const shareInfoRef = useRef(null);
  const loadedSurlRef = useRef("");
  const cacheRef = useRef(new Map());
  const activeRequestRef = useRef(0);

  // This is only the editable form value. It must not clear the currently
  // displayed folder until the user explicitly clicks Muat.
  const setSurlInput = useCallback((val) => {
    setSurlInputState(val);
  }, []);

  const setSurlFromRoute = useCallback((val) => {
    const resolved = parseSurl(val) || val || "";
    if (loadedSurlRef.current !== resolved) {
      shareInfoRef.current = null;
      loadedSurlRef.current = resolved;
    }
    setSurlInputState(val);
  }, []);

  const resetView = useCallback(() => {
    activeRequestRef.current += 1;
    shareInfoRef.current = null;
    loadedSurlRef.current = "";
    setFiles([]);
    setLoading(false);
    setError(null);
    setBreadcrumb(ROOT_BREADCRUMB);
  }, []);

  const syncBreadcrumb = useCallback((dir = "/") => {
    setBreadcrumb(buildBreadcrumb(dir));
  }, []);

  // Core file loader. Share info is fetched in the background so the file list
  // is not blocked by an extra network request.
  const loadFiles = useCallback(
    async (dir = "/", surl = null, options = {}) => {
      const requestId = activeRequestRef.current + 1;
      activeRequestRef.current = requestId;

      setLoading(true);
      setError(null);
      if (!options.keepPrevious) setFiles([]);

      try {
        const resolvedSurl = surl || parseSurl(surlInput);
        if (!resolvedSurl) {
          throw new Error("Masukkan share link terlebih dahulu");
        }

        if (loadedSurlRef.current !== resolvedSurl) {
          shareInfoRef.current = null;
          loadedSurlRef.current = resolvedSurl;
        }

        const safeDir = normaliseDir(dir);
        const cacheKey = `${resolvedSurl}|${safeDir}`;
        const cached = cacheRef.current.get(cacheKey);

        if (cached && !options.force) {
          if (activeRequestRef.current === requestId) {
            setFiles(cached);
            setLoading(false);
          }
          return;
        }

        if (!shareInfoRef.current && safeDir === "/") {
          api.getShareInfo(resolvedSurl)
            .then((info) => {
              shareInfoRef.current = info;
            })
            .catch(() => {
              shareInfoRef.current = null;
            });
        }

        const data = await api.getShareFiles(resolvedSurl, safeDir === "/" ? "" : safeDir);
        const nextFiles = sortFiles(data.list || []);
        cacheRef.current.set(cacheKey, nextFiles);

        if (activeRequestRef.current === requestId) {
          setFiles(nextFiles);
        }
      } catch (err) {
        if (activeRequestRef.current === requestId) {
          setError(err.message);
        }
      } finally {
        if (activeRequestRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    [surlInput],
  );

  // Download link
  const getDownloadLink = useCallback(async (fsId) => {
    const data = await api.getDownloadLink(fsId);
    return data.dlink?.[0]?.dlink || null;
  }, []);

  return {
    files,
    loading,
    error,
    breadcrumb,
    surlInput,
    setSurlInput,
    setSurlFromRoute,
    resetView,
    syncBreadcrumb,
    loadFiles,
    getDownloadLink,
  };
}
