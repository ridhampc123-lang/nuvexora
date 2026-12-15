import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addCareerAssistanceInternalNote,
  addCareerAssistanceResource,
  addCareerAssistanceSession,
  assignCareerAssistanceEmployee,
  contactCareerAssistanceCandidate,
  deleteCareerAssistanceRegistration,
  getCareerAssistanceAdminFormConfig,
  getCareerAssistanceCandidateProfile,
  getCareerAssistanceDashboard,
  getCareerAssistancePayments,
  getCareerAssistancePublicConfig,
  getCareerAssistanceRegistrations,
  getCareerAssistanceReports,
  initiateCareerAssistanceRefund,
  resetCareerAssistanceAdminFormConfig,
  updateCareerAssistanceAdminFormConfig,
  updateCareerAssistanceGuidance,
  updateCareerAssistanceWorkflowStatus,
  updateUnpaidLeadFollowUpStatus,
} from "@/lib/api/career-assistance-api";

export const useCareerAssistancePublicConfigQuery = () =>
  useQuery({
    queryKey: ["careerAssistancePublicConfig"],
    queryFn: getCareerAssistancePublicConfig,
    staleTime: 60_000,
  });

export const useCareerAssistanceDashboardQuery = (enabled = true) =>
  useQuery({
    queryKey: ["careerAssistanceDashboard"],
    queryFn: getCareerAssistanceDashboard,
    enabled,
  });

export const useCareerAssistanceRegistrationsQuery = (
  params: Record<string, any>,
  enabled = true
) =>
  useQuery({
    queryKey: ["careerAssistanceRegistrations", params],
    queryFn: () => getCareerAssistanceRegistrations(params),
    enabled,
  });

export const useCareerAssistanceProfileQuery = (id: string, enabled = true) =>
  useQuery({
    queryKey: ["careerAssistanceProfile", id],
    queryFn: () => getCareerAssistanceCandidateProfile(id),
    enabled: Boolean(id) && enabled,
  });

export const useCareerAssistancePaymentsQuery = (
  params: Record<string, any>,
  enabled = true
) =>
  useQuery({
    queryKey: ["careerAssistancePayments", params],
    queryFn: () => getCareerAssistancePayments(params),
    enabled,
  });

export const useCareerAssistanceReportsQuery = (enabled = true) =>
  useQuery({
    queryKey: ["careerAssistanceReports"],
    queryFn: getCareerAssistanceReports,
    enabled,
  });

export const useAssignCareerAssistanceMutation = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: assignCareerAssistanceEmployee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", id] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
    },
  });
};

export const useUpdateCareerAssistanceStatusMutation = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateCareerAssistanceWorkflowStatus,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", id] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceReports"] });
    },
  });
};

export const useUpdateUnpaidLeadStatusMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateUnpaidLeadFollowUpStatus,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", vars.id] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
    },
  });
};

export const useAddCareerAssistanceNoteMutation = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: addCareerAssistanceInternalNote,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", id] });
    },
  });
};

export const useContactCareerAssistanceMutation = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contactCareerAssistanceCandidate,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", id] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
    },
  });
};

export const useUpdateCareerAssistanceGuidanceMutation = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateCareerAssistanceGuidance,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", id] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
    },
  });
};

export const useAddCareerAssistanceResourceMutation = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: addCareerAssistanceResource,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", id] });
    },
  });
};

export const useAddCareerAssistanceSessionMutation = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: addCareerAssistanceSession,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile", id] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
    },
  });
};

export const useInitiateRefundMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: initiateCareerAssistanceRefund,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistancePayments"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceProfile"] });
    },
  });
};

export const useDeleteCareerAssistanceMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteCareerAssistanceRegistration,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceRegistrations"] });
      qc.invalidateQueries({ queryKey: ["careerAssistanceDashboard"] });
      qc.invalidateQueries({ queryKey: ["careerAssistancePayments"] });
    },
  });
};

export const useCareerAssistanceAdminFormConfigQuery = (enabled = true) =>
  useQuery({
    queryKey: ["careerAssistanceAdminFormConfig"],
    queryFn: getCareerAssistanceAdminFormConfig,
    enabled,
  });

export const useUpdateCareerAssistanceFormConfigMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateCareerAssistanceAdminFormConfig,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceAdminFormConfig"] });
      qc.invalidateQueries({ queryKey: ["careerAssistancePublicConfig"] });
    },
  });
};

export const useResetCareerAssistanceFormConfigMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: resetCareerAssistanceAdminFormConfig,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["careerAssistanceAdminFormConfig"] });
      qc.invalidateQueries({ queryKey: ["careerAssistancePublicConfig"] });
    },
  });
};
