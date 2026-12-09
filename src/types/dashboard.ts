export type AlertStatusType = 'New' | 'InProgress' | 'Escalated' | 'Resolved';
export type DeviceHealthStatus = 'error' | 'warning' | 'normal' | 'offline';
export type AlertKind = 'SOS' | 'FALL_DETECTED' | 'None';
export type AlertSeverity = 'Critical' | 'High' | 'Medium' | 'Normal';

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
  countryCode?: string;
}

export interface CustomerInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
  plan: string;
  subscriptionEnd: string;
}

export interface DevicePin {
  id: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female';
  relation: string;
  parentPhone: string;
  deviceId: string;
  deviceStatus: DeviceHealthStatus;
  lat: number;
  lng: number;
  state: string;
  city: string;
  location: string;
  lastUpdated: string;
  battery: number;
  alertId?: string;
  alertType: AlertKind;
  alertStatus: AlertStatusType | 'Normal';
  alertSeverity: AlertSeverity;
  alertCreatedAt?: string;
  assignedTo?: string;
  emergencyContacts: EmergencyContact[];
  customer: CustomerInfo;
}

export interface AlertRow {
  alertId: string;
  parentName: string;
  age: number;
  gender: 'Male' | 'Female';
  alertType: 'SOS' | 'Fall Detected';
  alertTypeCode: 'SOS' | 'FALL_DETECTED';
  time: string;
  date: string;
  createdAt: string;
  state: string;
  city: string;
  location: string;
  lat: number;
  lng: number;
  severity: 'Critical' | 'High' | 'Medium';
  slaTime: string;
  isBreached: boolean;
  status: AlertStatusType;
  assignedTo?: string;
  deviceId: string;
  battery: number;
  parentPhone: string;
  emergencyContacts: EmergencyContact[];
  notes?: string;
}

export interface Attendant {
  id: string;
  name: string;
  role: string;
  region: string;
  activeAlerts: number;
  phone: string;
  available: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timeAgo: string;
  type: 'new_alert' | 'escalated' | 'assigned' | 'resolved' | 'sla_breach';
  deviceId?: string;
  alertId?: string;
  read: boolean;
}

export interface DashboardMetrics {
  activeDevices: { total: number; text: string };
  activeAlerts: { total: number; text: string };
  activeUsers: { total: number; text: string };
  totalIncidents: { total: number; text: string };
}

export type NavRoute =
  | '/dashboard'
  | '/alert-queue'
  | '/devices'
  | '/calls'
  | '/incidents'
  | '/customers'
  | '/settings';
