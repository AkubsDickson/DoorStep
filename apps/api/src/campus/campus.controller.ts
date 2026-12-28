import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CampusService } from './campus.service';

@ApiTags('Campuses, Zones & Places')
@Controller('campuses')
export class CampusController {
  constructor(private readonly campusService: CampusService) {}

  @Get()
  @ApiOperation({ summary: 'List configured campuses' })
  listCampuses() {
    return this.campusService.listCampuses();
  }

  @Get(':campusId/zones')
  @ApiOperation({ summary: 'List zones for a campus' })
  listZones(@Param('campusId') campusId: string) {
    return this.campusService.listZones(campusId);
  }

  @Get(':campusId/places')
  @ApiOperation({ summary: 'Search places and public meeting points for a campus' })
  @ApiQuery({ name: 'query', required: false })
  @ApiQuery({ name: 'type', required: false })
  listPlaces(
    @Param('campusId') campusId: string,
    @Query('query') query?: string,
    @Query('type') type?: string,
  ) {
    return this.campusService.listPlaces(campusId, query, type);
  }
}
