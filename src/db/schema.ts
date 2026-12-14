import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  companyName: varchar("company_name", { length: 160 }).notNull(),
  managerName: varchar("manager_name", { length: 160 }).notNull(),
  email: varchar("email", { length: 200 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  weeklyBudgetCents: integer("weekly_budget_cents").notNull().default(460000),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const areas = pgTable(
  "areas",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    colorHex: varchar("color_hex", { length: 16 }).notNull().default("#0D9488"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("areas_company_idx").on(table.companyId)]
);

export const employees = pgTable(
  "employees",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 140 }).notNull(),
    roleTitle: varchar("role_title", { length: 120 }).notNull().default("Team Member"),
    email: varchar("email", { length: 200 }).notNull().default(""),
    phone: varchar("phone", { length: 50 }).notNull().default(""),
    address: varchar("address", { length: 240 }).notNull().default(""),
    hourlyWageCents: integer("hourly_wage_cents").notNull().default(2000),
    emergencyContactName: varchar("emergency_contact_name", { length: 140 })
      .notNull()
      .default(""),
    emergencyContactPhone: varchar("emergency_contact_phone", { length: 50 })
      .notNull()
      .default(""),
    avatarColor: varchar("avatar_color", { length: 16 }).notNull().default("#0D9488"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("employees_company_idx").on(table.companyId)]
);

export const shifts = pgTable(
  "shifts",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    employeeId: integer("employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    areaId: integer("area_id")
      .notNull()
      .references(() => areas.id, { onDelete: "cascade" }),
    shiftDate: varchar("shift_date", { length: 10 }).notNull(),
    startTime: varchar("start_time", { length: 5 }).notNull(),
    endTime: varchar("end_time", { length: 5 }).notNull(),
    breakMinutes: integer("break_minutes").notNull().default(0),
    notes: text("notes").notNull().default(""),
    isPublished: boolean("is_published").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("shifts_company_date_idx").on(table.companyId, table.shiftDate)]
);

export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
export type Area = typeof areas.$inferSelect;
export type NewArea = typeof areas.$inferInsert;
export type Employee = typeof employees.$inferSelect;
export type NewEmployee = typeof employees.$inferInsert;
export type Shift = typeof shifts.$inferSelect;
export type NewShift = typeof shifts.$inferInsert;
