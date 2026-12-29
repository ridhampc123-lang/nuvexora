import { apiClient } from "./api-client";

export interface UnifiedIncomeOverview {
  totalCombinedIncomeInr: number;
  sources: {
    clientPayments: {
      label: string;
      netIncomeInr: number;
      count: number;
    };
    certificates: {
      label: string;
      grossIncomeInr: number;
      refundedInr: number;
      netIncomeInr: number;
      count: number;
      pendingCount: number;
    };
    careerGuidance: {
      label: string;
      grossIncomeInr: number;
      refundedInr: number;
      netIncomeInr: number;
      count: number;
      pendingCount: number;
    };
    studentFees: {
      label: string;
      netIncomeInr: number;
      razorpayInr: number;
      manualInr: number;
      pendingDuesInr: number;
      totalAssignedInr: number;
      studentsWithPlan: number;
      count: number;
    };
  };
  recent: {
    clientPayments: any[];
    certificates: any[];
    careerGuidance: any[];
    studentFees: any[];
  };
}

export const incomeApi = {
  getOverview: async (): Promise<UnifiedIncomeOverview> => {
    const res = await apiClient.get("/admin/income-overview");
    return res.data.data;
  },
};
