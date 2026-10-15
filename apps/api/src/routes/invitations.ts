import { Router } from "express";
import { invitationPreview, claimInvitation } from "../services/invitations.js";
import { requireAuth } from "../middleware.js";

export const invitationsRouter = Router();

invitationsRouter.get("/:token", async (req, res) => {
  const token = String(req.params.token ?? "");
  if (!token || token.length > 512) {
    return res.status(404).json({
      error: { code: "INVITATION_NOT_FOUND", message: "Invitation not found" },
      requestId: req.requestId,
    });
  }

  const preview = await invitationPreview(token);
  if (!preview) {
    return res.status(404).json({
      error: { code: "INVITATION_NOT_FOUND", message: "Invitation not found" },
      requestId: req.requestId,
    });
  }

  res.json({ data: preview, requestId: req.requestId });
});

invitationsRouter.post("/:token/claim", requireAuth, async (req, res) => {
  const token = String(req.params.token ?? "");
  try {
    const result = await claimInvitation(token, {
      id: req.auth!.id,
      email: req.auth!.email,
      name: req.auth!.name,
    });

    if (!result.ok) {
      if (result.code === "INVITATION_EMAIL_MISMATCH") {
        return res.status(403).json({
          error: {
            code: result.code,
            message: "Sign in with the email address this invitation was sent to",
          },
          requestId: req.requestId,
        });
      }
      return res.status(410).json({
        error: {
          code: result.code,
          message: "This invitation has expired, was replaced, or has already been used",
        },
        requestId: req.requestId,
      });
    }

    res.json({ data: result, requestId: req.requestId });
  } catch (error) {
    if (error instanceof Error && error.message === "SESSION_CLOSED") {
      return res.status(409).json({
        error: { code: "SESSION_CLOSED", message: "This Proof Session is already closed" },
        requestId: req.requestId,
      });
    }
    if (error instanceof Error && error.message === "SESSION_FULL") {
      return res.status(409).json({
        error: { code: "SESSION_FULL", message: "This Proof Session has reached capacity" },
        requestId: req.requestId,
      });
    }
    throw error;
  }
});
