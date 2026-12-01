package com.company.application.authorization;

/**
 * Executable permission codes. Runtime checks must use these constants (or DB rows synced from them).
 * Administrators cannot invent codes unknown to the catalog.
 */
public final class Permissions {

    public static final String USER_CREATE = "USER_CREATE";
    public static final String USER_READ = "USER_READ";
    public static final String USER_UPDATE = "USER_UPDATE";
    public static final String USER_DELETE = "USER_DELETE";
    public static final String USER_RESTORE = "USER_RESTORE";
    public static final String USER_ACTIVATE = "USER_ACTIVATE";
    public static final String USER_SUSPEND = "USER_SUSPEND";
    public static final String USER_ASSIGN_ROLE = "USER_ASSIGN_ROLE";
    public static final String USER_INVITE = "USER_INVITE";
    public static final String USER_REVOKE_TOKENS = "USER_REVOKE_TOKENS";
    public static final String USER_RESET_PASSWORD = "USER_RESET_PASSWORD";

    public static final String PROFILE_READ = "PROFILE_READ";
    public static final String PROFILE_UPDATE = "PROFILE_UPDATE";
    public static final String PROFILE_ADMIN_UPDATE = "PROFILE_ADMIN_UPDATE";

    public static final String ROLE_CREATE = "ROLE_CREATE";
    public static final String ROLE_READ = "ROLE_READ";
    public static final String ROLE_UPDATE = "ROLE_UPDATE";
    public static final String ROLE_DELETE = "ROLE_DELETE";
    public static final String ROLE_ASSIGN_PERMISSION = "ROLE_ASSIGN_PERMISSION";

    public static final String PERMISSION_READ = "PERMISSION_READ";
    public static final String PERMISSION_MANAGE = "PERMISSION_MANAGE";

    public static final String MFA_MANAGE = "MFA_MANAGE";
    public static final String MFA_ADMIN_RESET = "MFA_ADMIN_RESET";

    public static final String AUDIT_READ = "AUDIT_READ";
    public static final String SECURITY_MANAGE = "SECURITY_MANAGE";
    public static final String ADMIN_DASHBOARD_ACCESS = "ADMIN_DASHBOARD_ACCESS";

    public static final String ORG_READ = "ORG_READ";
    public static final String ORG_UPDATE = "ORG_UPDATE";

    public static final String WAREHOUSE_CREATE = "WAREHOUSE_CREATE";
    public static final String WAREHOUSE_READ = "WAREHOUSE_READ";
    public static final String WAREHOUSE_UPDATE = "WAREHOUSE_UPDATE";
    public static final String WAREHOUSE_DELETE = "WAREHOUSE_DELETE";

    public static final String DEPARTMENT_CREATE = "DEPARTMENT_CREATE";
    public static final String DEPARTMENT_READ = "DEPARTMENT_READ";
    public static final String DEPARTMENT_UPDATE = "DEPARTMENT_UPDATE";
    public static final String DEPARTMENT_DELETE = "DEPARTMENT_DELETE";

    public static final String POSITION_CREATE = "POSITION_CREATE";
    public static final String POSITION_READ = "POSITION_READ";
    public static final String POSITION_UPDATE = "POSITION_UPDATE";
    public static final String POSITION_DELETE = "POSITION_DELETE";

    public static final String EMPLOYEE_CREATE = "EMPLOYEE_CREATE";
    public static final String EMPLOYEE_READ = "EMPLOYEE_READ";
    public static final String EMPLOYEE_UPDATE = "EMPLOYEE_UPDATE";
    public static final String EMPLOYEE_DELETE = "EMPLOYEE_DELETE";
    public static final String EMPLOYEE_PROVISION_USER = "EMPLOYEE_PROVISION_USER";

    public static final String DOCUMENT_TYPE_CREATE = "DOCUMENT_TYPE_CREATE";
    public static final String DOCUMENT_TYPE_READ = "DOCUMENT_TYPE_READ";
    public static final String DOCUMENT_TYPE_UPDATE = "DOCUMENT_TYPE_UPDATE";
    public static final String DOCUMENT_TYPE_DELETE = "DOCUMENT_TYPE_DELETE";

    public static final String EMPLOYEE_DOCUMENT_READ = "EMPLOYEE_DOCUMENT_READ";
    public static final String EMPLOYEE_DOCUMENT_CREATE = "EMPLOYEE_DOCUMENT_CREATE";
    public static final String EMPLOYEE_DOCUMENT_UPDATE = "EMPLOYEE_DOCUMENT_UPDATE";
    public static final String EMPLOYEE_DOCUMENT_DELETE = "EMPLOYEE_DOCUMENT_DELETE";

    public static final String ATTENDANCE_READ = "ATTENDANCE_READ";
    public static final String ATTENDANCE_READ_OWN = "ATTENDANCE_READ_OWN";
    public static final String ATTENDANCE_CHECK_IN = "ATTENDANCE_CHECK_IN";
    public static final String ATTENDANCE_CHECK_OUT = "ATTENDANCE_CHECK_OUT";
    public static final String ATTENDANCE_CREATE = "ATTENDANCE_CREATE";
    public static final String ATTENDANCE_UPDATE = "ATTENDANCE_UPDATE";
    public static final String ATTENDANCE_DELETE = "ATTENDANCE_DELETE";
    public static final String ATTENDANCE_REQUEST_CORRECTION = "ATTENDANCE_REQUEST_CORRECTION";
    public static final String ATTENDANCE_CORRECT = "ATTENDANCE_CORRECT";
    public static final String ATTENDANCE_VALIDATE = "ATTENDANCE_VALIDATE";
    public static final String ATTENDANCE_READ_EXCEPTIONS = "ATTENDANCE_READ_EXCEPTIONS";
    public static final String ATTENDANCE_MANAGE_SHIFTS = "ATTENDANCE_MANAGE_SHIFTS";
    public static final String ATTENDANCE_EXPORT = "ATTENDANCE_EXPORT";
    public static final String ATTENDANCE_CLOSE_PERIOD = "ATTENDANCE_CLOSE_PERIOD";
    public static final String ATTENDANCE_REOPEN_PERIOD = "ATTENDANCE_REOPEN_PERIOD";

    public static final String LEAVE_READ = "LEAVE_READ";
    public static final String LEAVE_READ_OWN = "LEAVE_READ_OWN";
    public static final String LEAVE_REQUEST = "LEAVE_REQUEST";
    public static final String LEAVE_APPROVE = "LEAVE_APPROVE";

    public static final String ATTESTATION_READ = "ATTESTATION_READ";
    public static final String ATTESTATION_GENERATE = "ATTESTATION_GENERATE";

    public static final String PRODUCT_CREATE = "PRODUCT_CREATE";
    public static final String PRODUCT_READ = "PRODUCT_READ";
    public static final String PRODUCT_UPDATE = "PRODUCT_UPDATE";
    public static final String PRODUCT_DELETE = "PRODUCT_DELETE";
    public static final String PRODUCT_CATEGORY_MANAGE = "PRODUCT_CATEGORY_MANAGE";

    public static final String LOCATION_READ = "LOCATION_READ";
    public static final String LOCATION_MANAGE = "LOCATION_MANAGE";

    public static final String STOCK_READ = "STOCK_READ";
    public static final String STOCK_ADJUST = "STOCK_ADJUST";
    public static final String STOCK_MOVE = "STOCK_MOVE";
    public static final String STOCK_RESERVE = "STOCK_RESERVE";
    public static final String STOCK_ALERT_READ = "STOCK_ALERT_READ";

    public static final String RECEPTION_READ = "RECEPTION_READ";
    public static final String RECEPTION_CREATE = "RECEPTION_CREATE";
    public static final String RECEPTION_VALIDATE = "RECEPTION_VALIDATE";
    public static final String RECEPTION_APPROVE = "RECEPTION_APPROVE";
    public static final String RECEPTION_POST = "RECEPTION_POST";
    public static final String RECEPTION_CANCEL = "RECEPTION_CANCEL";

    public static final String WH_MOVE_READ = "WH_MOVE_READ";
    public static final String WH_MOVE_CREATE = "WH_MOVE_CREATE";
    public static final String WH_MOVE_VALIDATE = "WH_MOVE_VALIDATE";
    public static final String WH_MOVE_APPROVE = "WH_MOVE_APPROVE";
    public static final String WH_MOVE_POST = "WH_MOVE_POST";
    public static final String WH_MOVE_CANCEL = "WH_MOVE_CANCEL";

    public static final String COUNT_READ = "COUNT_READ";
    public static final String COUNT_CREATE = "COUNT_CREATE";
    public static final String COUNT_VALIDATE = "COUNT_VALIDATE";
    public static final String COUNT_APPROVE = "COUNT_APPROVE";
    public static final String COUNT_POST = "COUNT_POST";
    public static final String COUNT_CANCEL = "COUNT_CANCEL";

    public static final String TASK_READ = "TASK_READ";
    public static final String TASK_CREATE = "TASK_CREATE";
    public static final String TASK_ASSIGN = "TASK_ASSIGN";
    public static final String TASK_EXECUTE = "TASK_EXECUTE";
    public static final String TASK_CANCEL = "TASK_CANCEL";
    public static final String TASK_DASHBOARD = "TASK_DASHBOARD";

    public static final String EQUIPMENT_READ = "EQUIPMENT_READ";
    public static final String EQUIPMENT_CREATE = "EQUIPMENT_CREATE";
    public static final String EQUIPMENT_UPDATE = "EQUIPMENT_UPDATE";
    public static final String EQUIPMENT_DELETE = "EQUIPMENT_DELETE";
    public static final String EQUIPMENT_MAINTAIN = "EQUIPMENT_MAINTAIN";

    public static final String LOGISTICS_READ = "LOGISTICS_READ";
    public static final String LOGISTICS_CREATE = "LOGISTICS_CREATE";
    public static final String LOGISTICS_VALIDATE = "LOGISTICS_VALIDATE";
    public static final String LOGISTICS_APPROVE = "LOGISTICS_APPROVE";
    public static final String LOGISTICS_ASSIGN = "LOGISTICS_ASSIGN";
    public static final String LOGISTICS_CANCEL = "LOGISTICS_CANCEL";
    public static final String LOGISTICS_INCIDENT = "LOGISTICS_INCIDENT";
    public static final String LOGISTICS_DASHBOARD = "LOGISTICS_DASHBOARD";
    public static final String LOGISTICS_TEAM_MANAGE = "LOGISTICS_TEAM_MANAGE";

    public static final String TMS_READ = "TMS_READ";
    public static final String TMS_CREATE = "TMS_CREATE";
    public static final String TMS_DISPATCH = "TMS_DISPATCH";
    public static final String TMS_ASSIGN = "TMS_ASSIGN";
    public static final String TMS_CANCEL = "TMS_CANCEL";
    public static final String TMS_INCIDENT = "TMS_INCIDENT";
    public static final String TMS_DASHBOARD = "TMS_DASHBOARD";
    public static final String TMS_FLEET_MANAGE = "TMS_FLEET_MANAGE";

    public static final String LOGISTICS_DOC_READ = "LOGISTICS_DOC_READ";
    public static final String LOGISTICS_DOC_GENERATE = "LOGISTICS_DOC_GENERATE";
    public static final String LOGISTICS_DOC_VALIDATE = "LOGISTICS_DOC_VALIDATE";
    public static final String LOGISTICS_DOC_ARCHIVE = "LOGISTICS_DOC_ARCHIVE";
    public static final String LOGISTICS_DOC_MANAGE = "LOGISTICS_DOC_MANAGE";

    private Permissions() {
    }
}
