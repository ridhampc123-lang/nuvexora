import axios from "axios";

export const getApiBaseUrl = () => {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) {
    console.warn("NEXT_PUBLIC_API_URL is not defined in environment variables. Falling back to /api/v1");
    return "/api/v1";
  }
  return url;
};

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Attach Access Token and resolve dynamic baseURL
apiClient.interceptors.request.use(
  (config) => {
    config.baseURL = getApiBaseUrl();
    if (typeof window !== "undefined") {
      const token =
        localStorage.getItem("nuvexora_access_token") ||
        localStorage.getItem("nuvexora_token");
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Auto-rotate token on 401 Unauthorized
let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => {
    if (typeof window !== "undefined") {
      const serverRev = response.headers?.["x-permission-revision"];
      if (serverRev) {
        const prevRev = (window as any).__NUVEXORA_PERM_REV__;
        if (prevRev && prevRev !== String(serverRev)) {
          (window as any).__NUVEXORA_PERM_REV__ = String(serverRev);
          window.dispatchEvent(new CustomEvent("Softverra:permission-revision-changed"));
        } else if (!prevRev) {
          (window as any).__NUVEXORA_PERM_REV__ = String(serverRev);
        }
      }
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (typeof window !== "undefined" && error.response?.status === 403) {
      const msg = String(error.response?.data?.message || "");
      const serverRev = error.response?.headers?.["x-permission-revision"];
      if (serverRev) {
        (window as any).__NUVEXORA_PERM_REV__ = String(serverRev);
      }
      if (
        msg.toLowerCase().includes("suspended") ||
        msg.toLowerCase().includes("deactivated") ||
        msg.toLowerCase().includes("terminated")
      ) {
        window.dispatchEvent(
          new CustomEvent("Softverra:account-blocked", { detail: { message: msg } })
        );
      } else {
        window.dispatchEvent(new CustomEvent("Softverra:permission-revision-changed"));
      }
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${getApiBaseUrl()}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        const newAccessToken = data.data.accessToken;
        if (typeof window !== "undefined") {
          localStorage.setItem("nuvexora_access_token", newAccessToken);
          localStorage.setItem("nuvexora_token", newAccessToken);
        }

        apiClient.defaults.headers.common["Authorization"] = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        if (typeof window !== "undefined") {
          localStorage.removeItem("nuvexora_access_token");
          localStorage.removeItem("nuvexora_token");
          localStorage.removeItem("nuvexora_user");
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
