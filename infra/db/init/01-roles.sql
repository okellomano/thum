-- Migration role: owns the schema objects and runs migrations.
CREATE ROLE choir_migrator LOGIN PASSWORD 'migrator_dev_pw'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;

-- Runtime role: what the API connects as. Cannot bypass RLS.
CREATE ROLE choir_app LOGIN PASSWORD 'app_dev_pw'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;

-- Extensions need superuser to create, so we do it here, once.
CREATE EXTENSION IF NOT EXISTS vector;

-- Lock down the default schema, then grant only what each role needs.
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO choir_migrator;
GRANT USAGE ON SCHEMA public TO choir_app;

-- Any table the migrator creates in future automatically gives the app
-- role data access (read/write rows) but no ability to alter structure.
ALTER DEFAULT PRIVILEGES FOR ROLE choir_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO choir_app;
ALTER DEFAULT PRIVILEGES FOR ROLE choir_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO choir_app;

GRANT CREATE ON DATABASE choirapp TO choir_migrator;