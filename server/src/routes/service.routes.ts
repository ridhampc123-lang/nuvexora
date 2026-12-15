import { Router } from "express";
import { 
  getAllServices, 
  getServiceById, 
  getServiceBySlug, 
  createService, 
  updateService, 
  deleteService 
} from "../controllers/service.controller.js";
import { verifyJWT, requirePermission } from "../middleware/auth.middleware.js";

const router = Router();

// Public routes (if any specific, usually public is handled in public.routes, but let's expose these for flexibility)
router.get("/", getAllServices);
router.get("/slug/:slug", getServiceBySlug);
router.get("/:id", getServiceById);

// Admin routes
router.use(verifyJWT);
router.post("/", requirePermission("services.create"), createService);
router.patch("/:id", requirePermission("services.edit"), updateService);
router.delete("/:id", requirePermission("services.delete"), deleteService);

export default router;
