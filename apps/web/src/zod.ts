// Imported first: Zod tests for eval while schemas are being built, and the
// content security policy blocks that.
import { config } from "zod";
config({ jitless: true });
