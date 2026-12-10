import "./env.js";
import { app } from "./app.js";
import { config } from "./config.js";

app.listen(config.PORT, () => {
  console.log(`BriefReady API listening on port ${config.PORT}`);
});
