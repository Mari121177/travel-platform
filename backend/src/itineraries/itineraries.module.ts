import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Post, PostSchema } from '../blog/schemas/post.schema';
import { FlightSearchModule } from '../flights/search/flight-search.module';
import { HotelsModule } from '../hotels/hotels.module';
import { UploadsModule } from '../uploads/uploads.module';
import { UsersModule } from '../users/users.module';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { ActivityImagesController } from './activity-images.controller';
import { ActivityImagesService } from './activity-images.service';
import { BudgetsController } from './budgets.controller';
import { BudgetsService } from './budgets.service';
import { ExchangeRatesService } from './exchange-rates.service';
import { ImageCleanupService } from './image-cleanup.service';
import { ItinerariesController } from './itineraries.controller';
import { ItinerariesService } from './itineraries.service';
import { ItineraryDaysController } from './itinerary-days.controller';
import { ItineraryDaysService } from './itinerary-days.service';
import { ItineraryFlightsController } from './itinerary-flights.controller';
import { ItineraryFlightsService } from './itinerary-flights.service';
import { ItineraryPdfController } from './itinerary-pdf.controller';
import { ItineraryPdfService } from './itinerary-pdf.service';
import { ItineraryHotelsController } from './itinerary-hotels.controller';
import { ItineraryHotelsService } from './itinerary-hotels.service';
import { PublicItinerariesController } from './public-itineraries.controller';
import { PublicItinerariesService } from './public-itineraries.service';
import { Activity, ActivitySchema } from './schemas/activity.schema';
import { BudgetEntry, BudgetEntrySchema } from './schemas/budget-entry.schema';
import {
  ExchangeRate,
  ExchangeRateSchema,
} from './schemas/exchange-rate.schema';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';
import {
  TransportCost,
  TransportCostSchema,
} from './schemas/transport-cost.schema';
import { TransportCostsController } from './transport-costs.controller';
import { TransportCostsService } from './transport-costs.service';

@Module({
  imports: [
    UsersModule,
    UploadsModule,
    MongooseModule.forFeature([
      { name: Itinerary.name, schema: ItinerarySchema },
      { name: Activity.name, schema: ActivitySchema },
      { name: BudgetEntry.name, schema: BudgetEntrySchema },
      { name: TransportCost.name, schema: TransportCostSchema },
      { name: ExchangeRate.name, schema: ExchangeRateSchema },
      { name: Post.name, schema: PostSchema },
    ]),
    // ITN-25: reuses the hotel search
    HotelsModule,
    // ITN-26: reuses the flight search
    FlightSearchModule,
  ],
  controllers: [
    PublicItinerariesController,
    ItinerariesController,
    ItineraryDaysController,
    ActivitiesController,
    ActivityImagesController,
    BudgetsController,
    TransportCostsController,
    ItineraryHotelsController,
    ItineraryPdfController,
    ItineraryFlightsController,
  ],
  providers: [
    PublicItinerariesService,
    ItinerariesService,
    ItineraryDaysService,
    ActivitiesService,
    ActivityImagesService,
    ImageCleanupService,
    BudgetsService,
    TransportCostsService,
    ExchangeRatesService,
    ItineraryHotelsService,
    ItineraryPdfService,
    ItineraryFlightsService,
  ],
  exports: [
    MongooseModule,
    ItinerariesService,
    ItineraryDaysService,
    ActivitiesService,
    ActivityImagesService,
    ImageCleanupService,
    BudgetsService,
    TransportCostsService,
    ExchangeRatesService,
  ],
})
export class ItinerariesModule {}
