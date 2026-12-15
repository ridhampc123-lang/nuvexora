import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addApplicationNote,
  createRecruitmentJob,
  deleteApplicationNote,
  deleteCandidateApplication,
  deleteRecruitmentJob,
  getApplicationDetails,
  getJobApplications,
  getJobFormBuilder,
  getRecruitmentJobById,
  getRecruitmentJobs,
  publishJobForm,
  saveJobFormDraft,
  updateApplicationStatus,
  updateRecruitmentJob,
  updateRecruitmentJobLink,
} from "@/lib/api/recruitment-api";

export const useRecruitmentJobsQuery = () =>
  useQuery({
    queryKey: ["recruitmentJobs"],
    queryFn: getRecruitmentJobs,
  });

export const useRecruitmentJobQuery = (jobId: string) =>
  useQuery({
    queryKey: ["recruitmentJob", jobId],
    queryFn: () => getRecruitmentJobById(jobId),
    enabled: Boolean(jobId),
  });

export const useCreateRecruitmentJobMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createRecruitmentJob,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
    },
  });
};

export const useUpdateRecruitmentJobMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateRecruitmentJob,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
      qc.invalidateQueries({ queryKey: ["recruitmentJob", vars.jobId] });
      qc.invalidateQueries({ queryKey: ["jobFormBuilder", vars.jobId] });
    },
  });
};

export const useUpdateRecruitmentJobLinkMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateRecruitmentJobLink,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
      qc.invalidateQueries({ queryKey: ["recruitmentJob", vars.jobId] });
      qc.invalidateQueries({ queryKey: ["jobFormBuilder", vars.jobId] });
      qc.invalidateQueries({ queryKey: ["jobApplications", vars.jobId] });
    },
  });
};

export const useDeleteRecruitmentJobMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteRecruitmentJob,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
    },
  });
};

export const useJobFormBuilderQuery = (jobId: string) =>
  useQuery({
    queryKey: ["jobFormBuilder", jobId],
    queryFn: () => getJobFormBuilder(jobId),
    enabled: Boolean(jobId),
  });

export const useSaveJobFormDraftMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: saveJobFormDraft,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["jobFormBuilder", vars.jobId] });
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
    },
  });
};

export const usePublishJobFormMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: publishJobForm,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["jobFormBuilder", vars.jobId] });
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
      qc.invalidateQueries({ queryKey: ["recruitmentJob", vars.jobId] });
    },
  });
};

export const useJobApplicationsQuery = (
  jobId: string,
  params: {
    search?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
  }
) =>
  useQuery({
    queryKey: ["jobApplications", jobId, params],
    queryFn: () => getJobApplications(jobId, params),
    enabled: Boolean(jobId),
  });

export const useApplicationDetailsQuery = (applicationId: string) =>
  useQuery({
    queryKey: ["applicationDetails", applicationId],
    queryFn: () => getApplicationDetails(applicationId),
    enabled: Boolean(applicationId),
  });

export const useUpdateApplicationStatusMutation = (jobId?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateApplicationStatus,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["applicationDetails", vars.applicationId] });
      if (jobId) {
        qc.invalidateQueries({ queryKey: ["jobApplications", jobId] });
      } else {
        qc.invalidateQueries({ queryKey: ["jobApplications"] });
      }
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
    },
  });
};

export const useAddApplicationNoteMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: addApplicationNote,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["applicationDetails", vars.applicationId] });
    },
  });
};

export const useDeleteApplicationNoteMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteApplicationNote,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["applicationDetails", vars.applicationId] });
    },
  });
};

export const useDeleteCandidateApplicationMutation = (jobId?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteCandidateApplication,
    onSuccess: () => {
      if (jobId) {
        qc.invalidateQueries({ queryKey: ["jobApplications", jobId] });
      } else {
        qc.invalidateQueries({ queryKey: ["jobApplications"] });
      }
      qc.invalidateQueries({ queryKey: ["recruitmentJobs"] });
    },
  });
};
