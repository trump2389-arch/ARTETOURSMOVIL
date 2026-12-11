import type { Booking, Client, Tour, User } from '../entities/entities.js';
export interface CrudRepository<T extends { [key: string]: unknown }> { list(): Promise<T[]>; get(id: number): Promise<T>; create(input: Partial<T>): Promise<T>; update(id: number, input: Partial<T>): Promise<T>; remove(id: number): Promise<unknown>; }
export interface UserRepository extends CrudRepository<User> { findByEmail(email: string): Promise<User | null>; }
export interface GuideRepository extends CrudRepository<Record<string, unknown>> {}
export interface RoleRepository extends CrudRepository<Record<string, unknown>> {}
export interface TourRepository extends CrudRepository<Tour> { routeSchemaAvailable(): Promise<boolean>; getPricingStats?(tourId: number): Promise<{ confirmedBookings: number; confirmedParticipants: number }>; }
export interface TourCategoryRepository extends CrudRepository<Record<string, unknown>> {}
export interface TourDepartureRepository extends CrudRepository<Record<string, unknown>> {}
export interface SaleRepository extends CrudRepository<Record<string, unknown>> {}
export interface PaymentRepository extends CrudRepository<Record<string, unknown>> { review?(id: number, decision: 'APROBADO' | 'RECHAZADO', actorUserId?: number | null, motivoRechazo?: string | null): Promise<Record<string, unknown>>; }
export interface ClientRepository extends CrudRepository<Client> {}
export interface BookingRepository extends CrudRepository<Booking> { cancel?(id: number, actorUserId?: number | null, motivo?: string | null): Promise<unknown>; }
export interface AuthService { register(email: string, password: string, profile: Record<string, unknown>): Promise<unknown>; login(email: string, password: string): Promise<unknown>; verify(token: string): Promise<User>; resetPassword(email: string): Promise<{ message: string; expiresInMinutes?: number; resetPath?: string } | void>; validateResetToken?(token: string): Promise<{ valid: boolean; correo?: string; expira_en?: string; message?: string }>; confirmResetPassword?(token: string, newPassword: string): Promise<{ message: string }>; }
export interface ReportRepository { kpis(): Promise<unknown>; sales(from?: string, to?: string): Promise<unknown>; topTours(): Promise<unknown>; }