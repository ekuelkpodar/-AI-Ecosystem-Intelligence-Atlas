import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Unit tests never write to the real editorial queue.
process.env.AEIA_EDITORIAL_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "aeia-editorial-"));
