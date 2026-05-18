import { Router, type IRouter } from "express";
import healthRouter from "./health";
import agentsRouter from "./agents";
import worldRouter from "./world";
import worldNamesRouter from "./worldNames";
import agentChatRouter from "./agentChat";

const router: IRouter = Router();

router.use(healthRouter);
router.use(agentsRouter);
router.use(worldRouter);
router.use(worldNamesRouter);
router.use(agentChatRouter);

export default router;
