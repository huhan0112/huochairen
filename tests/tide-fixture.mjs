// For the import test, add a visible carry of 39 XP above the requirement.
import {ferryTour} from '../src/tide-tour.js';
const state=ferryTour(process.argv[2]||'tide-preview',39);
state.updated=Date.UTC(2026,11,24);
process.stdout.write(JSON.stringify(state));
