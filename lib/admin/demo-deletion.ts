/** Full record removal is available only in the isolated local demo database. */
export function fullDemoDeletionEnabled() {
  const value = process.env.ADMIN_DELETION_DATABASE_URL;
  if (process.env.NODE_ENV !== "development" || !value) return false;
  try {
    const url = new URL(value);
    return url.hostname === "127.0.0.1" && url.port === "55441" &&
      url.pathname === "/ezra_package_test" && url.username === "ezra_admin_deletion";
  } catch {
    return false;
  }
}
