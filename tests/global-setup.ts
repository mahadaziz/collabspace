import { execFileSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

/** Creates the test database if there is none, and brings its tables up to date. */
export default function setup(project: TestProject) {
  try {
    execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      env: { ...process.env, ...project.config.env },
      stdio: 'pipe',
    });
  } catch (err) {
    const output = err instanceof Error && 'stderr' in err ? String(err.stderr) : String(err);
    throw new Error(
      `Could not prepare the test database. Is Postgres running? Start it with: npm run db:up\n\n${output}`,
    );
  }
}
