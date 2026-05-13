import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import familiesRouter from "./families";
import familyMembersRouter from "./familyMembers";
import relationshipsRouter from "./relationships";
import memoriesRouter from "./memories";
import invitesRouter from "./invites";
import searchRouter from "./search";
import storageRouter from "./storage";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use("/auth", authRouter);
router.use("/families", familiesRouter);
router.use("/families/:familyId/family-members", familyMembersRouter);
router.use("/families/:familyId/relationships", relationshipsRouter);
router.use("/families/:familyId/memories", memoriesRouter);
router.use("/families/:familyId/invites", invitesRouter);
router.use("/families/:familyId/search", searchRouter);

export default router;
