import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "./errors.js";

export const notFound: RequestHandler = (request, response) => {
  response.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `No route for ${request.method} ${request.path}`,
    },
  });
};

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        keepText: error.keepText,
        ...(error.issues ? { issues: error.issues } : {}),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the request and try again.",
        keepText: true,
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof SyntaxError) {
    response.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "The request body is not valid JSON.",
        keepText: true,
      },
    });
    return;
  }

  console.error("Unhandled request failure", {
    method: request.method,
    path: request.path,
    name: error instanceof Error ? error.name : "unknown",
  });
  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong on the server. Your text is still in the browser.",
      keepText: true,
    },
  });
};
