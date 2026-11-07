-- Executed ONLY inside ephemeral postgres:17 container by fixture administrator.
-- No published ports, local cluster, retained volume or production credentials.
CREATE ROLE s0_migrator LOGIN PASSWORD 's0_disposable_fixture_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE s0_guest_app LOGIN PASSWORD 's0_guest_app_fixture_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE s0_guest_test LOGIN PASSWORD 's0_guest_fixture_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE s0_c2_probe LOGIN PASSWORD 's0_c2_probe_fixture_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE DATABASE skillbot_s0_ci;
REVOKE ALL ON DATABASE skillbot_s0_ci FROM PUBLIC;
GRANT CONNECT, CREATE ON DATABASE skillbot_s0_ci TO s0_migrator;
GRANT CONNECT ON DATABASE skillbot_s0_ci TO s0_guest_app, s0_guest_test, s0_c2_probe;
\connect skillbot_s0_ci
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE TABLE public.unrelated_sentinel(value text NOT NULL);
INSERT INTO public.unrelated_sentinel VALUES ('preserve-me');
GRANT USAGE ON SCHEMA public TO s0_migrator;
GRANT SELECT ON public.unrelated_sentinel TO s0_migrator;
