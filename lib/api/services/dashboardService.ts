import { apiClient } from '../client';
import {
  DashboardSettings,
  DashboardSettingsPatch,
  NewArrivalsResponse,
  NewArrivalToggleRequest,
  NewArrivalToggleResponse,
  NewArrivalUpdateEntry,
} from '@/types/dashboard';

export const dashboardService = {
  async getSettings(): Promise<DashboardSettings> {
    return apiClient.get<DashboardSettings>('/dashboard/settings/');
  },

  async updateSettings(data: DashboardSettingsPatch): Promise<DashboardSettings> {
    return apiClient.patch<DashboardSettings>('/dashboard/settings/', data);
  },

  async getNewArrivals(): Promise<NewArrivalsResponse> {
    return apiClient.get<NewArrivalsResponse>('/dashboard/new-arrivals/');
  },

  async updateNewArrivals(items: NewArrivalUpdateEntry[]): Promise<NewArrivalsResponse> {
    return apiClient.put<NewArrivalsResponse>('/dashboard/new-arrivals/', { items });
  },

  async toggleNewArrival(data: NewArrivalToggleRequest): Promise<NewArrivalToggleResponse> {
    return apiClient.post<NewArrivalToggleResponse>('/dashboard/new-arrivals/toggle/', data);
  },
};
