import type { Config } from 'jest';
import nextJest from 'next/jest.js';

// next/jest wires the SWC transform, CSS/image stubs and tsconfig paths.
const createJestConfig = nextJest({ dir: './' });

const config: Config = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/e2e/'],
};

export default createJestConfig(config);
