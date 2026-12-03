import { Module } from '@nestjs/common';
import { AdminStatsController } from './admin-stats.controller.js';
import { AdminStatsService } from './admin-stats.service.js';
import { DailySeriesService } from './daily-series.service.js';
import { DoctorDashboardController } from './doctor-dashboard.controller.js';
import { DoctorDashboardService } from './doctor-dashboard.service.js';

@Module({
  controllers: [DoctorDashboardController, AdminStatsController],
  providers: [DailySeriesService, DoctorDashboardService, AdminStatsService],
})
export class DashboardsModule {}
