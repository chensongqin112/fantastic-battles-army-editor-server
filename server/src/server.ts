import { createApp } from './create-app.js';
import { createDependencies } from './dependencies.js';

const deps = createDependencies();
export const app = createApp(deps);