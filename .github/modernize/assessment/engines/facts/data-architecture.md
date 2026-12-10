# Data Architecture & Persistence Layer

The backend currently uses PostgreSQL with TypeORM and contains six domain tables plus a token-revocation table. TypeORM migrations create and seed the schema; schema synchronization is disabled.

## Database Configuration

| Service/Module | DB Type | Profile | Driver | Connection | Migration Tool |
|---|---|---|---|---|---|
| NestJS runtime | PostgreSQL | Local/default and environment-configured | `pg` | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`; runtime defaults are localhost, 5432, postgres, empty password, and pb-sol-api | TypeORM migrations |
| TypeORM CLI | PostgreSQL | Local/default and environment-configured | `pg` | Loads `.env`; `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` must be set; `DB_PORT` defaults to 5432 | TypeORM migrations |

`@nestjs/typeorm` connects NestJS modules to TypeORM. `typeorm` maps entities, runs queries, and manages migrations. `pg` is the PostgreSQL driver. `@nestjs/config` loads runtime configuration; `dotenv` loads `.env` for the migration CLI. `reflect-metadata` supports TypeORM's decorators. No explicit connection-pool settings or alternate database profiles are configured.

The NestJS runtime sets `synchronize` to `false`; migrations, not automatic ORM schema updates, are the source of schema changes. The CLI migration list is `src/migrations/*.ts`. TypeORM records applied migrations in its own migration-history table; that table is not an application entity.

## Data Ownership per Service

| Service/Module | Tables Owned | ORM Framework | Caching | Notes |
|---|---|---|---|---|
| Auth | `revoked_tokens` | TypeORM | None | Persists revoked JWT IDs until their expiry; no raw JWT is stored |
| User | `user`, user side of `user_roles_role` | TypeORM | None | Stores account identity and password hash |
| Role | `role`, role side of `user_roles_role` | TypeORM | None | Stores authorization role names |
| Department | `departments` | TypeORM | None | Stores the department directory |
| Doctor | `doctors` | TypeORM | None | Stores bookable doctor directory entries and their department FK |
| Appointment | `appointments` | TypeORM | None | Stores each booking and links it to the patient account and doctor |

## Entity Model

<!-- mermaid-checked: every attribute is `<type> <name> [<key>] ["<description>"]` with at most one of PK/FK/UK, no \n in descriptions, no {} in descriptions, every relationship label is double-quoted -->
```mermaid
erDiagram
    User }o--o{ Role : "assigned through user_roles_role"
    Department ||--o{ Doctor : "has"
    User ||--o{ Appointment : "books"
    Doctor ||--o{ Appointment : "receives"
    RevokedToken {
        string jti PK
        datetime expiresAt
    }
    User {
        int id PK
        string username
        string useremail UK
        string userpassword
    }
    Role {
        int id PK
        string name UK
    }
    Department {
        int id PK
        string departmentName UK
        string description
        boolean isActive
    }
    Doctor {
        int id PK
        string name UK
        string specialization
        int departmentId FK
        boolean isActive
    }
    Appointment {
        int id PK
        int patientId FK
        int doctorId FK
        date appointmentDate
        time appointmentTime
        string reason
        string status
    }
```

### Application tables and purpose

| Table | Entity or source | Important columns | Purpose |
|---|---|---|---|
| `user` | `src/user/entity/user.entity.ts` | `id`, `username`, `useremail`, `userpassword` | One account per user. `userpassword` stores a bcrypt hash, not the original password. |
| `role` | `src/role/entity/role.entity.ts` | `id`, `name` | Central list of role values. The migration seeds `ADMIN`, `DOCTOR`, and `PATIENT`; the role name is unique. |
| `user_roles_role` | Generated from `@JoinTable` in `src/user/entity/user.entity.ts` | `userId`, `roleId` | TypeORM many-to-many junction table. The two columns form a composite primary key and each is a foreign key. It prevents duplicate assignment of the same role to one user. |
| `departments` | `src/department/entity/department.entity.ts` | `id`, `department_name`, `description`, `is_active` | Department directory. The department name is unique. |
| `doctors` | `src/doctor/entity/doctor.entity.ts` | `id`, `doctor_name`, `specialization`, `department_id`, `is_active` | Bookable doctor directory. `department_id` references `departments.id`; doctor names are unique and the FK is indexed. |
| `appointments` | `src/appointment/entity/appointment.entity.ts` | `id`, `patient_id`, `doctor_id`, `appointment_date`, `appointment_time`, `reason`, `status`, timestamps | One persisted booking. Patient and doctor IDs are foreign keys; a unique doctor/date/time index prevents the same doctor slot being booked twice. Department is derived through the selected doctor. |
| `revoked_tokens` | `src/auth/entity/revoked-token.entity.ts` | `jti`, `expires_at` | Stores the UUID ID and expiration of each logged-out access token so guards reject it before expiry. |

**Current total:** six domain tables plus one security table. The migration-history table maintained by TypeORM is an additional infrastructure table, not an application table. There is no separate `patient` table: a patient is a `user` assigned the `PATIENT` role.

### Why these relationships exist

- **User to Role: many-to-many.** One user may have more than one role, and one role can be assigned to many users. `user_roles_role` represents each assignment as a row instead of storing a list of role names in a user column. Its composite key prevents duplicate assignments; foreign keys prevent assignments to missing users or roles. Cascading deletes remove assignment rows when a user or role is deleted.
- **Department to Doctor: one-to-many.** A department can list many doctors, while each doctor belongs to one department. The doctor row stores a foreign key instead of repeating department information. `ON DELETE RESTRICT` prevents deleting a department that still has doctors; `is_active` can be used to deactivate it instead.
- **User to Appointment: one-to-many.** A patient account can book multiple appointments; each appointment belongs to exactly one user. The patient ID comes from the authenticated JWT, not from a browser-submitted patient ID.
- **Doctor to Appointment: one-to-many.** A doctor can receive multiple appointments; each appointment selects one doctor. The department is obtained from the doctor relationship rather than storing a duplicate department ID in every appointment.

The `User` entity owns the many-to-many mapping with `@JoinTable({ name: 'user_roles_role' })`; `Role` is the inverse side. `Doctor` owns the department FK through `@ManyToOne` and `@JoinColumn`; `Department` exposes the inverse `@OneToMany` collection.

**Scope note:** seeded doctors are directory entries and are not linked to doctor login accounts yet. Appointments are now persisted, but no separate patient profile table exists; patient identity comes from `user` plus the `PATIENT` role.

## Key Repository Methods

| Service | Repository | Notable Methods | Purpose |
|---|---|---|---|
| Auth | TypeORM `Repository<RevokedToken>` injected in `src/auth/auth.service.ts` | `logout(jti, expiresAtSeconds)`, `isTokenRevoked(jti)` | Records the current token ID on logout and checks it during JWT validation |
| User | TypeORM `Repository<User>` injected in `src/user/user.service.ts` | `findByEmail(email)` | Finds a user and loads the user's related roles for authentication |
| Role | TypeORM `Repository<Role>` injected in `src/role/role.service.ts` | `findByName(name)`, `findAll()` | Resolves a seeded role by name and lists roles |
| Department | TypeORM `Repository<Department>` injected in `src/department/department.service.ts` | `findActive()` | Lists active departments in name order |
| Doctor | TypeORM `Repository<Doctor>` injected in `src/doctor/doctor.service.ts` | `findActive(departmentId?)` | Lists active doctors with their active department; optionally filters by department |
| Appointment | TypeORM `Repository<Appointment>` injected in `src/appointment/appointment.service.ts` | `create(patientId, dto)`, `findMine(patientId)`, `findAll(filters)` | Creates a booking using the authenticated patient ID, retrieves that patient's bookings, or applies admin dashboard filters |

These are TypeORM repositories injected through `@nestjs/typeorm`; the code does not define separate repository interfaces.

## Caching Strategy

No application cache, cache provider, or cache TTL is configured. Reads go to PostgreSQL through TypeORM repositories.

## Data Ownership Boundaries

All current modules use one PostgreSQL database. The Auth, User, Role, Department, Doctor, and Appointment modules own their respective tables while TypeORM enforces the declared foreign keys. There is no separate service database, cross-service HTTP data access, or CQRS read store in the current implementation. Dashboard APIs and all three dashboard views are ADMIN-only; patients can create and retrieve only their own appointments through patient-authorized APIs.

### Data Classification & Sensitivity

| Entity | Sensitive Fields | Classification | Controls in Place |
|---|---|---|---|
| User | `username`, `useremail` | PII | The user service hashes passwords with `bcryptjs`; no field-level encryption or masking is configured. |
| User | `userpassword` | Credential | Stored as a bcrypt hash by the user service; do not return it from APIs. Database encryption-at-rest is not configured in this code. |
| Role | None | None | Role labels only |
| Department | None | None | Public directory data |
| Doctor | `name` | PII | Public directory display data; no field-level encryption or masking is configured. |
| Appointment | `appointmentDate`, `appointmentTime`, `reason`, patient and doctor links | PHI context | No field-level encryption or masking is configured; dashboard reads are protected by ADMIN authorization. |
| RevokedToken | `jti` | Security identifier | A UUID token ID is stored, not the raw JWT; expired records are cleaned during later logout requests. |

No PCI fields are present in the current entity model. Appointment reason and patient-provider association can reveal health information and should be treated as sensitive.

## Role seed and migrations

The role rows are required before code can resolve a role such as `PATIENT` during registration. The role schema-and-seed migration creates the `role`, `user`, and `user_roles_role` tables when they are missing, then inserts `ADMIN`, `DOCTOR`, and `PATIENT`. `ON CONFLICT` makes the role insert safe to repeat when those names already exist. Public registration ignores any submitted role and assigns `PATIENT` on the server.

The catalog migration creates `departments` and `doctors` and inserts the five departments and five booking-page doctors. The appointments migration creates the appointment table and its patient/doctor foreign keys and indexes. The revoked-token migration creates a table used by JWT logout and authorization.

A **migration** is a versioned database change stored as code. Here, each TypeORM migration implements `up` to apply a schema/data change and `down` to reverse it. Migrations provide an ordered history so a developer, test environment, or deployment can apply the same changes without relying on `synchronize`. TypeORM tracks which migration classes ran in its migration-history table and runs only pending migrations.

Current migrations, in timestamp order:

1. `src/migrations/1796919970000-seed-departments-and-doctors.ts` - creates and seeds the department and doctor directory.
2. `src/migrations/1796921500000-create-user-role-schema-and-seed-roles.ts` - creates the user-role schema and seeds the three roles.
3. `src/migrations/1796925000000-create-appointments-table.ts` - creates appointment storage and prevents duplicate doctor time slots.
4. `src/migrations/1796940000000-create-revoked-tokens-table.ts` - stores revoked JWT IDs and token expirations.

The user-role migration uses `CREATE TABLE IF NOT EXISTS` so it can also work with databases where the earlier user/role schema migration was already applied. Its `down` drops the user-role tables; do not revert it on a database containing accounts you need to keep.

## PostgreSQL setup and connection

1. Install PostgreSQL and make sure its database service is running. Create the local database in pgAdmin or `psql`:

   ```sql
   CREATE DATABASE "pb-sol-api";
   ```

2. In the API repository root, create or update `.env` with local connection settings. Do not commit the real password:

   ```dotenv
   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=postgres
   DB_PASSWORD=replace-with-your-local-password
   DB_NAME=pb-sol-api
   JWT_SECRET=replace-with-a-long-random-secret
   ```

3. Install API dependencies if this is a fresh checkout:

   ```powershell
   npm install
   ```

4. Apply all pending schema and seed migrations:

   ```powershell
   npm run migration:run
   ```

5. Start the NestJS API:

   ```powershell
   npm run start:dev
   ```

6. Verify in pgAdmin or `psql` that `user`, `role`, `user_roles_role`, `departments`, `doctors`, and `appointments` exist, then check the seeded rows:

   ```sql
   SELECT department_name FROM departments ORDER BY department_name;
   SELECT doctor_name, specialization, department_id FROM doctors ORDER BY doctor_name;
   SELECT appointment_date, appointment_time, status FROM appointments;
   ```

7. Public registration creates a PATIENT account only. To bootstrap the first administrator, register a trusted account, then use a database administrator connection to add the ADMIN role assignment:

   ```sql
   DELETE FROM "user_roles_role"
   WHERE "userId" = (
     SELECT id FROM "user" WHERE useremail = 'trusted-admin@example.com'
   )
   AND "roleId" = (SELECT id FROM "role" WHERE name = 'PATIENT');

   INSERT INTO "user_roles_role" ("userId", "roleId")
   SELECT u.id, r.id
   FROM "user" u CROSS JOIN "role" r
   WHERE u.useremail = 'trusted-admin@example.com' AND r.name = 'ADMIN'
   ON CONFLICT DO NOTHING;
   ```

   Do not add a shared default admin password or accept ADMIN from the public registration form.

**How the connection works:** NestJS loads runtime settings through `ConfigModule`; `TypeOrmModule.forRoot` creates the PostgreSQL connection using the `pg` driver. The TypeORM CLI loads `.env` through `dotenv`, constructs the `DataSource` in `src/data-source.ts`, finds migration files, connects to the same database, and applies pending migrations. `synchronize: false` means entities alone do not create or alter tables.

Useful migration commands from `package.json`:

| Command | Use |
|---|---|
| `npm run migration:run` | Apply pending migrations |
| `npm run migration:revert` | Revert the most recently applied migration; review its `down` method first |
| `npm run migration:create -- src/migrations/DescriptiveName` | Create an empty migration to edit |
| `npm run migration:generate -- DescriptiveName` | Ask TypeORM to compare entity metadata with the configured database and generate a migration |

## Interview explanation

**Short answer:** “I use PostgreSQL as the relational database and TypeORM to map NestJS entities to tables. Users and roles have a many-to-many relationship through `user_roles_role`, doctors belong to departments through a foreign key, and appointments reference the patient user and doctor. I use versioned migrations instead of automatic schema synchronization so schema and initial role/catalog data can be applied consistently in each environment. Logout revokes the current JWT ID in `revoked_tokens`.”

**Why a junction table?** “A user can have multiple roles, and each role can belong to multiple users. A junction table stores each user-role pair as a row and uses foreign keys and a composite key to keep the relation valid and unique.”

**What does a migration do?** “It is a versioned database change. TypeORM runs each pending migration's `up` method and records it, so the same schema change is applied once in a predictable order. I can use `down` to roll back the latest change, but I check for data loss before doing that.”

**How does the backend connect?** “The backend reads the PostgreSQL host, port, username, password, and database name from environment variables. `@nestjs/config` loads them for the running API; `dotenv` loads them for the migration CLI. `@nestjs/typeorm` integrates TypeORM with NestJS, and `pg` provides the PostgreSQL driver.”

**Telugu reminder:** “PostgreSQL lo data tables untayi. TypeORM entities ni tables tho map chestundi. Migration ante database structure marchadaniki versioned file. `migration:run` pending changes apply chestundi; `synchronize:false` valla schema automatic ga change avvadu.”
