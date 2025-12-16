package lk.nibm.kd.hdse252.backend.config;

import jakarta.annotation.PostConstruct;
import lk.nibm.kd.hdse252.backend.entity.RolePermission;
import lk.nibm.kd.hdse252.backend.entity.UserAccount;
import lk.nibm.kd.hdse252.backend.repository.RolePermissionRepository;
import lk.nibm.kd.hdse252.backend.repository.UserAccountRepository;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer {

    private final UserAccountRepository userAccountRepository;
    private final RolePermissionRepository rolePermissionRepository;

    public DataInitializer(UserAccountRepository userAccountRepository,
                           RolePermissionRepository rolePermissionRepository) {
        this.userAccountRepository = userAccountRepository;
        this.rolePermissionRepository = rolePermissionRepository;
    }

    @PostConstruct
    public void seedDefaults() {
        seedAdminUser();
        seedRolePermissions();
    }

    private void seedAdminUser() {
        if (userAccountRepository.count() == 0) {
            UserAccount admin = new UserAccount();
            admin.setName("Administrator");
            admin.setEmail("admin@woodcarving.local");
            admin.setUsername("admin");
            admin.setPassword("admin123");
            admin.setRole("Admin");
            admin.setStatus("Active");
            userAccountRepository.save(admin);
        }
    }

    private void seedRolePermissions() {
        if (rolePermissionRepository.findByRole("Admin").isEmpty()) {
            RolePermission admin = new RolePermission();
            admin.setRole("Admin");
            admin.setPermissionsJson("""
                    {
                      "User Management": [true, true, true, true],
                      "Permission Management": [true, true, true],
                      "Supplier Management": [true, true, true, true],
                      "Customer Management": [true, true, true, true],
                      "Sales Assistant Management": [true, true, true, true],
                      "Guide Management": [true, true, true, true],
                      "Item Management": [true, true, true, true],
                      "Purchase Order": [true, true, true, true, true],
                      "GRN": [true, true, true, true],
                      "Sales Order": [true, true, true, true, true],
                      "Invoice": [true, true, true, true],
                      "Returns & Adjustments": [true, true, true, true, true],
                      "Reports": [true, true, true, true]
                    }
                    """);
            rolePermissionRepository.save(admin);
        }

        if (rolePermissionRepository.findByRole("Manager").isEmpty()) {
            RolePermission manager = new RolePermission();
            manager.setRole("Manager");
            manager.setPermissionsJson("""
                    {
                      "User Management": [true, false, true, false],
                      "Permission Management": [true, false, false],
                      "Supplier Management": [true, true, true, false],
                      "Customer Management": [true, true, true, false],
                      "Sales Assistant Management": [true, true, true, false],
                      "Guide Management": [true, true, true, false],
                      "Item Management": [true, true, true, false],
                      "Purchase Order": [true, true, true, false, true],
                      "GRN": [true, true, true, false],
                      "Sales Order": [true, true, true, false, true],
                      "Invoice": [true, true, true, false],
                      "Returns & Adjustments": [true, true, false, true, true],
                      "Reports": [true, true, true, true]
                    }
                    """);
            rolePermissionRepository.save(manager);
        }

        if (rolePermissionRepository.findByRole("Staff").isEmpty()) {
            RolePermission staff = new RolePermission();
            staff.setRole("Staff");
            staff.setPermissionsJson("""
                    {
                      "User Management": [true, false, false, false],
                      "Permission Management": [true, false, false],
                      "Supplier Management": [true, false, false, false],
                      "Customer Management": [true, false, false, false],
                      "Sales Assistant Management": [true, false, false, false],
                      "Guide Management": [true, false, false, false],
                      "Item Management": [true, false, false, false],
                      "Purchase Order": [true, false, false, false, false],
                      "GRN": [true, false, false, false],
                      "Sales Order": [true, false, false, false, false],
                      "Invoice": [true, false, false, false],
                      "Returns & Adjustments": [true, false, false, false, false],
                      "Reports": [true, false, false, false]
                    }
                    """);
            rolePermissionRepository.save(staff);
        }
    }
}

