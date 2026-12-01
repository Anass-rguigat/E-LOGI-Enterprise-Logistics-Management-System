import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from './core/theme/ThemeProvider'
import { PermissionProvider } from './core/permissions/PermissionContext'
import { RequirePermission } from './core/permissions/RequirePermission'
import { AuthProvider } from './core/auth/AuthContext'
import {
  AnonymousRoute,
  AuthBootGate,
  ChangePasswordRoute,
  MfaChallengeRoute,
  ProtectedRoute,
} from './core/auth/RouteGuards'
import { ToastProvider } from './shared/ui'
import { ShellLayout } from './layout/ShellLayout'
import { AuthShellLayout } from './layout/AuthShellLayout'
import { HelloPage } from './features/hello/HelloPage'
import { LoginPage } from './features/auth/LoginPage'
import { MfaChallengePage } from './features/auth/MfaChallengePage'
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage'
import { ResetPasswordPage } from './features/auth/ResetPasswordPage'
import { ChangePasswordPage } from './features/auth/ChangePasswordPage'
import { VerifyEmailPage } from './features/auth/VerifyEmailPage'
import { EmailChangePage } from './features/auth/EmailChangePage'
import { InviteAcceptPage } from './features/invitations/InviteAcceptPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { UsersListPage } from './features/users/UsersListPage'
import { UserCreatePage } from './features/users/UserCreatePage'
import { UserDetailPage } from './features/users/UserDetailPage'
import { UserEditPage } from './features/users/UserEditPage'
import { RolesListPage } from './features/roles/RolesListPage'
import { RoleDetailPage } from './features/roles/RoleDetailPage'
import { RoleCreatePage } from './features/roles/RoleCreatePage'
import { RoleEditPage } from './features/roles/RoleEditPage'
import { PermissionsPage } from './features/permissions/PermissionsPage'
import { AuditPage } from './features/audit/AuditPage'
import { AuditDetailPage } from './features/audit/AuditDetailPage'
import { MfaSettingsPage } from './features/mfa-settings/MfaSettingsPage'
import { NoAccessPage } from './features/access/NoAccessPage'
import { OrganisationPage } from './features/warehouse/OrganisationPage'
import { WarehousesListPage } from './features/warehouse/WarehousesListPage'
import { WarehouseFormPage } from './features/warehouse/WarehouseFormPage'
import { WarehouseDetailPage } from './features/warehouse/WarehouseDetailPage'
import { WarehouseStructurePage } from './features/warehouse/WarehouseStructurePage'
import { WarehouseMapPage } from './features/warehouse/WarehouseMapPage'
import { LOCATION_SECTION_ANY } from './features/warehouse/location.permissions'
import { DepartmentsListPage } from './features/warehouse/DepartmentsListPage'
import { DepartmentFormPage } from './features/warehouse/DepartmentFormPage'
import { DepartmentDetailPage } from './features/warehouse/DepartmentDetailPage'
import { PositionsListPage } from './features/warehouse/PositionsListPage'
import { PositionFormPage } from './features/warehouse/PositionFormPage'
import { PositionDetailPage } from './features/warehouse/PositionDetailPage'
import { EmployeesListPage } from './features/hr/EmployeesListPage'
import { EmployeeFormPage } from './features/hr/EmployeeFormPage'
import { EmployeeDetailPage } from './features/hr/EmployeeDetailPage'
import { DocumentTypesListPage } from './features/hr/DocumentTypesListPage'
import { DocumentTypeFormPage } from './features/hr/DocumentTypeFormPage'
import { DocumentTypeDetailPage } from './features/hr/DocumentTypeDetailPage'
import { DocumentsManagementPage } from './features/hr/DocumentsManagementPage'
import { AttestationsListPage } from './features/hr/AttestationsListPage'
import { AttestationGeneratePage } from './features/hr/AttestationGeneratePage'
import { AttestationDetailPage } from './features/hr/AttestationDetailPage'
import {
  ATTESTATION_SECTION_ANY,
  AttestationPermissions,
} from './features/hr/attestation.permissions'
import { ProductsListPage } from './features/product/ProductsListPage'
import { ProductFormPage } from './features/product/ProductFormPage'
import { ProductDetailPage } from './features/product/ProductDetailPage'
import { ProductCatalogPage } from './features/product/ProductCatalogPage'
import {
  PRODUCT_SECTION_ANY,
  ProductPermissions,
} from './features/product/product.permissions'
import { InventoryHomePage } from './features/inventory/InventoryHomePage'
import { StockBalancesPage } from './features/inventory/StockBalancesPage'
import { StockLotsPage } from './features/inventory/StockLotsPage'
import { StockMovementsPage } from './features/inventory/StockMovementsPage'
import { StockSerialsPage } from './features/inventory/StockSerialsPage'
import { StockAlertsPage } from './features/inventory/StockAlertsPage'
import { StockValuationPage } from './features/inventory/StockValuationPage'
import {
  INVENTORY_SECTION_ANY,
  InventoryPermissions,
} from './features/inventory/inventory.permissions'
import { ReceptionsListPage } from './features/reception/ReceptionsListPage'
import { ReceptionFormPage } from './features/reception/ReceptionFormPage'
import { ReceptionDetailPage } from './features/reception/ReceptionDetailPage'
import { ExpectedArrivalsListPage } from './features/reception/ExpectedArrivalsListPage'
import { ExpectedArrivalFormPage } from './features/reception/ExpectedArrivalFormPage'
import { ExpectedArrivalDetailPage } from './features/reception/ExpectedArrivalDetailPage'
import {
  RECEPTION_SECTION_ANY,
  ReceptionPermissions,
} from './features/reception/reception.permissions'
import { MovementsListPage } from './features/movement/MovementsListPage'
import { MovementFormPage } from './features/movement/MovementFormPage'
import { MovementDetailPage } from './features/movement/MovementDetailPage'
import {
  MOVEMENT_SECTION_ANY,
  MovementPermissions,
} from './features/movement/movement.permissions'
import { CountsListPage } from './features/count/CountsListPage'
import { CountFormPage } from './features/count/CountFormPage'
import { CountDetailPage } from './features/count/CountDetailPage'
import {
  COUNT_SECTION_ANY,
  CountPermissions,
} from './features/count/count.permissions'
import { TasksListPage } from './features/task/TasksListPage'
import { TaskFormPage } from './features/task/TaskFormPage'
import { TaskDetailPage } from './features/task/TaskDetailPage'
import { TaskDashboardPage } from './features/task/TaskDashboardPage'
import {
  TASK_SECTION_ANY,
  TaskPermissions,
} from './features/task/task.permissions'
import { EquipmentListPage } from './features/equipment/EquipmentListPage'
import { EquipmentFormPage } from './features/equipment/EquipmentFormPage'
import { EquipmentDetailPage } from './features/equipment/EquipmentDetailPage'
import { EquipmentMaintenancePage } from './features/equipment/EquipmentMaintenancePage'
import { EquipmentOrderDetailPage } from './features/equipment/EquipmentOrderDetailPage'
import {
  EQUIPMENT_SECTION_ANY,
  EquipmentPermissions,
} from './features/equipment/equipment.permissions'
import { LogisticsDocumentsPage } from './features/logistics-documents/LogisticsDocumentsPage'
import { LogisticsDocumentDetailPage } from './features/logistics-documents/LogisticsDocumentDetailPage'
import { LOGISTICS_DOC_SECTION_ANY } from './features/logistics-documents/logisticsDocuments.permissions'
import { RequestsListPage } from './features/logistics/RequestsListPage'
import { RequestFormPage } from './features/logistics/RequestFormPage'
import { RequestDetailPage } from './features/logistics/RequestDetailPage'
import { TeamsListPage } from './features/logistics/TeamsListPage'
import { TeamDetailPage } from './features/logistics/TeamDetailPage'
import { LogisticsAlertsPage } from './features/logistics/LogisticsAlertsPage'
import { LogisticsDashboardPage } from './features/logistics/LogisticsDashboardPage'
import { LogisticsHistoryPage } from './features/logistics/LogisticsHistoryPage'
import { LogisticsPlanPage } from './features/logistics/LogisticsPlanPage'
import { IncidentsListPage } from './features/logistics/IncidentsListPage'
import {
  LOGISTICS_SECTION_ANY,
  LogisticsPermissions,
} from './features/logistics/logistics.permissions'
import { TmsDashboardPage } from './features/tms/TmsDashboardPage'
import { TmsRequestsListPage } from './features/tms/TmsRequestsListPage'
import { TmsRequestFormPage } from './features/tms/TmsRequestFormPage'
import { TmsRequestDetailPage } from './features/tms/TmsRequestDetailPage'
import { TmsShipmentsListPage } from './features/tms/TmsShipmentsListPage'
import { TmsShipmentFormPage } from './features/tms/TmsShipmentFormPage'
import { TmsShipmentDetailPage } from './features/tms/TmsShipmentDetailPage'
import { TmsTripsListPage } from './features/tms/TmsTripsListPage'
import { TmsTripFormPage } from './features/tms/TmsTripFormPage'
import { TmsTripDetailPage } from './features/tms/TmsTripDetailPage'
import { TmsPlanPage } from './features/tms/TmsPlanPage'
import { TmsLocationsPage } from './features/tms/TmsLocationsPage'
import { TmsVehiclesPage } from './features/tms/TmsVehiclesPage'
import { TmsVehicleDetailPage } from './features/tms/TmsVehicleDetailPage'
import { TmsVehicleFormPage } from './features/tms/TmsVehicleFormPage'
import { TmsDriversPage } from './features/tms/TmsDriversPage'
import { TmsDriverDetailPage } from './features/tms/TmsDriverDetailPage'
import { TmsDriverFormPage } from './features/tms/TmsDriverFormPage'
import { TmsModesPage } from './features/tms/TmsModesPage'
import { TmsModeFormPage } from './features/tms/TmsModeFormPage'
import { TmsIncidentsPage } from './features/tms/TmsIncidentsPage'
import { TmsIncidentDetailPage } from './features/tms/TmsIncidentDetailPage'
import { TmsIncidentFormPage } from './features/tms/TmsIncidentFormPage'
import { TmsGroupsPage } from './features/tms/TmsGroupsPage'
import { TmsGroupFormPage } from './features/tms/TmsGroupFormPage'
import { TmsReportsPage } from './features/tms/TmsReportsPage'
import { TmsHistoryPage } from './features/tms/TmsHistoryPage'
import { TmsFuelPage } from './features/tms/TmsFuelPage'
import { TmsFuelFormPage } from './features/tms/TmsFuelFormPage'
import { TmsMaintenancePage } from './features/tms/TmsMaintenancePage'
import { TmsMaintenanceOrderFormPage } from './features/tms/TmsMaintenanceOrderFormPage'
import { TmsMaintenanceOrderDetailPage } from './features/tms/TmsMaintenanceOrderDetailPage'
import { TmsLoadingPage } from './features/tms/TmsLoadingPage'
import { TmsLoadingDetailPage } from './features/tms/TmsLoadingDetailPage'
import { TmsTrackingPage } from './features/tms/TmsTrackingPage'
import { TmsDriverLivePage } from './features/tms/TmsDriverLivePage'
import { PublicTrackPage } from './features/tms/PublicTrackPage'
import { TMS_SECTION_ANY, TmsPermissions } from './features/tms/tms.permissions'
import { MyAttendancePage } from './features/attendance/MyAttendancePage'
import { AttendanceListPage } from './features/attendance/AttendanceListPage'
import { AttendanceDetailPage } from './features/attendance/AttendanceDetailPage'
import { AttendanceFormPage } from './features/attendance/AttendanceFormPage'
import { AttendanceHomeRedirect } from './features/attendance/AttendanceHomeRedirect'
import { WorkShiftsListPage } from './features/attendance/WorkShiftsListPage'
import { WorkShiftFormPage } from './features/attendance/WorkShiftFormPage'
import { LeaveListPage } from './features/attendance/LeaveListPage'
import { LeaveRequestFormPage } from './features/attendance/LeaveRequestFormPage'
import { LeaveDetailPage } from './features/attendance/LeaveDetailPage'
import {
  ATTENDANCE_DETAIL_ANY,
  ATTENDANCE_EDIT_ANY,
  ATTENDANCE_MANUAL_ANY,
  ATTENDANCE_MY_ANY,
  ATTENDANCE_RECORDS_ANY,
  ATTENDANCE_SHIFTS_ANY,
} from './features/attendance/attendance.permissions'
import {
  LEAVE_LIST_ANY,
  LEAVE_REQUEST_ANY,
} from './features/attendance/leave.permissions'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>
            <PermissionProvider>
              <AuthProvider>
                <AuthBootGate>
                  <Routes>
                    <Route element={<AuthShellLayout />}>
                      <Route element={<AnonymousRoute />}>
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                        <Route path="/reset-password" element={<ResetPasswordPage />} />
                        <Route path="/verify-email" element={<VerifyEmailPage />} />
                        <Route path="/invite/accept" element={<InviteAcceptPage />} />
                      </Route>
                      <Route element={<MfaChallengeRoute />}>
                        <Route path="/mfa-challenge" element={<MfaChallengePage />} />
                      </Route>
                      <Route element={<ChangePasswordRoute />}>
                        <Route path="/change-password" element={<ChangePasswordPage />} />
                      </Route>
                    </Route>

                    <Route path="/track/:token" element={<PublicTrackPage />} />

                    <Route element={<ProtectedRoute />}>
                      <Route element={<ShellLayout />}>
                        <Route path="/" element={<Navigate to="/dashboard" replace />} />
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/profile" element={<ProfilePage />} />
                        <Route path="/settings/email" element={<EmailChangePage />} />
                        <Route path="/settings/mfa" element={<MfaSettingsPage />} />
                        <Route path="/status" element={<HelloPage />} />
                        <Route path="/no-access" element={<NoAccessPage />} />

                        <Route element={<RequirePermission any={['ORG_READ']} />}>
                          <Route path="/organisation" element={<OrganisationPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['WAREHOUSE_CREATE']} />}>
                          <Route path="/warehouses/new" element={<WarehouseFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['WAREHOUSE_UPDATE']} />}>
                          <Route path="/warehouses/:warehouseId/edit" element={<WarehouseFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={LOCATION_SECTION_ANY} />}>
                          <Route
                            path="/warehouses/:warehouseId/structure"
                            element={<WarehouseStructurePage />}
                          />
                          <Route
                            path="/warehouses/:warehouseId/map"
                            element={<WarehouseMapPage />}
                          />
                        </Route>
                        <Route element={<RequirePermission any={['WAREHOUSE_READ']} />}>
                          <Route path="/warehouses" element={<WarehousesListPage />} />
                          <Route path="/warehouses/:warehouseId" element={<WarehouseDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['DEPARTMENT_CREATE']} />}>
                          <Route path="/departments/new" element={<DepartmentFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['DEPARTMENT_UPDATE']} />}>
                          <Route path="/departments/:departmentId/edit" element={<DepartmentFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['DEPARTMENT_READ']} />}>
                          <Route path="/departments" element={<DepartmentsListPage />} />
                          <Route path="/departments/:departmentId" element={<DepartmentDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['POSITION_CREATE']} />}>
                          <Route path="/positions/new" element={<PositionFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['POSITION_UPDATE']} />}>
                          <Route path="/positions/:positionId/edit" element={<PositionFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['POSITION_READ']} />}>
                          <Route path="/positions" element={<PositionsListPage />} />
                          <Route path="/positions/:positionId" element={<PositionDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={[ProductPermissions.CREATE]} />}>
                          <Route path="/products/new" element={<ProductFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[ProductPermissions.UPDATE]} />}>
                          <Route path="/products/:productId/edit" element={<ProductFormPage />} />
                        </Route>
                        <Route
                          element={
                            <RequirePermission any={[ProductPermissions.CATEGORY_MANAGE]} />
                          }
                        >
                          <Route path="/product-catalog" element={<ProductCatalogPage />} />
                        </Route>
                        <Route element={<RequirePermission any={PRODUCT_SECTION_ANY} />}>
                          <Route path="/products" element={<ProductsListPage />} />
                          <Route path="/products/:productId" element={<ProductDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={INVENTORY_SECTION_ANY} />}>
                          <Route path="/inventory" element={<InventoryHomePage />} />
                        </Route>

                        <Route element={<RequirePermission any={[ReceptionPermissions.CREATE]} />}>
                          <Route path="/receptions/new" element={<ReceptionFormPage />} />
                          <Route path="/expected-arrivals/new" element={<ExpectedArrivalFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={RECEPTION_SECTION_ANY} />}>
                          <Route path="/receptions" element={<ReceptionsListPage />} />
                          <Route path="/receptions/:receptionId" element={<ReceptionDetailPage />} />
                          <Route path="/expected-arrivals" element={<ExpectedArrivalsListPage />} />
                          <Route path="/expected-arrivals/:arrivalId" element={<ExpectedArrivalDetailPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[InventoryPermissions.READ]} />}>
                          <Route path="/inventory/balances" element={<StockBalancesPage />} />
                          <Route path="/inventory/lots" element={<StockLotsPage />} />
                          <Route path="/inventory/serials" element={<StockSerialsPage />} />
                          <Route path="/inventory/valuation" element={<StockValuationPage />} />
                          <Route path="/inventory/movements" element={<StockMovementsPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[InventoryPermissions.ALERT_READ]} />}>
                          <Route path="/inventory/alerts" element={<StockAlertsPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[MovementPermissions.CREATE]} />}>
                          <Route path="/warehouse-movements/new" element={<MovementFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={MOVEMENT_SECTION_ANY} />}>
                          <Route path="/warehouse-movements" element={<MovementsListPage />} />
                          <Route path="/warehouse-movements/:movementId" element={<MovementDetailPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[CountPermissions.CREATE]} />}>
                          <Route path="/inventory-counts/new" element={<CountFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={COUNT_SECTION_ANY} />}>
                          <Route path="/inventory-counts" element={<CountsListPage />} />
                          <Route path="/inventory-counts/:countId" element={<CountDetailPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[TaskPermissions.CREATE]} />}>
                          <Route path="/warehouse-tasks/new" element={<TaskFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[TaskPermissions.DASHBOARD]} />}>
                          <Route path="/warehouse-tasks/dashboard" element={<TaskDashboardPage />} />
                        </Route>
                        <Route element={<RequirePermission any={TASK_SECTION_ANY} />}>
                          <Route path="/warehouse-tasks" element={<TasksListPage />} />
                          <Route path="/warehouse-tasks/:taskId" element={<TaskDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={LOGISTICS_DOC_SECTION_ANY} />}>
                          <Route path="/logistics-documents" element={<LogisticsDocumentsPage />} />
                          <Route
                            path="/logistics-documents/:documentId"
                            element={<LogisticsDocumentDetailPage />}
                          />
                        </Route>

                        <Route element={<RequirePermission any={[EquipmentPermissions.CREATE]} />}>
                          <Route path="/equipment/new" element={<EquipmentFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[EquipmentPermissions.UPDATE]} />}>
                          <Route path="/equipment/:equipmentId/edit" element={<EquipmentFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={EQUIPMENT_SECTION_ANY} />}>
                          <Route path="/equipment" element={<EquipmentListPage />} />
                          <Route path="/equipment/maintenance" element={<EquipmentMaintenancePage />} />
                          <Route path="/equipment/orders/:orderId" element={<EquipmentOrderDetailPage />} />
                          <Route path="/equipment/:equipmentId" element={<EquipmentDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={[LogisticsPermissions.CREATE]} />}>
                          <Route path="/logistics/requests/new" element={<RequestFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[LogisticsPermissions.DASHBOARD]} />}>
                          <Route path="/logistics/dashboard" element={<LogisticsDashboardPage />} />
                          <Route path="/logistics/alerts" element={<LogisticsAlertsPage />} />
                        </Route>
                        <Route element={<RequirePermission any={LOGISTICS_SECTION_ANY} />}>
                          <Route path="/logistics/requests" element={<RequestsListPage />} />
                          <Route path="/logistics/requests/:requestId" element={<RequestDetailPage />} />
                          <Route path="/logistics/plan" element={<LogisticsPlanPage />} />
                          <Route path="/logistics/incidents" element={<IncidentsListPage />} />
                          <Route path="/logistics/teams" element={<TeamsListPage />} />
                          <Route path="/logistics/teams/:teamId" element={<TeamDetailPage />} />
                          <Route path="/logistics/history" element={<LogisticsHistoryPage />} />
                        </Route>

                        <Route element={<RequirePermission any={[TmsPermissions.DASHBOARD]} />}>
                          <Route path="/tms/dashboard" element={<TmsDashboardPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[TmsPermissions.CREATE]} />}>
                          <Route path="/tms/requests/new" element={<TmsRequestFormPage />} />
                          <Route path="/tms/requests/:requestId/edit" element={<TmsRequestFormPage />} />
                          <Route path="/tms/shipments/new" element={<TmsShipmentFormPage />} />
                          <Route path="/tms/shipments/:shipmentId/edit" element={<TmsShipmentFormPage />} />
                          <Route path="/tms/trips/new" element={<TmsTripFormPage />} />
                          <Route path="/tms/trips/:tripId/edit" element={<TmsTripFormPage />} />
                          <Route path="/tms/groups/new" element={<TmsGroupFormPage />} />
                          <Route path="/tms/groups/:groupId/edit" element={<TmsGroupFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[TmsPermissions.FLEET_MANAGE]} />}>
                          <Route path="/tms/modes/new" element={<TmsModeFormPage />} />
                          <Route path="/tms/modes/:modeId/edit" element={<TmsModeFormPage />} />
                          <Route path="/tms/vehicles/new" element={<TmsVehicleFormPage />} />
                          <Route path="/tms/vehicles/:vehicleId/edit" element={<TmsVehicleFormPage />} />
                          <Route path="/tms/drivers/new" element={<TmsDriverFormPage />} />
                          <Route path="/tms/drivers/:driverId/edit" element={<TmsDriverFormPage />} />
                          <Route path="/tms/fuel/new" element={<TmsFuelFormPage />} />
                          <Route path="/tms/fuel/:recordId/edit" element={<TmsFuelFormPage />} />
                          <Route path="/tms/maintenance/orders/new" element={<TmsMaintenanceOrderFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={[TmsPermissions.INCIDENT]} />}>
                          <Route path="/tms/incidents/new" element={<TmsIncidentFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={TMS_SECTION_ANY} />}>
                          <Route path="/tms/locations" element={<TmsLocationsPage />} />
                          <Route path="/tms/vehicles" element={<TmsVehiclesPage />} />
                          <Route path="/tms/vehicles/:vehicleId" element={<TmsVehicleDetailPage />} />
                          <Route path="/tms/drivers" element={<TmsDriversPage />} />
                          <Route path="/tms/drivers/:driverId" element={<TmsDriverDetailPage />} />
                          <Route path="/tms/fuel" element={<TmsFuelPage />} />
                          <Route path="/tms/maintenance" element={<TmsMaintenancePage />} />
                          <Route path="/tms/maintenance/orders/:orderId" element={<TmsMaintenanceOrderDetailPage />} />
                          <Route path="/tms/loading" element={<TmsLoadingPage />} />
                          <Route path="/tms/loading/:planId" element={<TmsLoadingDetailPage />} />
                          <Route path="/tms/tracking" element={<TmsTrackingPage />} />
                          <Route path="/tms/driver-live" element={<TmsDriverLivePage />} />
                          <Route path="/tms/modes" element={<TmsModesPage />} />
                          <Route path="/tms/requests" element={<TmsRequestsListPage />} />
                          <Route path="/tms/requests/:requestId" element={<TmsRequestDetailPage />} />
                          <Route path="/tms/shipments" element={<TmsShipmentsListPage />} />
                          <Route path="/tms/shipments/:shipmentId" element={<TmsShipmentDetailPage />} />
                          <Route path="/tms/groups" element={<TmsGroupsPage />} />
                          <Route path="/tms/trips" element={<TmsTripsListPage />} />
                          <Route path="/tms/trips/:tripId" element={<TmsTripDetailPage />} />
                          <Route path="/tms/plan" element={<TmsPlanPage />} />
                          <Route path="/tms/reports" element={<TmsReportsPage />} />
                          <Route path="/tms/incidents" element={<TmsIncidentsPage />} />
                          <Route path="/tms/incidents/:incidentId" element={<TmsIncidentDetailPage />} />
                          <Route path="/tms/history" element={<TmsHistoryPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['EMPLOYEE_CREATE']} />}>
                          <Route path="/employees/new" element={<EmployeeFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['EMPLOYEE_UPDATE']} />}>
                          <Route path="/employees/:employeeId/edit" element={<EmployeeFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['EMPLOYEE_READ']} />}>
                          <Route path="/employees" element={<EmployeesListPage />} />
                          <Route path="/employees/:employeeId" element={<EmployeeDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['DOCUMENT_TYPE_CREATE']} />}>
                          <Route path="/document-types/new" element={<DocumentTypeFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['DOCUMENT_TYPE_UPDATE']} />}>
                          <Route
                            path="/document-types/:documentTypeId/edit"
                            element={<DocumentTypeFormPage />}
                          />
                        </Route>
                        <Route element={<RequirePermission any={['DOCUMENT_TYPE_READ']} />}>
                          <Route path="/document-types" element={<DocumentTypesListPage />} />
                          <Route
                            path="/document-types/:documentTypeId"
                            element={<DocumentTypeDetailPage />}
                          />
                        </Route>
                        <Route
                          element={
                            <RequirePermission
                              any={['EMPLOYEE_DOCUMENT_READ', 'EMPLOYEE_DOCUMENT_CREATE']}
                            />
                          }
                        >
                          <Route path="/documents" element={<DocumentsManagementPage />} />
                        </Route>

                        <Route
                          element={
                            <RequirePermission any={[AttestationPermissions.GENERATE]} />
                          }
                        >
                          <Route path="/attestations/new" element={<AttestationGeneratePage />} />
                        </Route>
                        <Route element={<RequirePermission any={ATTESTATION_SECTION_ANY} />}>
                          <Route path="/attestations" element={<AttestationsListPage />} />
                          <Route
                            path="/attestations/:attestationId"
                            element={<AttestationDetailPage />}
                          />
                        </Route>

                        <Route path="/attendance" element={<AttendanceHomeRedirect />} />
                        <Route element={<RequirePermission any={ATTENDANCE_MY_ANY} />}>
                          <Route path="/attendance/me" element={<MyAttendancePage />} />
                        </Route>
                        <Route element={<RequirePermission any={ATTENDANCE_RECORDS_ANY} />}>
                          <Route path="/attendance/records" element={<AttendanceListPage />} />
                        </Route>
                        <Route element={<RequirePermission any={ATTENDANCE_MANUAL_ANY} />}>
                          <Route path="/attendance/new" element={<AttendanceFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={ATTENDANCE_EDIT_ANY} />}>
                          <Route path="/attendance/:id/edit" element={<AttendanceFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={ATTENDANCE_DETAIL_ANY} />}>
                          <Route path="/attendance/:id" element={<AttendanceDetailPage />} />
                        </Route>
                        <Route element={<RequirePermission any={ATTENDANCE_SHIFTS_ANY} />}>
                          <Route path="/work-shifts" element={<WorkShiftsListPage />} />
                          <Route path="/work-shifts/new" element={<WorkShiftFormPage />} />
                          <Route path="/work-shifts/:id/edit" element={<WorkShiftFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={LEAVE_REQUEST_ANY} />}>
                          <Route path="/leaves/new" element={<LeaveRequestFormPage />} />
                        </Route>
                        <Route element={<RequirePermission any={LEAVE_LIST_ANY} />}>
                          <Route path="/leaves" element={<LeaveListPage />} />
                          <Route path="/leaves/:id" element={<LeaveDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['USER_CREATE']} />}>
                          <Route path="/users/new" element={<UserCreatePage />} />
                        </Route>
                        <Route element={<RequirePermission any={['USER_UPDATE']} />}>
                          <Route path="/users/:userId/edit" element={<UserEditPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['USER_READ']} />}>
                          <Route path="/users" element={<UsersListPage />} />
                          <Route path="/users/:userId" element={<UserDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['ROLE_CREATE']} />}>
                          <Route path="/roles/new" element={<RoleCreatePage />} />
                        </Route>
                        <Route element={<RequirePermission any={['ROLE_UPDATE']} />}>
                          <Route path="/roles/:roleId/edit" element={<RoleEditPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['ROLE_READ']} />}>
                          <Route path="/roles" element={<RolesListPage />} />
                          <Route path="/roles/:roleId" element={<RoleDetailPage />} />
                        </Route>

                        <Route element={<RequirePermission any={['PERMISSION_READ']} />}>
                          <Route path="/permissions" element={<PermissionsPage />} />
                        </Route>
                        <Route element={<RequirePermission any={['AUDIT_READ']} />}>
                          <Route path="/audit" element={<AuditPage />} />
                          <Route path="/audit/:id" element={<AuditDetailPage />} />
                        </Route>

                        <Route path="*" element={<Navigate to="/dashboard" replace />} />
                      </Route>
                    </Route>
                  </Routes>
                </AuthBootGate>
              </AuthProvider>
            </PermissionProvider>
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
