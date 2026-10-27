-- Usuarios con aprobación del administrador.
-- role: 'admin' (principal, aprueba a los demás) o 'empleado' (usa el panel, no ve Usuarios).
-- status: 'pendiente' (pidió acceso, no puede entrar), 'activo' o 'bloqueado' (no puede entrar).
ALTER TABLE users ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'empleado' CHECK (role IN ('admin', 'empleado'));
ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'activo' CHECK (status IN ('pendiente', 'activo', 'bloqueado'));
-- Los usuarios que ya existían (el usuario principal del panel) quedan como administradores.
UPDATE users SET role = 'admin', status = 'activo';
CREATE INDEX users_status ON users(status);
