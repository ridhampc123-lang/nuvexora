import { Router } from "express";
import { createProject, getClientProjects, updateProjectProgress } from "../controllers/project.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { createProjectSchema } from "../validations/project.validation.js";
import { verifyJWT, requirePermission } from "../middleware/auth.middleware.js";

const router = Router();

router.use(verifyJWT);

router.get("/", getClientProjects);
router.post(
  "/",
  requirePermission("projects.create"),
  validate(createProjectSchema),
  createProject
);
router.patch(
  "/:id/progress",
  requirePermission("projects.edit", "projects.update_status"),
  updateProjectProgress
);

export default router;
