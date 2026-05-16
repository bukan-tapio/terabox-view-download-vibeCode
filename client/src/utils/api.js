const BASE = "/api";

async function request(path) {
  const res = await fetch(`${BASE}${path}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function resolveFileFsId(fileOrFsId) {
  if (typeof fileOrFsId === "string" || typeof fileOrFsId === "number") return fileOrFsId;
  return fileOrFsId?.fs_id || fileOrFsId?.fid || fileOrFsId?.fsId || fileOrFsId?.file_id || "";
}

function resolveFileName(file) {
  return file?.server_filename || file?.filename || file?.name || "download";
}

export const api = {
  getFiles: (dir = "/") =>
    request(`/files?dir=${encodeURIComponent(dir)}`),

  getDownloadLink: (fsId) =>
    request(`/files/download?fs_id=${encodeURIComponent(fsId)}`),

  getShareInfo: (surl) =>
    request(`/share/info?surl=${encodeURIComponent(surl)}`),

  getShareFiles: (surl, dir = "") =>
    request(`/share?surl=${encodeURIComponent(surl)}&dir=${encodeURIComponent(dir)}`),

  getShareDownloadLink: (surl, fsId) =>
    request(`/share/download?surl=${encodeURIComponent(surl)}&fs_id=${encodeURIComponent(fsId)}`),

  getShareZipInfo: (surl, dir = "") =>
    request(`/share/zip-info?surl=${encodeURIComponent(surl)}&dir=${encodeURIComponent(dir || "")}`),

  getShareZipUrl: (surl, dir = "") =>
    `${BASE}/share/download-zip?surl=${encodeURIComponent(surl)}&dir=${encodeURIComponent(dir || "")}`,

  getShareFileDownloadUrl: (surl, file) => {
    const fsId = resolveFileFsId(file);
    const name = resolveFileName(file);
    const params = new URLSearchParams();
    params.set("surl", surl);
    if (fsId) params.set("fs_id", fsId);
    params.set("name", name);
    if (file?.dlink) params.set("dlink", file.dlink);
    return `${BASE}/share/download-file?${params.toString()}`;
  },

  getQuota: () => request(`/quota`),
};
