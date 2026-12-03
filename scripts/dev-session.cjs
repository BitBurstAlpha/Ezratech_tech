// Loaded once by the npm dev launcher. Next workers inherit the same generation.
process.env.EZRA_COURSE_DEV_SESSION ??= Date.now() + "-" + crypto.randomUUID();
