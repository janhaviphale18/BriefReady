import express from "express";
import * as helmetModule from "helmet";
import { rateLimit } from "express-rate-limit";
import { analyzeRouter } from "./routes/analyze.js";
import { replyRouter } from "./routes/reply.js";
import { simulateRouter } from "./routes/simulate.js";
import { verifyRouter } from "./routes/verify.js";
import { healthRouter } from "./routes/health.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { config } from "./config.js";

type HelmetFactory = (options: {
  crossOriginResourcePolicy: { policy: "cross-origin" };
}) => express.RequestHandler;

const helmet = helmetModule.default as unknown as HelmetFactory;

export function createApp(): express.Express {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  app.use(express.json({ limit: "256kb" }));

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.NODE_ENV === "test",
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many checks from this browser. Wait a few minutes and try again.",
        keepText: true,
      },
    },
  });

  app.use("/api/health", healthRouter);
  app.use("/api/analyze", limiter, analyzeRouter);
  app.use("/api/verify", limiter, verifyRouter);
  app.use("/api/reply", limiter, replyRouter);
  app.use("/api/simulate", limiter, simulateRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
export default app;