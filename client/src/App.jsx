import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import { Header } from "./components/Header.jsx";
import { FileBrowser } from "./components/FileBrowser.jsx";
import { Toast, useToast } from "./components/Toast.jsx";
import { PreviewModal } from "./components/PreviewModal.jsx";
import { BackToTop } from "./components/BackToTop.jsx";
import { DownloadConfirmModal } from "./components/DownloadConfirmModal.jsx";
import { useTeraBox } from "./hooks/useTeraBox.js";
import { api } from "./utils/api.js";
import { formatSize, parseSurl } from "./utils/format.js";

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 640);

  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 640);
    window.addEventListener("resize", handler, { passive: true });
    return () => window.removeEventListener("resize", handler);
  }, []);

  return isDesktop;
}

function makeFolderSearch(surl, dir = "/") {
  const params = new URLSearchParams();
  params.set("surl", surl);
  params.set("dir", dir || "/");
  return params.toString();
}

function TeraBoxPage() {
  const {
    files, loading, error,
    breadcrumb,
    surlInput, setSurlInput, setSurlFromRoute, resetView,
    loadFiles, syncBreadcrumb,
  } = useTeraBox();

  const { message, showToast } = useToast();
  const [previewFile, setPreviewFile] = useState(null);
  const [downloadRequest, setDownloadRequest] = useState(null);
  const isDesktop = useIsDesktop();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const lastRouteKeyRef = useRef("");
  const downloadRequestIdRef = useRef(0);

  const routeSurl = searchParams.get("surl") || "";
  const routeDir = searchParams.get("dir") || "/";

  useEffect(() => {
    if (!routeSurl) return;

    const key = `${routeSurl}|${routeDir}`;
    if (lastRouteKeyRef.current === key) return;
    lastRouteKeyRef.current = key;

    setSurlFromRoute(routeSurl);
    syncBreadcrumb(routeDir);
    loadFiles(routeDir, routeSurl, { keepPrevious: false });
  }, [routeSurl, routeDir, setSurlFromRoute, syncBreadcrumb, loadFiles]);

  const handleLoad = useCallback(() => {
    const resolvedSurl = parseSurl(surlInput);
    if (!resolvedSurl) {
      lastRouteKeyRef.current = "";
      resetView();
      navigate("/");
      return;
    }

    if (routeSurl === resolvedSurl && routeDir === "/") {
      lastRouteKeyRef.current = `${resolvedSurl}|/`;
      syncBreadcrumb("/");
      loadFiles("/", resolvedSurl, { keepPrevious: false, force: true });
      return;
    }

    lastRouteKeyRef.current = "";
    navigate({
      pathname: "/folder",
      search: makeFolderSearch(resolvedSurl, "/"),
    });
  }, [loadFiles, navigate, resetView, routeDir, routeSurl, surlInput, syncBreadcrumb]);

  const handleEnterFolder = useCallback((path) => {
    const resolvedSurl = routeSurl;
    if (!resolvedSurl || !path) return;

    lastRouteKeyRef.current = "";
    navigate({
      pathname: "/folder",
      search: makeFolderSearch(resolvedSurl, path),
    });
  }, [navigate, routeSurl]);

  const handleBreadcrumbNavigate = useCallback((index) => {
    const target = breadcrumb[index];
    const resolvedSurl = routeSurl;
    if (!target || !resolvedSurl) return;

    lastRouteKeyRef.current = "";
    navigate({
      pathname: "/folder",
      search: makeFolderSearch(resolvedSurl, target.dir),
    });
  }, [breadcrumb, navigate, routeSurl]);

  const handleDownload = useCallback((file) => {
    if (!routeSurl) {
      showToast("Muat folder terlebih dahulu");
      return;
    }

    const fsId = file?.fs_id || file?.fid || file?.fsId || file?.file_id || null;
    if (!fsId && !file?.dlink) {
      showToast("File tidak memiliki link download yang valid");
      return;
    }

    const name = file?.server_filename || file?.filename || "download";
    const url = api.getShareFileDownloadUrl(routeSurl, file);

    setDownloadRequest({
      type: "file",
      name,
      size: file?.size || 0,
      url,
      resolvingSize: false,
      error: null,
    });
  }, [routeSurl, showToast]);

  const handleDownloadFolder = useCallback(() => {
    if (!routeSurl) {
      showToast("Muat folder terlebih dahulu");
      return;
    }

    const currentFolder = breadcrumb[breadcrumb.length - 1]?.label || "terabox-folder";
    const requestId = downloadRequestIdRef.current + 1;
    downloadRequestIdRef.current = requestId;

    setDownloadRequest({
      type: "folder",
      name: `${currentFolder}.zip`,
      size: 0,
      url: null,
      resolvingSize: true,
      error: null,
    });

    api.getShareZipInfo(routeSurl, routeDir)
      .then((info) => {
        if (downloadRequestIdRef.current !== requestId) return;
        setDownloadRequest({
          type: "folder",
          name: info.archiveName || `${currentFolder}.zip`,
          size: info.totalSize || 0,
          fileCount: info.totalFiles || 0,
          url: api.getShareZipUrl(routeSurl, routeDir),
          resolvingSize: false,
          error: null,
        });
      })
      .catch((err) => {
        if (downloadRequestIdRef.current !== requestId) return;
        setDownloadRequest((prev) => ({
          ...(prev || {}),
          resolvingSize: false,
          error: err.message || "Gagal menghitung ukuran folder.",
        }));
      });
  }, [breadcrumb, routeDir, routeSurl, showToast]);

  const closeDownloadConfirm = useCallback(() => {
    downloadRequestIdRef.current += 1;
    setDownloadRequest(null);
  }, []);

  const confirmDownload = useCallback(() => {
    if (!downloadRequest?.url) return;

    const anchor = document.createElement("a");
    anchor.href = downloadRequest.url;
    anchor.rel = "noopener";
    anchor.download = downloadRequest.name || "download";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    showToast(`Download dimulai: ${downloadRequest.name} (${formatSize(downloadRequest.size)})`);
    setDownloadRequest(null);
  }, [downloadRequest, showToast]);

  const containerStyle = useMemo(() => ({
    position: "relative",
    zIndex: 1,
    maxWidth: "var(--content-max-width)",
    margin: "0 auto",
    padding: isDesktop ? "1.5rem 1.5rem 5rem" : "1rem 0.85rem 5rem",
  }), [isDesktop]);

  return (
    <div style={containerStyle}>
      <Header />

      <FileBrowser
        files={files}
        loading={loading}
        error={error}
        surlInput={surlInput}
        setSurlInput={setSurlInput}
        onLoad={handleLoad}
        onEnterFolder={handleEnterFolder}
        onDownload={handleDownload}
        onPreview={setPreviewFile}
        breadcrumb={breadcrumb}
        onNavigate={handleBreadcrumbNavigate}
        onDownloadFolder={handleDownloadFolder}
        isDesktop={isDesktop}
      />

      <BackToTop />
      <Toast message={message} />

      {previewFile && (
        <PreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onDownload={handleDownload}
          mode="share"
          surl={routeSurl}
        />
      )}

      <DownloadConfirmModal
        request={downloadRequest}
        onCancel={closeDownloadConfirm}
        onConfirm={confirmDownload}
      />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<TeraBoxPage />} />
      <Route path="/folder" element={<TeraBoxPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
