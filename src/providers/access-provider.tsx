"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/auth-provider";
import { getMyPortalAccess } from "@/lib/api/employee-api";
import type { AuthorizedResourceNavItem, LivePortalAccessResponse } from "@/types/access";

interface AccessContextValue {
  access: LivePortalAccessResponse | null;
  isLoading: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  authorizedResources: AuthorizedResourceNavItem[];
  revision: number;
  accountBlockedMessage: string | null;
  hasPermission: (permissionKey: string) => boolean;
  hasAnyPermission: (...permissionKeys: string[]) => boolean;
  canAccessResource: (resourceKey: string) => boolean;
  refreshAccess: () => Promise<void>;
}

const AccessContext = createContext<AccessContextValue>({
  access: null,
  isLoading: false,
  isSuperAdmin: false,
  permissions: [],
  authorizedResources: [],
  revision: 1,
  accountBlockedMessage: null,
  hasPermission: () => false,
  hasAnyPermission: () => false,
  canAccessResource: () => false,
  refreshAccess: async () => {},
});

const NON_PORTAL_ROLES = new Set(["CLIENT", "USER"]);

export function AccessProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, token, logout } = useAuth();
  const queryClient = useQueryClient();
  const [accountBlockedMessage, setAccountBlockedMessage] = useState<string | null>(null);

  const shouldFetchPortalAccess =
    Boolean(isAuthenticated && user && token) && !NON_PORTAL_ROLES.has(user?.role || "");

  const {
    data: accessData,
    isLoading,
    refetch,
    error,
  } = useQuery<LivePortalAccessResponse>({
    queryKey: ["portalAccess", user?.id || user?.email],
    queryFn: async () => {
      const res = await getMyPortalAccess();
      setAccountBlockedMessage(null);
      if (typeof window !== "undefined" && res?.revision) {
        (window as any).__NUVEXORA_PERM_REV__ = String(res.revision);
      }
      return res;
    },
    enabled: shouldFetchPortalAccess,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 15000,
    retry: (failureCount, err: any) => {
      const status = err?.response?.status;
      if (status === 401 || status === 403) return false;
      return failureCount < 1;
    },
  });

  // Handle account suspension/deactivation errors cleanly
  useEffect(() => {
    const errAny = error as any;
    const status = errAny?.response?.status;
    const msg = String(errAny?.response?.data?.message || "");
    if (status === 403 && (msg.toLowerCase().includes("suspended") || msg.toLowerCase().includes("deactivated") || msg.toLowerCase().includes("terminated"))) {
      setAccountBlockedMessage(msg);
    } else if (!shouldFetchPortalAccess) {
      setAccountBlockedMessage(null);
    }
  }, [error, shouldFetchPortalAccess]);

  const refreshAccess = useCallback(async () => {
    if (!shouldFetchPortalAccess) return;
    await queryClient.invalidateQueries({ queryKey: ["portalAccess"] });
    await refetch();
  }, [shouldFetchPortalAccess, queryClient, refetch]);

  // Listen for instant revocation events from apiClient / SocketProvider / window visibility
  useEffect(() => {
    if (typeof window === "undefined" || !shouldFetchPortalAccess) return;

    const onPermChange = () => {
      refreshAccess();
    };

    const onAccountBlocked = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.message) {
        setAccountBlockedMessage(detail.message);
      }
      if (detail?.status && detail.status !== "active") {
        logout();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshAccess();
      }
    };

    window.addEventListener("Softverra:permission-revision-changed", onPermChange);
    window.addEventListener("Softverra:account-blocked", onAccountBlocked);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("Softverra:permission-revision-changed", onPermChange);
      window.removeEventListener("Softverra:account-blocked", onAccountBlocked);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [shouldFetchPortalAccess, refreshAccess, logout]);

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const permissions = useMemo(
    () => (accessData?.permissions ? accessData.permissions : []),
    [accessData]
  );
  const authorizedResources = useMemo(
    () => (accessData?.authorizedResources ? accessData.authorizedResources : []),
    [accessData]
  );

  const permSet = useMemo(() => new Set(permissions), [permissions]);
  const resourceKeySet = useMemo(
    () => new Set(authorizedResources.map((r) => r.resourceKey)),
    [authorizedResources]
  );

  const hasPermission = useCallback(
    (permissionKey: string): boolean => {
      if (isSuperAdmin || permSet.has("*")) return true;
      return permSet.has(permissionKey);
    },
    [isSuperAdmin, permSet]
  );

  const hasAnyPermission = useCallback(
    (...permissionKeys: string[]): boolean => {
      if (isSuperAdmin || permSet.has("*")) return true;
      return permissionKeys.some((k) => permSet.has(k));
    },
    [isSuperAdmin, permSet]
  );

  const canAccessResource = useCallback(
    (resourceKey: string): boolean => {
      if (isSuperAdmin) return true;
      return resourceKeySet.has(resourceKey.toLowerCase());
    },
    [isSuperAdmin, resourceKeySet]
  );

  return (
    <AccessContext.Provider
      value={{
        access: accessData || null,
        isLoading: shouldFetchPortalAccess ? isLoading : false,
        isSuperAdmin,
        permissions,
        authorizedResources,
        revision: accessData?.revision || 1,
        accountBlockedMessage,
        hasPermission,
        hasAnyPermission,
        canAccessResource,
        refreshAccess,
      }}
    >
      {children}
    </AccessContext.Provider>
  );
}

export function usePermissions() {
  return useContext(AccessContext);
}
