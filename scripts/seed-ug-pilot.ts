import { CampusService } from '../apps/api/src/campus/campus.service';

const campusService = new CampusService();
const firstRun = campusService.seedUgLegonPilot();
const secondRun = campusService.seedUgLegonPilot();

console.log(
  JSON.stringify({
    event: 'ug_pilot_seed_complete',
    idempotent: JSON.stringify(firstRun) === JSON.stringify(secondRun),
    counts: secondRun,
  }),
);
