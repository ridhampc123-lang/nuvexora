import { Router } from "express";
import { verifyJWT } from "../middleware/auth.middleware.js";
import {
  downloadMyCertificatePdf,
  getMyCertificatesDashboard,
  submitMyCorrectionRequest,
} from "../controllers/certificate-applicant.controller.js";

const router = Router();

router.use(verifyJWT);

router.get("/my", getMyCertificatesDashboard);
router.get("/my/:certificateId/download", downloadMyCertificatePdf);
router.post("/my/correction-request", submitMyCorrectionRequest);

export default router;
