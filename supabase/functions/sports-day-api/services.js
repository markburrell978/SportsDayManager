import { createCompetitorService } from './services/CompetitorService.js';
import { createDistanceService } from './services/DistanceService.js';
import { createDoubleTeamService } from './services/DoubleTeamService.js';
import { createEventHistoryService } from './services/EventHistoryService.js';
import { createEventRunService } from './services/EventRunService.js';
import { createEventService } from './services/EventService.js';
import { createLeaderboardService } from './services/LeaderboardService.js';
import { createPointProfileService } from './services/PointProfileService.js';
import { createRaceService } from './services/RaceService.js';
import { createResultService } from './services/ResultService.js';
import { createTeamService } from './services/TeamService.js';
import { createServiceUtilities } from './utilities.js';

/** Create services sharing one repository and the request's transaction lock. */
export function createServices(
  Database,
  { uuid: createIdentifier = () => crypto.randomUUID() } = {},
) {
  const services = {};
  const ServiceUtilities = createServiceUtilities(createIdentifier);
  const context = { Database, ServiceUtilities, services };
  services.CompetitorService = createCompetitorService(context);
  services.DistanceService = createDistanceService(context);
  services.DoubleTeamService = createDoubleTeamService(context);
  services.EventHistoryService = createEventHistoryService(context);
  services.EventRunService = createEventRunService(context);
  services.EventService = createEventService(context);
  services.LeaderboardService = createLeaderboardService(context);
  services.PointProfileService = createPointProfileService(context);
  services.RaceService = createRaceService(context);
  services.ResultService = createResultService(context);
  services.TeamService = createTeamService(context);
  return { services, ServiceUtilities };
}
