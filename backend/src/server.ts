import "./env.js";
import { app } from "./app.js";
import { aiMode, config } from "./config.js";

app.listen(config.PORT, () => {
  console.log(`BriefReady API listening on port ${config.PORT}`, {
    mode: aiMode,
    primary: config.AI_PRIMARY_PROVIDER,
    fallback: config.AI_FALLBACK_PROVIDER,
    geminiModel: config.GEMINI_MODEL,
    groqModel: config.GROQ_MODEL,
  });
});
