import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import jiraRouter from "./jira";
import notificationsRouter from "./notifications";
import preventiveRouter from "./preventive";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/jira", jiraRouter);
router.use("/notifications", notificationsRouter);
router.use("/preventive", preventiveRouter);

export default router;
