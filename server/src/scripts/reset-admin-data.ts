import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

/**
 * Resets operational/demo admin panel data while preserving:
 * - SUPER_ADMIN user accounts
 * - RBAC & system configuration collections
 * - Website CMS collections (blogs, pricing, services, portfolio, case studies, etc.)
 *
 * Usage:
 *   cd server && npm run reset:admin
 */
const PRESERVED_COLLECTIONS = new Set([
  // Handled specially below: only SUPER_ADMIN users are kept
  "users",

  // RBAC & System configuration
  "currencysettings",
  "roles",
  "permissions",
  "permissionresources",
  "permissionrevisions",
  "sitesettings",
  "studentportalsettings",
  "certificate_categories",
  "certificate_services",
  "certificate_templates",
  "certificate_terms_versions",
  "careerassistanceformconfigs",

  // Website CMS content
  "blogs",
  "pricingplans",
  "services",
  "portfolios",
  "casestudies",
  "categories",
  "faqs",
  "homepages",
  "industries",
  "teammembers",
  "technologies",
  "testimonials",
  "media",
]);

async function resetAdminData() {
  const mongoUri =
    process.env.MONGO_URI ||
    process.env.MONGODB_URI ||
    "mongodb://127.0.0.1:27017/Softverra";

  try {
    await mongoose.connect(mongoUri);
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error("Database connection is not initialized.");
    }

    console.log("🧹 Starting fresh admin panel reset...");

    const collections = await db.listCollections().toArray();
    let totalDeleted = 0;

    for (const col of collections.sort((a, b) => a.name.localeCompare(b.name))) {
      const name = col.name;

      if (name === "users") {
        const res = await db.collection("users").deleteMany({
          $or: [
            { role: { $ne: "SUPER_ADMIN" } },
            { email: { $regex: /\.test$/i } },
          ],
        });
        totalDeleted += res.deletedCount;
        const remainingAdmins = await db.collection("users").countDocuments({ role: "SUPER_ADMIN" });
        console.log(`  users: deleted ${res.deletedCount} non-admin/test account(s), kept ${remainingAdmins} SUPER_ADMIN account(s)`);
        continue;
      }

      if (PRESERVED_COLLECTIONS.has(name)) {
        const count = await db.collection(name).countDocuments();
        if (count > 0) {
          console.log(`  ${name}: preserved (${count} doc(s))`);
        }
        continue;
      }

      const count = await db.collection(name).countDocuments();
      if (count > 0) {
        const res = await db.collection(name).deleteMany({});
        totalDeleted += res.deletedCount;
        console.log(`  ${name}: cleared ${res.deletedCount} doc(s)`);
      }
    }

    console.log(`\n✅ Admin panel reset complete. Total documents removed: ${totalDeleted}`);
  } finally {
    await mongoose.disconnect();
  }
}

resetAdminData()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Reset failed:", err);
    process.exit(1);
  });
