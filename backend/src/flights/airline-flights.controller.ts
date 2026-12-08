import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { AirlineFlightsService } from './airline-flights.service';
import { ListAirlineFlightsQueryDto } from './dto/list-airline-flights-query.dto';

// Moderator-only read endpoints. The path starts with "airlines/:airlineId" so it
// never clashes with the public GET /flights/:id of the flight search.
@ApiTags('Flights (airline moderator)')
@Controller('airlines/:airlineId/flights')
export class AirlineFlightsController {
  constructor(private readonly service: AirlineFlightsService) {}

  @Roles(Role.AirlineModerator)
  @Get()
  @ApiOperation({
    summary:
      'List your own airline\'s flights with status, cabins and seat counts, 10 per page (FLT-30)',
  })
  list(
    @Param('airlineId') airlineId: string,
    @Query() query: ListAirlineFlightsQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.list(airlineId, query, user);
  }

  @Roles(Role.AirlineModerator)
  @Get(':flightId')
  @ApiOperation({
    summary:
      'One of your flights with cabin ids and booked/held seats, for editing (FLT-04, FLT-05)',
  })
  get(
    @Param('airlineId') airlineId: string,
    @Param('flightId') flightId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.get(airlineId, flightId, user);
  }
}
