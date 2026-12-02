/**
 * Script idempotent d'initialisation des 5 buckets RustFS (S3) pour Téranga S'cool.
 * Usage : npm run storage:init
 */
import {
  ALL_STORAGE_BUCKETS,
  ensureBucketExists,
  isS3Enabled,
} from "../src/lib/storage";

async function main() {
  if (!isS3Enabled()) {
    console.error(
      "S3 non configuré : définissez S3_ENDPOINT, S3_ACCESS_KEY et S3_SECRET_KEY."
    );
    process.exit(1);
  }

  console.log(`Initialisation des buckets RustFS sur ${process.env.S3_ENDPOINT}...`);
  for (const bucket of ALL_STORAGE_BUCKETS) {
    await ensureBucketExists(bucket);
    console.log(`  ✓ Bucket prêt : ${bucket}`);
  }
  console.log("Tous les buckets RustFS sont prêts.");
}

main().catch((err) => {
  console.error("Erreur initialisation RustFS :", err);
  process.exit(1);
});
