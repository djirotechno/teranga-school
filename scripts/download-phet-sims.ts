/**
 * Télécharge les 10 simulations PhET HTML5 en français (licence CC-BY 4.0)
 * dans `public/simulations/phet/` pour un auto-hébergement 100 % autonome sur le VPS.
 *
 * Usage :
 *   npx tsx scripts/download-phet-sims.ts
 * Puis dans .env.production :
 *   NEXT_PUBLIC_PHET_BASE_URL="/simulations/phet"
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { PHET_SIMULATIONS } from '../src/lib/sciences/phet-catalog';

const OUTPUT_DIR = path.resolve(process.cwd(), 'public', 'simulations', 'phet');

async function main() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  console.log(`Téléchargement de ${PHET_SIMULATIONS.length} simulations PhET FR dans ${OUTPUT_DIR}...`);

  for (const sim of PHET_SIMULATIONS) {
    const targetPath = path.join(OUTPUT_DIR, `${sim.slug}_fr.html`);
    const url = `https://phet.colorado.edu/sims/html/${sim.slug}/latest/${sim.slug}_fr.html`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.warn(`[WARN] ${sim.slug}: HTTP ${res.status} (${url})`);
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      await fs.writeFile(targetPath, buffer);
      const sizeMb = (buffer.byteLength / (1024 * 1024)).toFixed(2);
      console.log(`[OK] ${sim.slug}_fr.html (${sizeMb} Mo)`);
    } catch (err) {
      console.error(`[ERREUR] ${sim.slug}:`, err instanceof Error ? err.message : err);
    }
  }

  console.log('Terminé.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
