package com.company.application.attendance;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import com.company.application.authorization.Permissions;
import com.company.application.authorization.RoleAssignmentService;
import com.company.application.authorization.RoleManagementService;
import com.company.application.hr.ContractType;
import com.company.application.hr.CreateEmployeeCommand;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeService;
import com.company.application.hr.EmploymentStatus;
import com.company.application.hr.Gender;
import com.company.application.support.AbstractPostgresIntegrationTest;
import com.company.application.support.CsrfRequestSupport;
import com.company.application.support.CsrfRequestSupport.CsrfSession;
import com.company.application.user.CreateUserCommand;
import com.company.application.user.User;
import com.company.application.user.UserAccountService;
import com.company.application.warehouse.CreateDepartmentCommand;
import com.company.application.warehouse.CreatePositionCommand;
import com.company.application.warehouse.CreateWarehouseCommand;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentFunctionType;
import com.company.application.warehouse.DepartmentService;
import com.company.application.warehouse.DepartmentStatus;
import com.company.application.warehouse.JobFamily;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.PositionService;
import com.company.application.warehouse.PositionStatus;
import com.company.application.warehouse.SeniorityLevel;
import com.company.application.warehouse.ShiftPattern;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseService;
import com.company.application.warehouse.WarehouseStatus;

import static com.company.application.support.CsrfRequestSupport.withCsrf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AttendanceIntegrationTest extends AbstractPostgresIntegrationTest {

    private static final String PASSWORD = "CorrectHorseBattery1!";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private UserAccountService userAccountService;
    @Autowired
    private RoleAssignmentService roleAssignmentService;
    @Autowired
    private RoleManagementService roleManagementService;
    @Autowired
    private EmployeeService employeeService;
    @Autowired
    private WarehouseService warehouseService;
    @Autowired
    private DepartmentService departmentService;
    @Autowired
    private PositionService positionService;
    @Autowired
    private ObjectMapper objectMapper;

    private UUID adminUserId;
    private Warehouse warehouse;
    private Department department;
    private Position position;

    @BeforeEach
    void setUp() {
        User admin = userAccountService.createPendingUser(new CreateUserCommand(
                "att-admin-" + System.nanoTime() + "@example.com",
                "Att", "Admin", null, null, null
        ));
        userAccountService.activate(admin.getId());
        userAccountService.setPassword(admin.getId(), PASSWORD);
        roleAssignmentService.assignSuperAdmin(admin.getId());
        adminUserId = admin.getId();

        warehouse = warehouseService.create(new CreateWarehouseCommand(
                "WH-ATT-" + System.nanoTime() % 100000,
                "Attendance WH",
                WarehouseStatus.ACTIVE,
                null, null, null, null, null, null,
                null, null, "UTC", null, null, null, null, null, null, null, null
        ));
        String suffix = String.valueOf(System.nanoTime() % 1_000_000);
        department = departmentService.create(warehouse.getId(), new CreateDepartmentCommand(
                "DEP-ATT-" + suffix,
                "Attendance Dept",
                DepartmentStatus.ACTIVE,
                DepartmentFunctionType.ADMIN,
                null, null, null, null, null
        ));
        position = positionService.create(department.getId(), new CreatePositionCommand(
                "POS-ATT-" + suffix,
                "Attendance Position",
                PositionStatus.ACTIVE,
                JobFamily.OPERATIONS,
                SeniorityLevel.JUNIOR,
                false, false, false, 1, ShiftPattern.DAY, null
        ));
    }

    @Test
    void checkInWithoutPermissionIsForbidden() throws Exception {
        Fixture f = createLinkedEmployeeWithPermissions("noperm");
        MvcResult login = login(f.email());
        CsrfSession csrf = CsrfRequestSupport.fetchCsrf(mockMvc);
        mockMvc.perform(withCsrf(post("/api/v1/attendance/me/check-in"), csrf)
                        .cookie(login.getResponse().getCookies()))
                .andExpect(status().isForbidden());
    }

    @Test
    void checkInSuccess() throws Exception {
        Fixture f = createLinkedEmployeeWithPermissions(
                "checkin",
                Permissions.ATTENDANCE_CHECK_IN,
                Permissions.ATTENDANCE_READ_OWN
        );
        MvcResult login = login(f.email());

        CsrfSession csrf = CsrfRequestSupport.fetchCsrf(mockMvc);
        mockMvc.perform(withCsrf(post("/api/v1/attendance/me/check-in"), csrf)
                        .cookie(login.getResponse().getCookies()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.employeeId").value(f.employeeId().toString()))
                .andExpect(jsonPath("$.checkInAt").isNotEmpty());
    }

    @Test
    void duplicateCheckInFails() throws Exception {
        Fixture f = createLinkedEmployeeWithPermissions(
                "dup",
                Permissions.ATTENDANCE_CHECK_IN,
                Permissions.ATTENDANCE_READ_OWN
        );
        MvcResult login = login(f.email());

        CsrfSession csrf = CsrfRequestSupport.fetchCsrf(mockMvc);
        mockMvc.perform(withCsrf(post("/api/v1/attendance/me/check-in"), csrf)
                        .cookie(login.getResponse().getCookies()))
                .andExpect(status().isCreated());

        csrf = CsrfRequestSupport.fetchCsrf(mockMvc);
        mockMvc.perform(withCsrf(post("/api/v1/attendance/me/check-in"), csrf)
                        .cookie(login.getResponse().getCookies()))
                .andExpect(status().isConflict());
    }

    @Test
    void meEndpointsOnlyAffectOwnEmployee() throws Exception {
        Fixture a = createLinkedEmployeeWithPermissions(
                "own-a",
                Permissions.ATTENDANCE_CHECK_IN,
                Permissions.ATTENDANCE_READ_OWN
        );
        Fixture b = createLinkedEmployeeWithPermissions(
                "own-b",
                Permissions.ATTENDANCE_CHECK_IN,
                Permissions.ATTENDANCE_READ_OWN
        );

        MvcResult loginA = login(a.email());
        CsrfSession csrf = CsrfRequestSupport.fetchCsrf(mockMvc);
        mockMvc.perform(withCsrf(post("/api/v1/attendance/me/check-in"), csrf)
                        .cookie(loginA.getResponse().getCookies()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.employeeId").value(a.employeeId().toString()));

        MvcResult loginB = login(b.email());
        mockMvc.perform(get("/api/v1/attendance/me/today")
                        .cookie(loginB.getResponse().getCookies()))
                .andExpect(status().isOk())
                .andExpect(content().string(""));
    }

    @Test
    void readOwnIsolationAcrossUsers() throws Exception {
        Fixture a = createLinkedEmployeeWithPermissions(
                "iso-a",
                Permissions.ATTENDANCE_CHECK_IN,
                Permissions.ATTENDANCE_READ_OWN
        );
        Fixture b = createLinkedEmployeeWithPermissions(
                "iso-b",
                Permissions.ATTENDANCE_CHECK_IN,
                Permissions.ATTENDANCE_READ_OWN
        );

        MvcResult loginA = login(a.email());
        CsrfSession csrf = CsrfRequestSupport.fetchCsrf(mockMvc);
        MvcResult checkIn = mockMvc.perform(withCsrf(post("/api/v1/attendance/me/check-in"), csrf)
                        .cookie(loginA.getResponse().getCookies()))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode body = objectMapper.readTree(checkIn.getResponse().getContentAsString());
        String attendanceId = body.get("id").asText();
        assertThat(attendanceId).isNotBlank();

        MvcResult loginB = login(b.email());
        mockMvc.perform(get("/api/v1/attendance/" + attendanceId)
                        .cookie(loginB.getResponse().getCookies()))
                .andExpect(status().isForbidden());
    }

    private Fixture createLinkedEmployeeWithPermissions(String prefix, String... permissionCodes) {
        String email = prefix + "-" + System.nanoTime() + "@example.com";
        User user = userAccountService.createPendingUser(new CreateUserCommand(
                email, "Att", prefix, null, null, null
        ));
        userAccountService.activate(user.getId());
        userAccountService.setPassword(user.getId(), PASSWORD);

        String roleCode = "ATT_" + prefix.toUpperCase() + "_" + System.nanoTime();
        roleManagementService.createRole(adminUserId, roleCode, roleCode, null);
        for (String code : permissionCodes) {
            roleManagementService.attachPermission(adminUserId, roleCode, code);
        }
        roleAssignmentService.assignRole(user.getId(), roleCode);

        Employee employee = employeeService.create(new CreateEmployeeCommand(
                null,
                "First",
                prefix,
                null,
                "emp-" + prefix + "-" + System.nanoTime() + "@example.com",
                null, null, null, null,
                Gender.UNSPECIFIED,
                null, null, null, null, null, null, null, null,
                null, null,
                ContractType.PERMANENT,
                EmploymentStatus.ACTIVE,
                warehouse.getId(),
                department.getId(),
                position.getId(),
                null,
                ShiftPattern.DAY,
                null,
                null
        ));
        employeeService.linkUser(employee.getId(), user.getId());
        return new Fixture(email, user.getId(), employee.getId());
    }

    private MvcResult login(String email) throws Exception {
        CsrfSession csrf = CsrfRequestSupport.fetchCsrf(mockMvc);
        return mockMvc.perform(withCsrf(post("/api/v1/auth/login"), csrf)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, PASSWORD)))
                .andExpect(status().isNoContent())
                .andReturn();
    }

    private record Fixture(String email, UUID userId, UUID employeeId) {
    }
}
